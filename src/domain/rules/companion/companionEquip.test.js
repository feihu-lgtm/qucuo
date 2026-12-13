// 队友装备三槽自由拆装：装配、替换回包守恒、拆卸回包、一键全卸、留守异地阻断、主角已穿戴保护、任务道具保护、
// 老档自带装备迁移不留副本、独一份神兵不复制、战斗单位属性真实叠加与卸载回落
import { describe, expect, it, vi } from "vitest";

vi.mock("../quests/legworkGate.js", () => ({ questPropNeededByProgress: (_qp, name) => (name === "任务信物刀" ? { id: "q" } : null) }));

const { equipCompanionItem, unequipCompanionItem, unequipAllCompanionItems, companionEquipmentOf, companionEquipAction } = await import("./companionEquip.js");
const { buildLeopardUnit } = await import("../combat/teamUnits.js");

const sword = { id: "w1", name: "青锋剑", category: "weapon", quality: "蓝", atk: 30 };
const blade = { id: "w2", name: "雁翎刀", category: "weapon", quality: "紫", atk: 55, effect: { ignoreDefense: true } };
const vest = { id: "a1", name: "牛皮软甲", category: "armor", quality: "绿", def: 12 };
const charm = { id: "c1", name: "护身玉坠", category: "accessory", quality: "蓝", sixDim: { 身法: 2 } };
const mk = (over = {}) => ({
  time: 100, room: { name: "鱼定村" }, questProgress: {},
  inv: [sword, blade, vest, charm, { id: "m1", name: "半袋青稞", category: "misc" }, "一根草绳"],
  companionState: { asuka: { unlocked: true, active: true, data: { id: "companion_asuka", name: "明日香", special: { 身法: 6 }, baseAtk: 22, combatStats: { hp: [120, 120] }, moveset: [] } } },
  ...over,
});
// 把 changes 应用到状态上（与 applyResult 同口径：函数则吃旧值）
const apply = (st, r) => ({
  ...st,
  inv: r.changes.inv ? r.changes.inv(st.inv) : st.inv,
  companionState: r.changes.companionState ? r.changes.companionState(st.companionState) : st.companionState,
});
const allNames = (st) => [
  ...st.inv.map((i) => (typeof i === "string" ? i : i.name)),
  // 实物盘点：正本三槽 + 随身物（老档自带装备只在随身物里算一次，规范化视图不重复计）
  ...Object.values(st.companionState.asuka.data.equipment || {}).filter(Boolean).map((i) => i.name),
  ...(st.companionState.asuka.data.carriedItems || []).map((i) => i.name),
].sort();

describe("装配与替换", () => {
  it("从包里取一件装上：包里少一件、槽里多一件，日志写明", () => {
    const st = mk();
    const r = equipCompanionItem(st, "asuka", "w1");
    const next = apply(st, r);
    expect(next.inv.some((i) => i?.id === "w1")).toBe(false);
    expect(companionEquipmentOf(next.companionState.asuka.data).weapon).toMatchObject({ name: "青锋剑", equipped: true });
    expect(r.logs[0].text).toContain("明日香换上兵器「青锋剑」");
    expect(allNames(next)).toEqual(allNames(st));
  });

  it("同槽替换：旧件自动退回包里（equipped:false、带 id），全程零复制零丢失", () => {
    let st = apply(mk(), equipCompanionItem(mk(), "asuka", "w1"));
    const before = allNames(st);
    const r = equipCompanionItem(st, "asuka", "w2");
    st = apply(st, r);
    expect(companionEquipmentOf(st.companionState.asuka.data).weapon.name).toBe("雁翎刀");
    const back = st.inv.find((i) => i?.name === "青锋剑");
    expect(back).toMatchObject({ equipped: false, id: "w1" });
    expect(allNames(st)).toEqual(before);
    expect(r.logs[0].text).toContain("换下的「青锋剑」收回你的包袱");
  });

  it("非装备、主角正穿着、任务道具、包里没有：一律拒绝且不改状态", () => {
    const worn = { ...vest, id: "a9", equipped: true };
    const quest = { id: "q1", name: "任务信物刀", category: "weapon", atk: 5 };
    const st = mk({ inv: [...mk().inv, worn, quest] });
    for (const [id, msg] of [["m1", "不是兵器、护甲或饰品"], ["a9", "正穿在你自己身上"], ["q1", "任务要用"], ["nope", "包里没有"]]) {
      const r = equipCompanionItem(st, "asuka", id);
      expect(r.changes, id).toBeUndefined();
      expect(r.logs[0].text, id).toContain(msg);
    }
  });
});

