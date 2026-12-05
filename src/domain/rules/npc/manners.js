// 礼数（7.26）：不讲礼数的性情收了礼可回可不回；其余（温厚、侠义、痴心、书卷、活泼、风流……）都是知礼的人，收礼必回。
const RUDE_ARCHETYPES = new Set(["proud", "opportunist", "greedy", "eccentric"]);
export const isPoliteNpc = (npc) => !RUDE_ARCHETYPES.has(npc?.archetype);
