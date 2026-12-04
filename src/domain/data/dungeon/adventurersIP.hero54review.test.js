// v0.24.19 Review 回归锁：0001 招式落槽 / 0002 快照对账 / 0003 已学判定按招名
import { describe, it, expect } from "vitest";
import { ADVENTURER_POOL_IP } from "./adventurersIP.js";
import { ocSignatureMoves } from "../../rules/companion/ocKungfu.js";
import { reconcileCarrySnapshot, carryDefSig, ocCarryItems } from "../../rules/npc/npcCarry.js";
import { deriveMovesetFromSig } from "../../rules/npc/npcMovesets.js";
import { collectLearnableMoves, tryStealFrom } from "../../rules/kungfu/learnSkill.js";

const find = (n) => ADVENTURER_POOL_IP.find((a) => a.name === n);

describe("Review 0001：疗伤/防御语义招不落攻击槽", () => {
  it.each([
    ["薜荔客", "山鬼暗药", "疗伤"],
    ["白露·蒹葭露", "海浪拂袖", "防御"],
    ["处暑·苍山铃", "山鹿跃步", "防御"],
    ["玄翎甲", "鹰翎护卫", "防御"],
    ["楼兰沙", "金纱绕影", "防御"],
    ["翠微刃", "丛林潜影", "防御"],
  ])("%s 的 %s 落 %s 槽", (who, move, slot) => {
    const sig = ocSignatureMoves(find(who));
    expect(sig[slot]?.name, `${who}.${move} 应落${slot}，实得 ${JSON.stringify(Object.fromEntries(Object.entries(sig).map(([k,v])=>[k,v?.name])))}`).toBe(move);
  });
});

describe("Review 0002：v0.24.18 形态旧快照对账", () => {
  const adv = find("立春·折柳剑");
  // v0.24.18 占位形态快照：bag 旧件 + 模板随身符，其中一件被偷
  const legacy = [
    { name: "青稞酒", category: "misc", quality: "白", slot: "bag", stolen: false },
    { name: "金疮药", category: "misc", quality: "白", slot: "bag", stolen: true }, // 被偷过
    { name: "折柳剑随身符", quality: "绿", slot: "equipment", stolen: true },        // 被偷过
    { name: "折柳剑护腕", quality: "绿", slot: "equipment", stolen: false },
  ];
  it("对账后：新武器护甲在、柳团儿在、换代旧件剔除、被偷痕迹保留", () => {
    const out = reconcileCarrySnapshot(adv, legacy);
    const names = out.map((i) => i.name);
    expect(names).toContain("青锋剑");
    expect(names).toContain("粗布衣");
    expect(names).toContain("柳团儿"); // 随从以池定义为准
    expect(names).not.toContain("青稞酒"); // 未动过+不在定义→剔除
    expect(names).toContain("金疮药");   // 被偷痕迹保留
    expect(names).toContain("折柳剑随身符");
    expect(out.find((i) => i.name === "金疮药").stolen).toBe(true);
    // 被偷过的不复活：折柳剑护腕未被偷但已不在定义——剔除；随身符即使保留也是 stolen 占位
    expect(names).not.toContain("折柳剑护腕");
    expect(out.find((i) => i.name === "折柳剑随身符").stolen).toBe(true);
  });
  it("指纹只随池定义变化：同定义快照原样、定义变则触发对账", () => {
    const sig = carryDefSig(adv);
    expect(sig).toContain("青锋剑");
    expect(sig).not.toContain("青稞酒");
    // 现役快照（新定义生成、玩家一件未动）对账为恒等
    const fresh = ocCarryItems(adv, { id: "x", name: adv.name });
    const out = reconcileCarrySnapshot(adv, fresh);
    expect(out.map((i) => i.name).sort()).toEqual(fresh.map((i) => i.name).sort());
  });
});