describe("拆卸", () => {
  const dressed = () => {
    let st = mk();
    for (const id of ["w1", "a1", "c1"]) st = apply(st, equipCompanionItem(st, "asuka", id));
    return st;
  };

  it("卸下一槽：件回包、槽清空", () => {
    const st = dressed();
    const next = apply(st, unequipCompanionItem(st, "asuka", "armor"));
    expect(companionEquipmentOf(next.companionState.asuka.data).armor).toBeNull();
    expect(next.inv.find((i) => i?.id === "a1")).toMatchObject({ equipped: false });
    expect(allNames(next)).toEqual(allNames(st));
  });

  it("一键全卸：三件全回包；空槽再卸给提示不改状态", () => {
    const st = dressed();
    const next = apply(st, unequipAllCompanionItems(st, "asuka"));
    expect(Object.values(companionEquipmentOf(next.companionState.asuka.data)).every((v) => v === null)).toBe(true);
    expect(["w1", "a1", "c1"].every((id) => next.inv.some((i) => i?.id === id))).toBe(true);
    const again = unequipCompanionItem(next, "asuka", "weapon");
    expect(again.changes).toBeUndefined();
  });

  it("统一入口按 action 分派", () => {
    const st = dressed();
    expect(companionEquipAction(st, { action: "unequipAll", key: "asuka" }).changes).toBeTruthy();
    expect(companionEquipAction(st, { action: "bogus", key: "asuka" }).changes).toBeUndefined();
  });
});

describe("留守与未入队", () => {
  it("留守在外地：装与卸都拒绝；留守在当前据点可换", () => {
    const away = mk();
    away.companionState.asuka.stationed = { district: "锦官城", roomName: "醉仙楼" };
    for (const r of [equipCompanionItem(away, "asuka", "w1"), unequipAllCompanionItems(away, "asuka")]) {
      expect(r.changes).toBeUndefined();
      expect(r.logs[0].text).toContain("留守在醉仙楼");
    }
    const here = mk();
    here.companionState.asuka.stationed = { district: "鱼定村", roomName: "村口" };
    expect(equipCompanionItem(here, "asuka", "w1").changes).toBeTruthy();
    expect(equipCompanionItem(mk(), "nobody", "w1").changes).toBeUndefined();
  });
});

describe("老档自带装备", () => {
  const legacy = () => {
    const st = mk();
    st.companionState.asuka.data.carriedItems = [
      { name: "红缨长枪", category: "weapon", slot: "equipment", equipped: true, uniqueArtifact: true, atk: 40 },
      { name: "糖葫芦", category: "misc", slot: "bag" },
    ];
    return st;
  };

  it("自带装备视作已装：可卸回包，且从随身物里迁出、不留副本", () => {
    const st = legacy();
    expect(companionEquipmentOf(st.companionState.asuka.data).weapon.name).toBe("红缨长枪");
    const next = apply(st, unequipCompanionItem(st, "asuka", "weapon"));
    expect(next.inv.filter((i) => i?.name === "红缨长枪")).toHaveLength(1);
    expect(next.companionState.asuka.data.carriedItems.map((i) => i.name)).toEqual(["糖葫芦"]);
    expect(companionEquipmentOf(next.companionState.asuka.data).weapon).toBeNull();
    expect(allNames(next)).toEqual(allNames(st));
  });

  it("在自带装备的槽上换新兵器：自带的退回包里，随身物不再留副本", () => {
    const st = legacy();
    const next = apply(st, equipCompanionItem(st, "asuka", "w1"));
    expect(next.inv.some((i) => i?.name === "红缨长枪" && i.equipped === false)).toBe(true);
    expect(next.companionState.asuka.data.carriedItems.some((i) => i.name === "红缨长枪")).toBe(false);
  });

  it("独一份神兵：包里已有同名时拒绝卸下，不复制", () => {
    const st = legacy();
    st.inv = [...st.inv, { id: "dup", name: "红缨长枪", category: "weapon" }];
    const r = unequipCompanionItem(st, "asuka", "weapon");
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].text).toContain("独一份");
  });
});

