import { useCallback, useEffect, useRef, useState } from "react";
import { perTurnOnly } from "../../content/perTurn.js";
import { getCachedInspect, setCachedInspect } from "../../infra/inspectCache.js";
import { NOTE_SOURCE } from "../../domain/rules/memory/note.js";
import { startTrace, step as traceStep, endTrace } from "../../infra/actionTrace.js";
import { PHASE, turnMonitor } from "../../infra/turnMonitor.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { withAI } from "../../engine/ports/withAI.js";
import { gameActions, gameStore } from "../../store/gameStore.js";
import "../calls/hookCalls.js";
import { presentError } from "../../utils/apiErrors.js";
import { buildItemFactLines } from "../../domain/rules/economy/itemInspectFact.js";

const webAi = createWebAi();

// 预跑去重键：与缓存键同口径（kind+name+extra+品阶攻防），升级后键变、自然再试一次。
export function inspectPrewarmKey({ kind, name, extra, itemObj }) {
  const o = itemObj && typeof itemObj === "object" ? itemObj : {};
  return [kind, name, extra || "", o.quality || "", o.atk ?? "", o.def ?? "", o.provenance?.from || ""].join("::");
}

export function useAiInspect({
  addLog, jotNote, apiCfg, dispatchCommand,
}) {
  const { setTime, setFlags, setLog } = gameActions;
  // 点击武学/包袱物品时，临场调用 AI 生成一段介绍文字，不修改任何游戏状态
  const [inspecting, setInspecting] = useState(null); // 记录正在查看哪个名字，用于按钮禁用/loading态展示
  // kind 标签映射：目前 "skill"(武学) / "item"(随身物品) / "pigeon"(信鸽) 三种，
  // 以后再加新 kind 只需在这两张表里添一行，不用到处写嵌套三元。
  const INSPECT_KIND_LABEL = { skill: "武学", item: "物品", pigeon: "信鸽" };
  // 生成一件东西的端详描述文本（纯计算：构造 prompt → 调 AI → 返回文本）。
  // 抽成独立函数，让"点击查看"和"后台预跑"共用同一套 prompt，保证两边算出的
  // 内容一致、缓存键也一致（否则预跑存进去的缓存，点击时因 prompt 不同而读不到）。
  // 只负责生成文本，不碰缓存、不写日志、不算时间——这些副作用留给调用方按场景处理。
  const genInspectText = useCallback(async (kind, name, extra, itemObj, turn) => {
    const { text } = await withAI("inspect.describe", { kind, name, extra, itemObj, turn }, {
      ai: webAi,
      apiCfg: apiCfg ? { ...apiCfg, thinkingMode: "off" } : apiCfg,
      modelOptions: { disableThinking: true, thinkingBudget: 0 },
    });
    return (text || "").trim();
  }, [apiCfg]);

  const inspectItem = useCallback(async (kind, name, extra, itemObj, opts = {}) => {
    if (inspecting) return;
    const kindLabel = INSPECT_KIND_LABEL[kind] || "物品";
    const turn = startTrace(`查看${kindLabel}：${name}`, undefined, { source: "button", commandId: "inspect" });
    // worldLook：玩家在游戏世界里端详自己的东西（背包/武学），走主叙事口吻的端详、
    // 算 1 回合时间、并写一张公共小纸条。描述文本本身可以吃缓存（后台可能已预跑好），
    // 但"算时间+写纸条"这两个副作用只跟"玩家真的点了查看"这个动作绑定，跟缓存无关——
    // 命中缓存也照样执行副作用（等于又端详了一遍，只是不用重新调 AI）。
    // 商店预览等（默认 opts 不传 worldLook）走"瞬时缓存、不耗回合、不记事"，逛店翻看不扣时间。
    const worldLook = !!opts.worldLook;

    // 教程任务「四宅家产」触发点之一：端详溪边小屋钥匙即开任务（幂等，见 startEstateTutorial）
    if (name === "溪边小屋钥匙") setFlags(f => f.includes("tutorial_estate_started") ? f : [...f, "tutorial_estate_started"]);

    // 查看物品时先输出系统裁决的确定字段（品阶/类别/攻防/六维/特效/服用效果/耐久/市价），
    // 再输出 AI 生成的说书描述；命中缓存与现场生成走同一顺序，AI 慢或报错时也能立刻看到硬属性。
    const factLogs = kind === "item"
      ? buildItemFactLines(name, itemObj).map((line) => ({ t: "sys", text: "  " + line }))
      : [];

    // 缓存命中：不论 worldLook 与否都先查缓存。命中就直接用缓存文本，不调 LLM、不显示加载态。
    const cached = getCachedInspect(kind, name, extra, itemObj);
    if (cached) {
      addLog([
        { t: "cmd", text: `> 查看${kindLabel}：${name}` },
        ...factLogs,
        { t: "desc", text: "  " + cached.text },
      ]);
      // worldLook 命中缓存也要执行副作用（端详动作本身发生了）。
      if (worldLook) {
        setTime(t => t + 1);
        jotNote({ text: `端详了${kindLabel}「${name}」，看清了它的来历门道。`, owner: [], source: NOTE_SOURCE.NARRATIVE });
      }
      endTrace(turn, "命中缓存");
      return;
    }

    // 一回车一次：查看只给系统裁决的硬属性与这件东西本身的资料描述，不请模型（不按回车不调用）。
    if (perTurnOnly(apiCfg)) {
      const dataDesc = String(itemObj?.desc || itemObj?.description || "").trim();
      addLog([
        { t: "cmd", text: `> 查看${kindLabel}：${name}` },
        ...factLogs,
        ...(dataDesc ? [{ t: "desc", text: "  " + dataDesc }] : []),
      ]);
      endTrace(turn, "一回车一次：只给资料");
      return;
    }

    setInspecting(name);
    // 与看人一致：现场请 AI 时在硬属性下垫一行「正在端详」，描述落下或这次没成都撤掉。
    // 读档时 useAutosave 按 lookPending 把残留的这行滤掉。
    const pendingKey = `inspect-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const clearPending = () => setLog((log) => (Array.isArray(log) && log.some((e) => e?.lookPending === pendingKey)
      ? log.filter((e) => e?.lookPending !== pendingKey) : log));
    addLog([
      { t: "cmd", text: `> 查看${kindLabel}：${name}` },
      ...factLogs,
      { t: "sys", text: "  正在端详……", lookPending: pendingKey },
    ]);
    try {
      const text = await genInspectText(kind, name, extra, itemObj, turn);
      turnMonitor.transition(turn, PHASE.COMMIT);
      const finalText = text || "旁白一时沉默，未能看出什么门道。";
      clearPending();
      addLog([{ t: "desc", text: "  " + finalText }]);
      // 只缓存真正拿到内容的结果；空响应退化不缓存，免得一次偶然的空响应把这件东西
      // 永久锁死成没有描述。worldLook 和非 worldLook 都写缓存（供下次秒显示/供预跑复用）。
      if (text) setCachedInspect(kind, name, extra, itemObj, finalText);
      if (worldLook && text) {
        // 端详是世界里的一个动作，算 1 回合时间 + 写一张公共小纸条
        // （日后"我那把剑当初端详过什么来历"能被召回）。
        setTime(t => t + 1);
        jotNote({ text: `端详了${kindLabel}「${name}」，看清了它的来历门道。`, owner: [], source: NOTE_SOURCE.NARRATIVE });
      }
    } catch (e) {
      clearPending();
      addLog([{ t: "err", kind: presentError(e).kind, text: `  ${presentError(e).line}，这次端详没有成功。` }]);
      turnMonitor.transition(turn, PHASE.ERROR, String(e));
    }
    endTrace(turn);
    setInspecting(null);
  }, [inspecting, addLog, jotNote, genInspectText, setFlags, setLog, apiCfg]);

  // ── 端详描述后台预跑 ──
  // 背包/武学/装备里只要出现"该有描述但还没缓存"的东西，就在后台悄悄把它的端详
  // 描述先跑好存进缓存，玩家日后点"查看"时直接秒显示（命中缓存那条路径）。
  // 预跑只调 genInspectText（纯生成文本），不带任何副作用（不算时间、不写纸条）——
  // 那些副作用只绑在玩家真的点击查看那一刻。调度上每 20 秒跑一件，避开反代限流
  // （1分钟5次那个坑），东西再多也是排队慢慢消化，不会一拥而上打爆额度。
  const prewarmingRef = useRef(false); // 防止同一件正在跑时被重复触发
  // 本局已经预跑过的键：不论成败每件只试一次，失败或空响应留给玩家真点查看时再生成，
  // 不在后台对同一件东西无限重试。
  const prewarmTriedRef = useRef(new Set());

  // 从当前状态推导"所有该有端详描述的东西"清单。每条的 {kind,name,extra,itemObj}
  // 必须和点击查看时传给 inspectItem 的参数逐字一致，否则缓存键对不上、预跑白做。
  const collectInspectables = useCallback(() => {
    const list = [];
    // 可修炼武学：extra 跟点击调用逐字对齐（含品阶+阶段+等级，升级后键会变、自然重跑）
    const { skills, char, inv } = gameStore.getState();
    for (const s of (skills || [])) {
      const q = s.quality || "白";
      const extra = s.fixed ? `${q}品·授业绝学（完整）` : `${q}品·${s.stage}`;
      list.push({ kind: "skill", name: s.name, extra, itemObj: null });
    }
    // 临阵招式：extra 跟点击调用逐字对齐
    for (const m of (char.moveset || []).filter(mv => !mv.sourceSkill)) {
      const q = m.quality || "白";
      const origin = m.learnedFromMaster ? "授" : "基础";
      list.push({ kind: "skill", name: m.name, extra: `${q}品·临阵招式（${origin}）`, itemObj: null });
    }
    // 背包物品：对象传 itemObj，字符串只传 name
    for (const it of (inv || [])) {
      if (typeof it === "object" && it) list.push({ kind: "item", name: it.name, extra: null, itemObj: it });
      else if (typeof it === "string") list.push({ kind: "item", name: it, extra: null, itemObj: null });
    }
    return list;
  }, []);

  // 用 ref 持有最新的 collectInspectables，让下面那个"每20秒一跳"的定时循环始终能读到
  // 当前最新清单，而不必把 collectInspectables 放进 effect 依赖——否则背包一变 effect 就重跑、
  // 定时器被反复清掉重起，玩家频繁操作时会永远等不满 20 秒、预跑一直不触发。
  const collectInspectablesRef = useRef(collectInspectables);
  useEffect(() => { collectInspectablesRef.current = collectInspectables; }, [collectInspectables]);
  const genInspectTextRef = useRef(genInspectText);
  useEffect(() => { genInspectTextRef.current = genInspectText; }, [genInspectText]);
  // 一回车一次开着时后台预跑停转（不标记已试过，关掉后照常补跑）
  const perTurnRef = useRef(perTurnOnly(apiCfg));
  useEffect(() => { perTurnRef.current = perTurnOnly(apiCfg); }, [apiCfg]);

  useEffect(() => {
    // 挂载时起一个自维持的定时循环：每 20 秒醒一次，扫当前清单，取第一件没缓存的跑掉。
    // 全跑完了就空转（继续每20秒扫一次，等有新东西再跑）——空转只是几次纯本地缓存读取，
    // 开销可忽略，换来的是不用管列表怎么变、定时节奏始终稳定。
    let stopped = false;
    let timer = null;
    const tick = async () => {
      if (stopped) return;
      if (!prewarmingRef.current && !perTurnRef.current) {
        const pending = collectInspectablesRef.current()
          .filter(x => !prewarmTriedRef.current.has(inspectPrewarmKey(x)))
          .filter(x => !getCachedInspect(x.kind, x.name, x.extra, x.itemObj));
        if (pending.length) {
          const job = pending[0];
          prewarmTriedRef.current.add(inspectPrewarmKey(job));
          prewarmingRef.current = true;
          // 每件预跑单独开一条 trace，推到顶栏「🧭全流程日志」面板（不碰主叙事）。
          // 玩家/调试时能看到后台正在预热什么、跑好没、耗时多久、以及喂给AI的完整prompt。
          const jobLabel = `${job.kind === "skill" ? "武学" : "物品"}「${job.name}」`;
          const runPrewarm = async () => {
            const _pw = startTrace(`后台预跑端详·${jobLabel}`, `[后台预跑] ${jobLabel} 描述生成`, { background: true, commandId: "inspectPrewarm" });
            traceStep(_pw, "后台预跑", "info", `开始预热 ${jobLabel} 的端详描述`);
            try {
              const text = await genInspectTextRef.current(job.kind, job.name, job.extra, job.itemObj, _pw);
              if (text && !stopped) {
                setCachedInspect(job.kind, job.name, job.extra, job.itemObj, text);
                traceStep(_pw, "写入缓存", "pass", `${jobLabel} 描述已备好，点查看即秒显示`);
                endTrace(_pw, `预热完成：${jobLabel}`);
              } else {
                traceStep(_pw, "写入缓存", "skip", "AI 返回空，未写缓存，下轮再试");
                endTrace(_pw, `预热未成（空响应）：${jobLabel}`);
              }
            } catch (e) {
              traceStep(_pw, "AI调用", "fail", `预跑失败：${e?.message || e}`);
              turnMonitor.transition(_pw, PHASE.ERROR, `预热失败：${jobLabel}`);
            }
          };
          if (dispatchCommand) await dispatchCommand("inspectPrewarm", runPrewarm);
          else await runPrewarm();
          prewarmingRef.current = false;
        }
      }
      if (!stopped) timer = setTimeout(tick, 20000);
    };
    timer = setTimeout(tick, 20000); // 首件也等 20 秒再跑，避开刚进游戏/读档时的一堆其它请求
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [dispatchCommand]);

  return { inspecting, inspectItem };
}
