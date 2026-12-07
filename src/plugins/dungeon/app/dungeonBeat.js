// 地宫事件「叙事先行」——走公共通道 narrativeBeat.narrateBeat，不另起一套（统一律）。
// 序：routeRoomAction 过闸出 beat（不改 runState）→ withAI("dungeon.beat") 写正文 →
// isStale/换房守卫 → 最新 runState 重裁（settleBeatAction 重跑闸）→ 落账。
// AI 失败或空正文：零落账，run.log 只添一行「天机暂阻」；切档/换房：整条丢弃不写。
import { narrateBeat } from "../../../app/hooks/narrativeBeat.js";
import { probeBeatGate, settleBeatAction } from "../rules/actionRouter.js";
import { withAI } from "../../../engine/ports/withAI.js";
import { createWebAi } from "../../../engine/ports/ai.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";

const webAi = createWebAi();

// getMapRun/applyMapRun 由 DungeonScreen 注入（组件内 state + 持久化一体）。
// ai/apiCfg/isStale 可注入（测试 mock），缺省走真网关。
// 同一 beat 的飞行锁：连点两下不会并发两局——第二击直接丢弃（Review 实证：
// step 不变 sameRun 拦不住，两次 AI 都回来就是双扣双加）。
const inFlightBeats = new Set();
const beatKeyOf = (beat) => [beat?.kind, beat?.identity?.seed, beat?.identity?.room, beat?.identity?.step, beat?.option?.npcId || beat?.npcName || ""].join("|");

export async function narrateDungeonBeat({
  beat,
  getMapRun,
  applyMapRun,
  ai = webAi,
  apiCfg = sessionUiStore.getState().apiCfg,
  isStale,
  narrateOverride, // 测试用：直接接管 AI 叙事（返回 { ok, text } 或 { ok:false }）
  mainAddLog, // 地宫共屏：主聊天框 addLog——AI 正文与失败/情形已变提示同步写进正文流（run.log 仍留作内部记录）
}) {
  const key = beatKeyOf(beat);
  if (inFlightBeats.has(key)) return { ok: false, inFlight: true };
  inFlightBeats.add(key);
  try {
    return await narrateDungeonBeatInner({ beat, getMapRun, applyMapRun, ai, apiCfg, isStale, narrateOverride, mainAddLog });
  } finally {
    inFlightBeats.delete(key);
  }
}

async function narrateDungeonBeatInner({
  beat,
  getMapRun,
  applyMapRun,
  ai,
  apiCfg,
  isStale,
  narrateOverride,
  mainAddLog,
}) {
  let narratedText = "";
  const appendRunLog = (lines) => {
    const rs = getMapRun();
    if (!rs) return;
    applyMapRun({ ...rs, log: [...rs.log, ...lines.map((l) => l.text)] });
    if (typeof mainAddLog === "function") mainAddLog(lines);
  };
  return narrateBeat({
    addLog: appendRunLog,
    captureUndo: null, // 地宫 runState 自带存退/结算链，不走回合 undo 账
    adjudicate: () => {
      // 纯探闸不改账——叙事前预裁与叙事飞行后的重裁同此一闸（B-5）。
      const rs = getMapRun();
      if (!rs) return { changes: {} };
      const probe = probeBeatGate(rs, beat);
      return probe.pass ? { changes: { pass: 1 } } : { changes: {}, refuse: probe.refuse };
    },
    narrate: async () => {
      const before = getMapRun();
      if (!before) return { drop: true };
      const out = narrateOverride
        ? await narrateOverride(beat)
        : await withAI("dungeon.beat", { beat }, { ai, apiCfg, isStale, throwOnError: false });
      const text = String(out?.text || "").trim();
      // 切档守卫 + 身份指纹核对：seed/房间/步数任一变了即陈旧丢弃（B-6）。
      const latest = getMapRun();
      const sameRun = !!latest
        && latest.seed === before.seed
        && latest.current === before.current
        && latest.step === before.step
        // runId 不一致=退集重进后的另一次进图——seed/房/步数再巧合同值也是陈旧（Review 修）。
        && (!beat.identity?.runId || latest.runId === beat.identity.runId)
        // status 变了（撤退/结算/开战）=run 已闭或情形已变，同样陈旧（Review 续修）。
        && latest.status === before.status;
      if (isStale?.() || !sameRun) return { drop: true };
      if (!out?.ok || !text) return { ok: false };
      narratedText = text;
      return { ok: true };
    },
    apply: () => {
      // 落账只在此一处：按最新 runState 重裁 settle（闸在 settleBeatAction 里再验一遍），
      // AI 正文写进 run.log；空正文 settleBeatAction 自拒。
      const rs = getMapRun();
      if (!rs) return;
      const res = settleBeatAction(rs, beat, { narratedText });
      if (res.applied) {
        applyMapRun(res.runState);
        if (typeof mainAddLog === "function") mainAddLog([{ t: "desc", text: narratedText }]);
      }
    },
    failText: beat.costsMoney
      ? "  天机暂阻——这一下没成，银子没花。"
      : "  天机暂阻——这一下没成，等天时好转再试。",
    notYetText: "  这一下没成——情形已经变了。",
  });
}
