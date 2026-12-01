// 地宫事件「叙事先行」——走公共通道 narrativeBeat.narrateBeat，不另起一套（统一律）。
// 序：routeRoomAction 过闸出 beat（不改 runState）→ withAI("dungeon.beat") 写正文 →
// isStale/换房守卫 → 最新 runState 重裁（settleBeatAction 重跑闸）→ 落账。
// AI 失败或空正文：零落账，run.log 只添一行「天机暂阻」；切档/换房：整条丢弃不写。
import { narrateBeat } from "./narrativeBeat.js";
import { settleBeatAction } from "../../domain/rules/dungeon/actionRouter.js";
import { withAI } from "../../engine/ports/withAI.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";

const webAi = createWebAi();

// getMapRun/applyMapRun 由 DungeonScreen 注入（组件内 state + 持久化一体）。
// ai/apiCfg/isStale 可注入（测试 mock），缺省走真网关。
export async function narrateDungeonBeat({
  beat,
  getMapRun,
  applyMapRun,
  ai = webAi,
  apiCfg = sessionUiStore.getState().apiCfg,
  isStale,
  narrateOverride, // 测试用：直接接管 AI 叙事（返回 { ok, text } 或 { ok:false }）
}) {
  let narratedText = "";
  const appendRunLog = (lines) => {
    const rs = getMapRun();
    if (!rs) return;
    applyMapRun({ ...rs, log: [...rs.log, ...lines.map((l) => l.text)] });
  };
  return narrateBeat({
    addLog: appendRunLog,
    captureUndo: null, // 地宫 runState 自带存退/结算链，不走回合 undo 账
    adjudicate: () => {
      const rs = getMapRun();
      if (!rs) return { changes: {} };
      const res = settleBeatAction(rs, beat, { narratedText });
      return res.applied
        ? { changes: { runState: res.runState }, settledRun: res.runState }
        : { changes: {}, refuse: res.refuse };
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
        && latest.step === before.step;
      if (isStale?.() || !sameRun) return { drop: true };
      if (!out?.ok || !text) return { ok: false };
      narratedText = text;
      return { ok: true };
    },
    apply: (post) => {
      if (post.settledRun) applyMapRun(post.settledRun);
    },
    failText: "  天机暂阻——这一下没成，银子没花。",
    notYetText: "  这一下没成——情形已经变了。",
  });
}
