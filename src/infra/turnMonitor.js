import { getCommand } from "./commands.js";

// 全流程日志的持久层（AI 生成记录）经本模块转出：界面与 app 读追踪本就走这里，
// 随同一出口取持久记录，不新增跨层引用（ratchet KNOWN_EXTERNAL_INFRA_CAP 只减不增）。
export { addAiGenRecord, getAiGenRecords, getAiGenVersion, getAiPrompt, importAiGenRecords, PROMPT_KEEP_TURNS, subscribeAiGen } from "./aiGenLog.js";

export const PHASE = Object.freeze({
  MACHINE: "MACHINE", AI_WAIT: "AI_WAIT", AI_STREAM: "AI_STREAM", COMMIT: "COMMIT",
  DONE: "DONE", ERROR: "ERROR", ROLLED_BACK: "ROLLED_BACK", DISCARDED: "DISCARDED",
});

const { MACHINE, AI_WAIT, AI_STREAM, COMMIT, DONE, ERROR, ROLLED_BACK, DISCARDED } = PHASE;
const transitions = {
  [MACHINE]: [AI_WAIT, COMMIT, ERROR, ROLLED_BACK, DISCARDED],
  [AI_WAIT]: [AI_STREAM, COMMIT, ERROR, DISCARDED],
  [AI_STREAM]: [COMMIT, ERROR, DISCARDED],
  [COMMIT]: [DONE, ERROR, ROLLED_BACK, DISCARDED],
  [DONE]: [], [ERROR]: [], [ROLLED_BACK]: [], [DISCARDED]: [],
};
const terminal = new Set([DONE, ERROR, ROLLED_BACK, DISCARDED]);
// 前台回合与后台调用分开封顶：后台的 world.prep / map.prerun / bookkeep 等跑得勤，
// 共用一个上限会把玩家回合挤出缓冲区，卷宗和全流程日志就查不到刚才那一回合了。
const LIMIT = 40;
const BACKGROUND_LIMIT = 40;