describe("战斗属性真实生效", () => {
  it("装上兵器、护甲、饰品后团战单位攻防特效六维真涨，卸掉回落", () => {
    let st = mk();
    const bare = buildLeopardUnit(st.companionState.asuka.data);
    expect([bare.equipAtk, bare.equipDef]).toEqual([0, 0]);
    for (const id of ["w2", "a1", "c1"]) st = apply(st, equipCompanionItem(st, "asuka", id));
    const armed = buildLeopardUnit(st.companionState.asuka.data);
    expect(armed.equipAtk).toBe(55);
    expect(armed.equipDef).toBe(12);
    expect(armed.equipEffects.ignoreDefense).toBe(true);
    expect(armed.special.身法).toBe(8);
    st = apply(st, unequipAllCompanionItems(st, "asuka"));
    const after = buildLeopardUnit(st.companionState.asuka.data);
    expect([after.equipAtk, after.equipDef, after.special.身法]).toEqual([0, 0, 6]);
    expect(after.equipEffects.ignoreDefense).toBeUndefined();
  });
});

describe("PR #932 Review 修复：同 ID 保护与 data.carry 初始装备", () => {
  it("背包有两件同 id 物品时，装配只移除第一件，绝不误删第二件", () => {
    const dupA = { id: "dup_w", name: "青锋剑", category: "weapon", atk: 30 };
    const dupB = { id: "dup_w", name: "青锋剑", category: "weapon", atk: 30 };
    const st = mk({ inv: [dupA, dupB] });
    const next = apply(st, equipCompanionItem(st, "asuka", "dup_w"));
    expect(next.inv.filter((i) => i?.id === "dup_w")).toHaveLength(1);
    expect(companionEquipmentOf(next.companionState.asuka.data).weapon.name).toBe("青锋剑");
  });

  it("明日香初始长枪（data.carry）可读入兵器槽、可加战力、可卸下并从 carry 迁出不留副本", () => {
    const st = mk();
    st.companionState.asuka.data.carry = [
      { name: "朗基努斯", category: "weapon", quality: "红", atk: 66 },
      { name: "红缎发带", category: "accessory", quality: "蓝" },
      { name: "藏银经轮", category: "accessory", quality: "紫" },
    ];
    expect(companionEquipmentOf(st.companionState.asuka.data).weapon?.name).toBe("朗基努斯");
    expect(buildLeopardUnit(st.companionState.asuka.data).equipAtk).toBe(66);

    const afterUnequip = apply(st, unequipCompanionItem(st, "asuka", "weapon"));
    expect(afterUnequip.inv.filter((i) => i?.name === "朗基努斯")).toHaveLength(1);
    expect(afterUnequip.companionState.asuka.data.carry.map((i) => i.name)).toEqual(["红缎发带", "藏银经轮"]);
    expect(companionEquipmentOf(afterUnequip.companionState.asuka.data).weapon).toBeNull();
    expect(buildLeopardUnit(afterUnequip.companionState.asuka.data).equipAtk).toBe(0);
  });
});

