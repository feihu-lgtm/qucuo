// 人情账世界规则（LIFE-1）：只收不还的好感按日回落。
// 走现有世界规则注册点（useWorldRulesRunner 数组），写账只经 changes.varTree reducer——
// 与 stationedFavorDecayRule 同口径，不新增状态写入边界。
import { readFavorLedger, favorDecayOf } from "./favorLedger.js";

export const lifeFavorDecayRule = {
  id: "life.favor-decay",
  deps: (state) => [Math.floor((state.time || 0) / 24)],
  run(state, { firstRun } = {}) {
    if (firstRun) return null;
    const ledger = readFavorLedger(state.varTree);
    if (!ledger.length) return null;
    const day = Math.floor((state.time || 0) / 24);
    // 好感表直接从 varTree.角色 扫——人情账只落到确有账目的人，没好感轨道的名字跳过。
    const roles = state.varTree?.角色 || {};
    const favorMap = {};
    for (const [name, role] of Object.entries(roles)) {
      const f = Number(role?.好感度);
      if (Number.isFinite(f)) favorMap[name] = f;
    }
    const decay = favorDecayOf(ledger, day, favorMap);
    const names = Object.keys(decay);
    if (!names.length) return null;
    return {
      changes: {
        varTree: (prev) => {
          const next = { ...prev, 角色: { ...(prev?.角色 || {}) } };
          for (const name of names) {
            const role = { ...(next.角色[name] || {}) };
            role.好感度 = Math.max(0, (Number(role.好感度) || 0) - decay[name]);
            next.角色[name] = role;
          }
          return next;
        },
      },
    };
  },
};