describe("Review 0003：换代招可学、旧招不复活、同名不重复", () => {
  it("招 id 保持 sig_uid_slot 不变——旧档已学招 id 不变（主人裁定只改判定不改 id）", () => {
    const adv = find("立春·折柳剑");
    const sig = ocSignatureMoves(adv);
    const ms = deriveMovesetFromSig({ id: adv.id, name: adv.name, levelCap: adv.levelCap }, sig, { levelCap: adv.levelCap });
    const atk = ms.find((m) => m.name === "折柳分风");
    expect(atk.id).toBe(`sig_${adv.id}_攻击`);
    // 非 54 人 NPC 同理：陈飞狐的招 id 也是槽位格式
    const cfh = find("陈飞狐");
    const ms2 = deriveMovesetFromSig({ id: cfh.id, name: cfh.name, levelCap: cfh.levelCap }, ocSignatureMoves(cfh), { levelCap: cfh.levelCap });
    expect(ms2.find((m) => m.name === "连珠三矢").id).toBe(`sig_${cfh.id}_攻击`);
  });
  it("旧档已学旧招（同 id 不同名）→换代新招可学可偷", () => {
    const adv = find("立春·折柳剑");
    const sig = ocSignatureMoves(adv);
    const ms = deriveMovesetFromSig({ id: adv.id, name: adv.name, levelCap: adv.levelCap }, sig, { levelCap: adv.levelCap });
    // 旧档：玩家已学 折柳剑诀，id 与新招完全相同（同槽撞车）——按名判定仍视为未学
    const skills = [{ id: `sig_${adv.id}_攻击`, name: "折柳剑诀" }];
    const learnable = collectLearnableMoves({ name: adv.name, levelCap: adv.levelCap, moveset: ms }, "signature", skills, {});
    expect(learnable.map((m) => m.name)).toContain("折柳分风");
  });

  it("同名招按身份判已学——学过的不重复出现", () => {
    const adv = find("立春·折柳剑");
    const sig = ocSignatureMoves(adv);
    const ms = deriveMovesetFromSig({ id: adv.id, name: adv.name, levelCap: adv.levelCap }, sig, { levelCap: adv.levelCap });
    const learned = ms.find((m) => m.name === "折柳分风");
    const skills = [{ id: learned.id, name: "折柳分风", quality: learned.quality }];
    const learnable = collectLearnableMoves({ name: adv.name, levelCap: adv.levelCap, moveset: ms }, "signature", skills, {});
    expect(learnable.map((m) => m.name)).not.toContain("折柳分风");
  });
});