export function createTurnMonitor({ now = Date.now, strict = !!import.meta.env?.VITEST } = {}) {
  let seq = 0;
  let trees = [];
  let current = null;
  let backgroundCount = 0;
  let snapshot = { current, trees, backgroundCount };
  let readGameClock = null;
  const listeners = new Set();

  function snapGameClock() {
    const t = readGameClock?.();
    if (typeof t !== "number" || !Number.isFinite(t)) return { gameTurn: null, gameDay: null };
    return { gameTurn: t, gameDay: Math.floor(t / 24) + 1 };
  }

  function setGameClockReader(fn) {
    readGameClock = typeof fn === "function" ? fn : null;
  }

  function trimHistory() {
    for (const [isBackground, limit] of [[true, BACKGROUND_LIMIT], [false, LIMIT]]) {
      const count = () => trees.filter((entry) => !!entry.background === isBackground).length;
      while (count() > limit) {
        const index = trees.findLastIndex((entry) => !!entry.background === isBackground && terminal.has(entry.phase));
        if (index < 0) break;
        trees.splice(index, 1);
      }
    }
  }

  // 节点按真实发生顺序排列（push 顺序即时间序）。此前按层排序，会把所有 domain 节点挤到
  // engine 前面，前哨 AI → 判官 → 主叙事 → 尾章 的因果顺序就看不出来了。layer 仍保留在节点上供着色。
  function publish() {
    const view = (turn) => turn && { ...turn, phases: [...turn.phases],
      nodes: turn.nodes.map((node) => ({ ...node })) };
    snapshot = { current: view(current), trees: trees.map(view), backgroundCount };
    listeners.forEach((listener) => listener());
  }

  function add(turn, layer, label, fields = {}) {
    const node = {
      id: `node-${++seq}`, turnId: turn.id, layer, label, atMs: now() - turn.ts, ...fields,
    };
    turn.nodes.push(node);
    publish();
    return node;
  }

  function start(label, { raw = label, source = "command", background = false, parentId, passive = false, commandId } = {}) {
    const command = commandId && getCommand(commandId);
    const { gameTurn, gameDay } = snapGameClock();
    const turn = { id: `turn-${++seq}`, cmd: label, raw, source, background, parentId,
      commandId: command?.id, category: command?.category,
      gameTurn, gameDay,
      ts: now(), phase: MACHINE, phases: [MACHINE], nodes: [], model: null, passive };
    trees = [turn, ...trees];
    trimHistory();
    if (!background && !passive) current = turn;
    add(turn, background ? "engine" : "ui", label, { kind: "entry", source });
    return turn;
  }

  function transition(turn, next, detail) {
    const allowed = transitions[turn.phase]?.includes(next);
    if (!allowed) {
      const message = `Illegal turn transition ${turn.phase} → ${next} (${turn.id})`;
      add(turn, "engine", message, { kind: "transition-error", status: "fail" });
      if (strict) throw new Error(message);
      return false;
    }
    turn.phase = next;
    turn.phases.push(next);
    if (terminal.has(next)) {
      const endClock = snapGameClock();
      turn.endGameTurn = endClock.gameTurn;
      turn.endGameDay = endClock.gameDay;
      turn.totalMs = now() - turn.ts;
      turn.summary = detail;
      trimHistory();
      add(turn, "result", detail || next, { kind: next, durationMs: turn.totalMs });
    } else if (next === COMMIT) {
      add(turn, "engine", detail || "提交", { kind: "commit" });
    } else publish();
    return true;
  }

  function finish(turn, detail) {
    if (terminal.has(turn.phase)) return;
    if (turn.phase !== COMMIT) transition(turn, COMMIT);
    transition(turn, DONE, detail);
  }

  function beginAi(parent, request) {
    const background = !parent || parent.background || terminal.has(parent.phase);
    const turn = background && (!parent || terminal.has(parent.phase))
      ? start(request.callLabel, { background: true, source: "background-ai" }) : parent;
    if (background) backgroundCount++;
    else {
      turn.model = request.model;
      if (turn.phase === MACHINE) transition(turn, AI_WAIT);
    }
    const startedAt = now();
    const node = add(turn, "engine", request.callLabel, { kind: "ai", model: request.model });
    const ids = { nodeId: node.id, turnId: turn.id, seq };
    node.pipeline = { ...request, ...ids, ts: startedAt };
    publish();
    return {
      background,
      chunk() {
        if (!background && turn.phase === AI_WAIT) transition(turn, AI_STREAM);
      },
      warn(message, extra = {}) {
        add(turn, "engine", message, { kind: "ai-warning", status: "warn", ...extra });
      },
      end(response) {
        node.durationMs = now() - startedAt;
        node.pipeline = { ...node.pipeline, ...response, ...ids, durationMs: node.durationMs };
        if (background) {
          backgroundCount--;
          if (!parent || parent !== turn) {
            if (response.success) finish(turn);
            else transition(turn, ERROR, response.error);
          }
        }
        publish();
      },
    };
  }

  return {
    start, add, transition, finish, beginAi, setGameClockReader,
    queue(turn) {
      turn.queued = true;
      add(turn, "app", turn.commandId === "rollback" ? "回滚已排队" : "命令已排队", { kind: "queued" });
    },
    dequeue(turn) {
      if (!turn.queued) return;
      turn.queued = false;
      publish();
    },
    activate(turn) {
      turn.passive = false;
      if (current !== turn) { current = turn; publish(); }
    },
    park(turn) {
      turn.passive = true;
      if (current === turn) current = trees.find((entry) => !entry.passive && !entry.background) ?? null;
      publish();
    },
    // 瞬态说明（如「接口中断，正在重试 1/2」）：只挂在回合上给状态灯显示，不写进主栏日志。
    note(turn, text) {
      if (!turn) return;
      turn.note = text || null;
      if (text) add(turn, "engine", text, { kind: "note", status: "warn" });
      else publish();
    },
    getSnapshot: () => snapshot,
    getTrees: () => snapshot.trees,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    clear() {
      trees = trees.filter((turn) => !terminal.has(turn.phase));
      if (current && terminal.has(current.phase)) current = null;
      publish();
    },
  };
}

export const turnMonitor = createTurnMonitor();

let synchronousTurn;
export const getTurnContext = () => synchronousTurn;
export function withTurnContext(turn, fn) {
  const previous = synchronousTurn;
  synchronousTurn = turn;
  try { return fn(); } finally { synchronousTurn = previous; }
}

export function formatTurnStatus({ current, trees, backgroundCount }, now = Date.now()) {
  const time = (ms) => `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)}s`;
  const label = current ? {
    [MACHINE]: `机器结算 · ${current.cmd}`,
    [AI_WAIT]: "等待 AI", [AI_STREAM]: "AI 生成中", [COMMIT]: "提交中",
    [DONE]: "完成", [ERROR]: "出错", [ROLLED_BACK]: "已回滚", [DISCARDED]: "已丢弃",
  }[current.phase] : "就绪";
  const model = current?.model && [AI_WAIT, AI_STREAM].includes(current.phase) ? ` · ${current.model}` : "";
  const elapsed = current ? time(current.totalMs ?? now - current.ts) : "";
  const rollback = trees?.some((turn) => turn.commandId === "rollback" && turn.queued) ? " · 回滚已排队" : "";
  const note = current?.note && current.totalMs == null ? ` · ${current.note}` : "";
  return { label: `${label}${model}${note}${elapsed ? ` · ${elapsed}` : ""}${rollback}`, backgroundCount, phase: current?.phase ?? null };
}
