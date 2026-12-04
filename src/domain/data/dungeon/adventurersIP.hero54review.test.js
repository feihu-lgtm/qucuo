// v0.24.19 Review 回归锁：0001 招式落槽 / 0002 快照对账 / 0003 已学判定按招名
import { describe, it, expect } from "vitest";
import { ADVENTURER_POOL_IP } from "./adventurersIP.js";
import { ocSignatureMoves } from "../../rules/companion/ocKungfu.js";
import { reconcileCarrySnapshot, carryDefSig, ocCarryItems } from "../../rules/npc/npcCarry.js";
import { deriveMovesetFromSig } from "../../rules/npc/npcMovesets.js";
import { collectLearnableMoves } from "../../rules/kungfu/learnSkill.js";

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
  it("招 id 含招名——同槽换代不再是同一身份", () => {
    const adv = find("立春·折柳剑");
    const sig = ocSignatureMoves(adv);
    const ms = deriveMovesetFromSig({ id: adv.id, name: adv.name, levelCap: adv.levelCap }, sig, { levelCap: adv.levelCap });
    const atk = ms.find((m) => m.name === "折柳分风");
    expect(atk.id).toContain("折柳分风");
    // 旧档已学旧招（老格式 id sig_<uid>_攻击、名 折柳剑诀）不挡新招
    const skills = [{ id: `sig_${adv.id}_攻击`, name: "折柳剑诀" }];
    const learnable = collectLearnableMoves({ name: adv.name, levelCap: adv.levelCap, moveset: ms }, "signature", skills, {});
    expect(learnable.map((m) => m.name)).toContain("折柳分风");
  });
  it("同名招按身份判已学——学过的不重复出现", () => {
    const adv = find("立春·折柳剑");
    const sig = ocSignatureMoves(adv);
    const ms = deriveMovesetFromSig({ id: adv.id, name: adv.name, levelCap: adv.levelCap }, sig, { levelCap: adv.levelCap });
    const learned = ms.find((m) => m.name === "折柳分风");
    const skills = [{ id: learned.id, name: "折柳分风" }];
    const learnable = collectLearnableMoves({ name: adv.name, levelCap: adv.levelCap, moveset: ms }, "signature", skills, {});
    expect(learnable.map((m) => m.name)).not.toContain("折柳分风");
  });
});
