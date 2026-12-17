// 图鉴总账 · 人物：汇总据点固定驻场、OC 冒险者、同游伙伴、游走人物与已入库小像名录，
// 只暴露展示字段（不含任何规则计算）。每人带三个归属字段：
//   region   —— 图鉴分组名（据点名，或「同行伙伴」「江湖游侠」「曲措众生」这类）
//   district —— 落在哪个据点（不是据点的为 null）
//   room     —— 落在据点里的哪间屋（驻场人物才有；游走、未定的为 null）
// 「每个地方的谁」由 places.js 按这三个字段排成地点目录。
import { RESIDENT_NPCS } from "../npc/residentNpcs.js";
import { NPC_POOL } from "../npc/npcPool.js";
import { ADVENTURER_POOL } from "../adventurers/adventurers.js";
import { ADVENTURER_POOL_IP, FIXED_OC_REGISTRY } from "../adventurers/adventurersIP.js";
import { NPC_ART } from "../art/artManifest.js";
import { COMPANION_PROFILES } from "../npc/companionProfiles.js";
import { QUCUO_MAP } from "../map/qucuoMap.js";

const DISTRICTS = new Set(Object.keys(QUCUO_MAP));

const ART_SET = new Set(NPC_ART);
const COMPANION_REGION = new Set(["雪豹", "珍珠", "明日香"]);

const EXTRA_COMPANIONS = [
  {
    name: "明日香",
    region: "同行伙伴",
    brief: "红衣长枪的女侠，自称本女侠，与你从心灵之海一路同行而来",
    bio: "来自心灵之海的红衣长枪女侠，傲气直爽，随时可出战或留守据点。",
    levelCap: 4,
    carry: [],
  },
];

function topRoutineRegion(routineWeights) {
  if (!routineWeights || typeof routineWeights !== "object") return "江湖游走";
  const entries = Object.entries(routineWeights).sort((a, b) => b[1] - a[1]);
  return entries[0]?.[0] || "江湖游走";
}

function normalizeCarry(npc) {
  if (Array.isArray(npc.carry)) {
    return npc.carry.map((c) => (typeof c === "string" ? c : c?.name)).filter(Boolean);
  }
  const eq = Array.isArray(npc.stealables?.equipment) ? npc.stealables.equipment : [];
  const sun = Array.isArray(npc.stealables?.sundries) ? npc.stealables.sundries : [];
  return [...eq, ...sun].map((c) => (typeof c === "string" ? c : c?.name)).filter(Boolean);
}

let cachedEntries = null;
// 每个人在各份底账里的原始条目（驻场、冒险者、游走、同伴档案），供图鉴详情把全部字段摊开看
const rawByName = new Map();
const keepRaw = (name, source, data) => {
  if (!name || !data) return;
  if (!rawByName.has(name)) rawByName.set(name, []);
  rawByName.get(name).push({ source, data });
};

export function getCodexPeople() {
  if (cachedEntries) return cachedEntries;
  const byName = new Map();
  const upsert = (name, patch) => {
    if (!name) return;
    const prev = byName.get(name);
    if (!prev) {
      byName.set(name, {
        name,
        region: patch.region || "曲措众生",
        district: patch.district ?? (DISTRICTS.has(patch.region) ? patch.region : null),
        room: patch.room || null,
        brief: patch.brief || "",
        bio: patch.bio || patch.brief || "",
        levelCap: typeof patch.levelCap === "number" ? patch.levelCap : 0,
        carry: patch.carry || [],
        hasArt: ART_SET.has(name),
      });
      return;
    }
    byName.set(name, {
      ...prev,
      region: prev.region === "曲措众生" && patch.region ? patch.region : prev.region,
      district: prev.district || patch.district || (DISTRICTS.has(patch.region) ? patch.region : null),
      room: prev.room || patch.room || null,
      brief: prev.brief || patch.brief || "",
      bio: prev.bio.length >= (patch.bio || "").length ? prev.bio : patch.bio,
      levelCap: Math.max(prev.levelCap, typeof patch.levelCap === "number" ? patch.levelCap : 0),
      carry: prev.carry.length ? prev.carry : (patch.carry || []),
    });
  };

  for (const [district, list] of Object.entries(RESIDENT_NPCS)) {
    for (const npc of list || []) {
      keepRaw(npc.name, `驻场·${district}`, npc);
      upsert(npc.name, {
        region: COMPANION_REGION.has(npc.name) ? "同行伙伴" : district,
        district: COMPANION_REGION.has(npc.name) ? null : district,
        room: COMPANION_REGION.has(npc.name) ? null : (npc.innerRoom || null),
        brief: npc.brief || "",
        bio: npc.fullBio || npc.personality || npc.brief || "",
        levelCap: npc.levelCap,
        carry: normalizeCarry(npc),
      });
    }
  }

  for (const npc of EXTRA_COMPANIONS) {
    upsert(npc.name, npc);
  }

  for (const adv of [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP, ...FIXED_OC_REGISTRY]) {
    keepRaw(adv.name, "江湖冒险者", adv);
    upsert(adv.name, {
      region: adv.homeDistrict || "江湖游侠",
      brief: adv.brief || "",
      bio: adv.fullBio || adv.personality || adv.brief || "",
      levelCap: adv.levelCap,
      carry: normalizeCarry(adv),
    });
  }

  for (const npc of NPC_POOL) {
    keepRaw(npc.name, "游走人物", npc);
    upsert(npc.name, {
      region: topRoutineRegion(npc.routineWeights),
      brief: npc.brief || "",
      bio: npc.personality || npc.brief || "",
      levelCap: npc.levelCap,
      carry: normalizeCarry(npc),
    });
  }

  for (const name of NPC_ART) {
    upsert(name, { region: COMPANION_REGION.has(name) ? "同行伙伴" : "曲措众生" });
  }

  for (const profile of Object.values(COMPANION_PROFILES)) {
    const prev = byName.get(profile.beastName);
    if (!prev) continue;
    keepRaw(profile.beastName, "同伴档案", profile);
    byName.set(profile.beastName, {
      ...prev,
      humanName: profile.humanName,
      title: profile.title,
      aliases: [...profile.aliases],
      kungfu: profile.kungfu,
      nsfwProfile: profile.nsfwProfile,
      bodyProfile: profile.bodyProfile,
      bio: profile.fullBio,
      brief: profile.brief,
      carry: profile.carry.map((c) => c.name),
    });
  }

  cachedEntries = [...byName.values()].sort((a, b) => {
    const aComp = a.region === "同行伙伴" ? 0 : 1;
    const bComp = b.region === "同行伙伴" ? 0 : 1;
    if (aComp !== bComp) return aComp - bComp;
    if (a.hasArt !== b.hasArt) return a.hasArt ? -1 : 1;
    return a.name.localeCompare(b.name, "zh-CN");
  });
  return cachedEntries;
}

/**
 * 一个人在各份底账里的原始条目：[{ source: "驻场·鱼定村" | "江湖冒险者" | "游走人物" | "同伴档案", data }]。
 * 图鉴详情据此把这个人的全部字段摊开，修人设、对立绘时在这里看。没有底账条目（只有小像）的返回空数组。
 */
export function getCodexPersonRecords(name) {
  getCodexPeople();
  return rawByName.get(name) || [];
}
