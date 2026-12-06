import { deriveMovesetFromSkills } from "../npc/npcGeneration.js";
import { tomeArtMovesOf } from "../lore/tomeArts.js";
import { tomeUnityMoveOf } from "../lore/tomeUnity.js";

export const derivedMovesetRule = {
  id: "skills.derived-moveset",
  //  deps 含持卷/抄录事实：卷入手或抄录落账时招式槽随之重算
  deps: (state) => [
    state.skills,
    (state.inv || []).filter((it) => it?.scrollId).map((it) => it.scrollId).join(","),
    Object.keys(state.varTree?.世界?.天烹录抄录 || {}).join(","), state.varTree?.世界?.天烹录合一?.事实?.united,
  ],
  run(state) {
    const derived = deriveMovesetFromSkills(state.skills);
    const extraLearned = (state.char?.moveset || []).filter((move) => (
      !derived.some((entry) => entry.id === move.id) && move.learnedFromMaster && !move.tomeArt
    ));
    // LORE-1 三卷绝学：须真实持卷/抄录（tomeArtMovesOf 闸门），与拜师学艺同槽持久化
    const unityArts = tomeUnityMoveOf(state);
    const tomeArts = tomeArtMovesOf(state).filter((move) => (
      !derived.some((entry) => entry.id === move.id) && !extraLearned.some((entry) => entry.id === move.id)
    ));
    return {
      changes: {
        char: (previous) => ({ ...previous, moveset: [...derived, ...extraLearned, ...tomeArts, ...unityArts.filter((m) => ![...derived, ...extraLearned, ...tomeArts].some((e) => e.id === m.id))] }),
      },
    };
  },
};
