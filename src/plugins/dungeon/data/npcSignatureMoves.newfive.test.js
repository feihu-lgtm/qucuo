// 新单 A 验收行为测试：五人各有四招、键与 boss/人物一致、
// 走战斗取招路径（deriveSignatureMoveset）拿到专属四招而非兜底随机招。
import { describe, expect, it } from "vitest";
import { NPC_SIGNATURE_MOVES, SIGNATURE_SLOT_KEYS } from "../../../domain/data/npc/npcSignatureMoves.js";
import { deriveSignatureMoveset } from "../../../domain/rules/npc/npcMovesets.js";

const FIVE = [
  { name: "魏承恩", levelCap: 4, moves: ["盘龙镇库锏", "宫墙铁壁", "内侍锁拿", "御前敛息"] },
  { name: "唐百机", levelCap: 4, moves: ["暴雨星针", "千机齿轮盾", "悬丝缚腕", "上弦定神"] },
  { name: "红衣阿史那", levelCap: 4, moves: ["伽罗缠丝剑", "红纱卸影", "迷香扰神", "闻香调息"] },
  { name: "铁臂王三", levelCap: 2, moves: ["卖艺罗汉拳", "胸口碎石架", "抱拳喝彩", "灌口烧刀"] },
  { name: "阿依古丽", levelCap: 2, moves: ["算盘飞刀", "迎客撤步", "翻倍账单", "小酌压惊"] },
];

describe("新单 A：五人专属四招", () => {
  for (const { name, moves } of FIVE) {
    it(`${name}：四槽齐全且招名与村口大集稿一致`, () => {
      const entry = NPC_SIGNATURE_MOVES[name];
      expect(entry, `${name} 未入专属表`).toBeTruthy();
      for (const slot of ["攻击", "防御", "状态", "回气"]) {
        expect(entry[slot], `${name} 缺 ${slot} 槽`).toBeTruthy();
        expect(entry[slot].name).toBeTruthy();
        expect(entry[slot].desc).toBeTruthy();
      }
      expect(["攻击", "防御", "状态", "回气"].map((s) => entry[s].name)).toEqual(moves);
    });
  }

  for (const { name, levelCap, moves } of FIVE) {
    it(`${name}：战斗取招路径拿到专属四招（非兜底）`, () => {
      const moveset = deriveSignatureMoveset({ name, levelCap }, {});
      expect(moveset, `${name} 招组派生落空`).toBeTruthy();
      const names = JSON.stringify(moveset);
      for (const move of moves) {
        expect(names).toContain(move);
      }
    });
  }

  it("boss 名册键与专属表键一致：config 里的 boss.name 都能在专属表命中", async () => {
    const { NPC_SIGNATURE_MOVES: table } = await import("../../../domain/data/npc/npcSignatureMoves.js");
    // 地宫三段 config 与村口大集 boss 名字逐字对齐专属表键
    const gridC = await import("./gridDungeonsC.js");
    const fair = await import("./marketFair.js");
    const bossNames = [];
    for (const mod of [gridC, fair]) {
      const cfgs = Object.values(mod).filter((v) => v && typeof v === "object");
      const walk = (obj) => {
        if (!obj || typeof obj !== "object") return;
        if (obj.name && obj.movesHint) bossNames.push(obj.name);
        for (const v of Object.values(obj)) if (typeof v === "object") walk(v);
      };
      for (const c of cfgs) walk(c);
    }
    for (const boss of ["魏承恩", "唐百机", "红衣阿史那", "铁臂王三"]) {
      expect(bossNames).toContain(boss);
      expect(table[boss], `${boss} boss 在档但专属表无键`).toBeTruthy();
    }
  });

  it("招式槽键枚举不超 SIGNATURE_SLOT_KEYS  authoritative 清单", () => {
    for (const { name } of FIVE) {
      for (const key of Object.keys(NPC_SIGNATURE_MOVES[name])) {
        expect(SIGNATURE_SLOT_KEYS).toContain(key);
      }
    }
  });
});