describe("PR #932 Devin Review 四项细修", () => {
  it("slot=bag 的包内物（如珍珠包里的马鞍）不被误当穿戴装备", () => {
    const st = mk();
    st.companionState.asuka.data.carry = [
      { name: "皮马鞍", category: "armor", slot: "bag", def: 5 },
    ];
    expect(companionEquipmentOf(st.companionState.asuka.data).armor).toBeNull();
  });

  it("carry 原始条目缺属性时按 CATALOG_INDEX 补全（atkMul/sixDim/desc）并真实加成团战单位", () => {
    const st = mk();
    st.companionState.asuka.data.carry = [
      { name: "折柳", category: "weapon", quality: "蓝" },
    ];
    const eq = companionEquipmentOf(st.companionState.asuka.data);
    expect(eq.weapon?.atkMul).toBe(1.3);
    expect(eq.weapon?.sixDim?.身法).toBe(2);
    expect(buildLeopardUnit(st.companionState.asuka.data).special.身法).toBe(8);
  });

  it("卸下/替换饰品时仅移除该件，同槽位备用饰品（如藏银经轮）保留在 carry 中", () => {
    const st = mk();
    st.companionState.asuka.data.carry = [
      { name: "红缎发带", category: "accessory", quality: "蓝" },
      { name: "藏银经轮", category: "accessory", quality: "紫" },
    ];
    const after = apply(st, unequipCompanionItem(st, "asuka", "accessory"));
    expect(after.inv.some((i) => i?.name === "红缎发带")).toBe(true);
    expect(after.companionState.asuka.data.carry.map((i) => i.name)).toEqual(["藏银经轮"]);
  });

  it("同一刻连拆两件或与 inv 已有 id 碰撞时，backToBag 必生成互异 id", () => {
    const st = mk({
      inv: [{ id: "cmp_asuka_accessory_红缎发带_100", name: "旧物", category: "misc" }],
    });
    st.companionState.asuka.data.equipment = {
      weapon: { name: "红缎发带", category: "weapon" },
      armor: null,
      accessory: { name: "红缎发带", category: "accessory" },
    };
    const after = apply(st, unequipAllCompanionItems(st, "asuka"));
    const ids = after.inv.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("PR #932 Devin Review Round 2 两项 🔴 修复", () => {
  it("先改过另一槽位再一键全卸或拆未动过的初始装备时，清除 carry 原件且 equipment 显式写 null 不回填", () => {
    const st = mk();
    st.companionState.asuka.data.carry = [
      { name: "朗基努斯", category: "weapon", quality: "红", atk: 66 },
      { name: "红缎发带", category: "accessory", quality: "蓝" },
    ];
    // 先替换 weapon 槽
    const afterEquip = apply(st, equipCompanionItem(st, "asuka", "w1"));
    expect(afterEquip.companionState.asuka.data.equipment.accessory).toBeNull();
    expect(afterEquip.companionState.asuka.data.carry.map((i) => i.name)).toEqual(["红缎发带"]);

    // 再一键全卸
    const afterAll = apply(afterEquip, unequipAllCompanionItems(afterEquip, "asuka"));
    expect(afterAll.companionState.asuka.data.carry).toEqual([]);
    expect(afterAll.companionState.asuka.data.equipment).toEqual({ weapon: null, armor: null, accessory: null });
    expect(companionEquipmentOf(afterAll.companionState.asuka.data)).toEqual({ weapon: null, armor: null, accessory: null });
    expect(afterAll.inv.filter((i) => i?.name === "红缎发带")).toHaveLength(1);
    expect("_legacyFrom" in afterAll.inv.find((i) => i?.name === "红缎发带")).toBe(false);

    // 另一路：先改 weapon 后单拆未动过的 accessory
    const afterSingle = apply(afterEquip, unequipCompanionItem(afterEquip, "asuka", "accessory"));
    expect(afterSingle.companionState.asuka.data.carry).toEqual([]);
    expect(afterSingle.companionState.asuka.data.equipment.accessory).toBeNull();
    expect(companionEquipmentOf(afterSingle.companionState.asuka.data).accessory).toBeNull();
    expect(afterSingle.inv.filter((i) => i?.name === "红缎发带")).toHaveLength(1);
  });

  it("优先按来源数组移除且只匹配装备条目，绝不误删 slot=bag 同名赠礼，且入包前清除临时标记", () => {
    const st = mk();
    st.companionState.asuka.data.carriedItems = [
      { name: "红缎发带", category: "accessory", slot: "bag" },
    ];
    st.companionState.asuka.data.carry = [
      { name: "红缎发带", category: "accessory", slot: "bag" },
      { name: "红缎发带", category: "accessory", quality: "蓝" },
    ];
    const after = apply(st, unequipCompanionItem(st, "asuka", "accessory"));
    expect(after.companionState.asuka.data.carriedItems).toEqual([{ name: "红缎发带", category: "accessory", slot: "bag" }]);
    expect(after.companionState.asuka.data.carry).toEqual([{ name: "红缎发带", category: "accessory", slot: "bag" }]);
    const back = after.inv.find((i) => i?.name === "红缎发带");
    expect(back).toBeTruthy();
    expect(back.equipped).toBe(false);
    expect("_legacyFrom" in back).toBe(false);
    expect("slot" in back).toBe(false);
  });

  it("Devin Review：带 noCatalog 标记的同名报酬不套用图鉴词条，出战与卸回背包均保持原词条", () => {
    const reward = { id: "rw1", name: "折柳", category: "weapon", quality: "蓝", atk: 20, noCatalog: true };
    const st = mk({ inv: [...mk().inv, reward] });
    const armed = apply(st, equipCompanionItem(st, "asuka", "rw1"));
    const eq = companionEquipmentOf(armed.companionState.asuka.data);
    expect(eq.weapon.sixDim).toBeUndefined();
    expect(eq.weapon.atkMul).toBeUndefined();
    const unit = buildLeopardUnit(armed.companionState.asuka.data);
    expect(unit.equipAtk).toBe(20);
    expect(unit.special.身法).toBe(6);

    const unequipped = apply(armed, unequipCompanionItem(armed, "asuka", "weapon"));
    const back = unequipped.inv.find((i) => i?.id === "rw1");
    expect(back).toBeTruthy();
    expect(back.sixDim).toBeUndefined();
    expect(back.atkMul).toBeUndefined();
    expect(back.noCatalog).toBe(true);
  });
});
