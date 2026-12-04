// 跨批守卫：凡名字在 NPC_SIGNATURE_MOVES 内置表且带 kungfu 的 NPC，
// 经真实构建链（buildRoomNpcWithCombat → deriveSignatureMoveset）比对
// 有/无 kungfu 的签名招组输出必须一致——内置表镜像者输出不许被 kungfu 顶掉。
// 覆盖全部 residentGroup/** 与 NPC_POOL，任一批次数据叠入后自动生效拦截。
import { describe, it, expect } from "vitest";
import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deriveSignatureMoveset } from "../domain/rules/npc/npcMovesets.js";
import { NPC_SIGNATURE_MOVES } from "../domain/data/npc/npcSignatureMoves.js";
import { buildRoomNpcWithCombat } from "../domain/rules/npc/rules.js";

const here = dirname(fileURLToPath(import.meta.url));
const rgDir = join(here, "../content/residentGroup");

async function collectAll() {
  const out = [];
  for (const f of readdirSync(rgDir).filter((x) => x.endsWith(".js") && !x.includes("test"))) {
    const mod = await import(join(rgDir, f));
    const g = mod.default?.residentGroup ?? mod.residentGroup;
    if (!g) continue;
    for (const [, list] of Object.entries(g)) {
      for (const npc of list ?? []) out.push(npc);
    }
  }
  const poolMod = await import("../domain/data/npc/npcPool.js");
  const pool = poolMod.NPC_POOL ?? poolMod.default?.NPC_POOL ?? [];
  for (const npc of pool) out.push(npc);
  return out;
}

describe("signatureMovesetStable 跨批守卫：内置表 NPC 加 kungfu 后输出不变", () => {
  it("全部 residentGroup + NPC_POOL 中表内带 kungfu 者，有/无 kungfu 经真实构建链输出一致", async () => {
    const all = await collectAll();
    const inTable = all.filter((n) => NPC_SIGNATURE_MOVES[n.name] && n.kungfu);
    expect(inTable.length, "应存在表内带 kungfu 的 NPC（守卫空转防护）").toBeGreaterThan(0);
    for (const npc of inTable) {
      const bare = JSON.parse(JSON.stringify(npc));
      delete bare.kungfu;
      const withKf = deriveSignatureMoveset(buildRoomNpcWithCombat(JSON.parse(JSON.stringify(npc)), {}));
      const withoutKf = deriveSignatureMoveset(buildRoomNpcWithCombat(bare, {}));
      expect(JSON.stringify(withKf), `${npc.name}：kungfu 顶掉了内置表签名招`).toBe(JSON.stringify(withoutKf));
    }
    console.log(`[signatureMovesetStable] 校验 ${inTable.length} 名表内带 kungfu NPC 输出一致`);
  });
});