describe("Review 二轮：0001 礼物保留/0003 已售不补/0004 品阶模板为准/0005 同名不同品/0006 落槽", () => {
  const adv = find("立春·折柳剑");
  it("0001 赠礼（外来 id 件）对账不丢", () => {
    const legacy = [
      { name: "青稞酒", id: "x_oc0", slot: "bag", stolen: false },
      { name: "江湖急救包", id: "gift_abc123", slot: "bag", stolen: false }, // 玩家送的礼
    ];
    const out = reconcileCarrySnapshot(adv, legacy);
    expect(out.map((i) => i.name)).toContain("江湖急救包");
    expect(out.map((i) => i.name)).not.toContain("青稞酒");
  });
  it("0003 玩家买走过的库存不因对账重新上架", () => {
    const base = ocCarryItems(adv, { id: adv.id, name: adv.name });
    const sword = base.find((i) => i.name === "青锋剑");
    // 快照缺青锋剑（被买走），sold 按其生成 id 记账
    const legacyNoSword = base.filter((i) => i.name !== "青锋剑").map((i) => ({ ...i }));
    const out = reconcileCarrySnapshot(adv, legacyNoSword, { soldKeys: { [sword.id]: true }, npcId: adv.id });
    expect(out.map((i) => i.name)).not.toContain("青锋剑");
    // 无 sold 记录的对照组：补入（定义新增语义）
    const out2 = reconcileCarrySnapshot(adv, [{ name: "青稞酒", id: "x_oc0", slot: "bag" }], { npcId: adv.id });
    expect(out2.map((i) => i.name)).toContain("青锋剑");
  });
  it("0004 同名不同品阶旧件以模板为准（紫随身符→绿）", () => {
    const legacy = [{ name: "折柳剑随身符", id: "x_oc2", quality: "紫", slot: "equipment", stolen: false }];
    const out = reconcileCarrySnapshot(adv, legacy, { npcId: adv.id });
    const t = out.find((i) => i.name === "折柳剑随身符");
    expect(t.quality).toBe("绿");
  });
  it("0005 同名不同品的通用招不互挡——学过白档拼力一击仍可学高品阶同名招", () => {
    const sig = ocSignatureMoves(adv);
    const ms = deriveMovesetFromSig({ id: adv.id, name: adv.name, levelCap: adv.levelCap }, sig, { levelCap: adv.levelCap });
    const skills = [{ id: "sig_other_攻击", name: "拼力一击", quality: "白" }];
    const learnable = collectLearnableMoves({ name: adv.name, levelCap: adv.levelCap, moveset: ms }, "signature", skills, {});
    // 折柳剑 moveset 无拼力一击（两招皆落槽），但若有同名高品阶招不应被白档挡住——用直接构造验证
    const msFake = [...ms, { id: "sig_x_攻击", name: "拼力一击", quality: "紫", type: ms[0].type }];
    const learnable2 = collectLearnableMoves({ name: adv.name, levelCap: adv.levelCap, moveset: msFake }, "signature", skills, {});
    expect(learnable2.filter((m) => m.name === "拼力一击").map((m) => m.quality)).toContain("紫");
    // 同名同品仍判已学不重复
    const skills2 = [{ id: "z", name: "折柳分风", quality: ms.find((m) => m.name === "折柳分风").quality }];
    const learnable3 = collectLearnableMoves({ name: adv.name, levelCap: adv.levelCap, moveset: ms }, "signature", skills2, {});
    expect(learnable3.map((m) => m.name)).not.toContain("折柳分风");
  });
  it("三轮 0002 玩家卖回原主的件原样保留（实收价不被模板重刷）", () => {
    const base = ocCarryItems(adv, { id: adv.id, name: adv.name });
    const sword = base.find((i) => i.name === "青锋剑");
    const soldBack = { ...sword, price: 33, sellable: true, cherish: 0 }; // 玩家卖回，台帐记实收价
    const out = reconcileCarrySnapshot(adv, [soldBack], { boughtKeys: { [sword.id]: true }, npcId: adv.id });
    const kept = out.find((i) => i.name === "青锋剑");
    expect(kept.price).toBe(33);
  });
  it("三轮 0003 dropped 痕迹与 stolen 同待遇——被捡件不重刷上架", () => {
    const base = ocCarryItems(adv, { id: adv.id, name: adv.name });
    const sword = { ...base.find((i) => i.name === "青锋剑"), dropped: true };
    const out = reconcileCarrySnapshot(adv, [sword], { npcId: adv.id });
    const kept = out.find((i) => i.name === "青锋剑");
    expect(kept.dropped).toBe(true);
  });
  it("四轮 0002 dropped（被捡）件不可再偷——偷取过滤与货架同口径", () => {
    const base = ocCarryItems(adv, { id: adv.id, name: adv.name });
    const sword = { ...base.find((i) => i.name === "青锋剑"), dropped: true };
    const npc = { name: adv.name, carriedItems: [sword], moveset: [] };
    // 好感/敏捷拉满也无法命中 dropped 件——候选池为空即无物品可偷
    // 对照：未 dropped 的同款可偷；dropped 后物品候选池为空，outcome 永不落 item
    const npcLive = { ...npc, carriedItems: [{ ...sword, dropped: false }] };
    let liveItemSeen = false;
    for (let i = 0; i < 200; i++) {
      const rr = tryStealFrom(npcLive, { 角色: { [adv.name]: { 好感度: 100 } } }, [], { moveset: [] }, 99);
      if (rr.success && rr.outcome === "item") { liveItemSeen = true; break; }
    }
    expect(liveItemSeen).toBe(true); // 对照组证明物品路径可达
    for (let i = 0; i < 200; i++) {
      const r = tryStealFrom(npc, { 角色: { [adv.name]: { 好感度: 100 } } }, [], { moveset: [] }, 99);
      if (r.success) expect(r.outcome).not.toBe("item"); // dropped 件永不入偷取候选
    }
  });
  it("0006 铃音惑敌类招落状态槽不落攻击槽", () => {
    const sig = ocSignatureMoves(find("霜蹄铃"));
    expect(sig["状态"]?.name).toBe("马铃惊敌");
    const sig2 = ocSignatureMoves(find("楼兰沙"));
    expect(sig2["状态"]?.name).toBe("沙铃惑神");
  });
});
