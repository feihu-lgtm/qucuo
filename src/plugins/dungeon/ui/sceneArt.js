// 地宫共屏头卡的房间场景图：按地宫编号 + 房间（出口编号 / 房型 / 机关序 / 陷阱箱）从 gridDungeonArt.assets.json
// 解析 public/art 下的 2:1 场景图；该宫没有这类图就退到本宫建筑图；整宫都没有返回 null（头卡改用水墨标题带）。
// URL 拼法与 ui/art/galleryCatalog 一致：Vite BASE_URL + 逐段 encodeURIComponent。
import GRID_DUNGEON_ART from "../../../domain/data/art/gridDungeonArt.assets.json" with { type: "json" };

const ROOT = (import.meta.env && import.meta.env.BASE_URL) || "/";
const urlOf = (path) => `${ROOT}${String(path).split("/").map(encodeURIComponent).join("/")}`;
const KIND_KEY = Object.freeze({ boss: "boss", merchant: "merchant", trade: "trade", supply: "supply", chest: "chest", entry: "entry" });

export function sceneArtFor(dungeonId, room) {
  const list = GRID_DUNGEON_ART?.dungeons?.[dungeonId];
  if (!Array.isArray(list) || !list.length) return null;
  const scenes = list.filter((a) => a?.category === "dungeon" && a.path);
  const byKey = new Map(scenes.map((a) => [a.key, a]));
  const pickFrom = (re, n) => {
    const pool = scenes.filter((a) => re.test(a.key));
    return pool.length ? pool[Math.abs(Number(n) || 0) % pool.length].key : null;
  };
  const r = room || {};
  let key = null;
  if (r.exitId && byKey.has(r.exitId)) key = r.exitId;
  else if (r.isAnchor) key = byKey.has("entry") ? "entry" : pickFrom(/^entry/, 0);
  else if (r.roomEvent?.kind && byKey.has(r.roomEvent.kind)) key = r.roomEvent.kind; // 如大集的 wife_stall
  else if (r.roomKind === "puzzle") key = pickFrom(/_puzzle_|^puzzle_/, r.puzzleIndex);
  else if (r.roomKind === "trap_chest") key = pickFrom(/^tc_|_trap_|^trap$/, (r.x || 0) + (r.y || 0));
  else if (KIND_KEY[r.roomKind]) key = KIND_KEY[r.roomKind];
  else if (r.isCheckpoint) key = "checkpoint";
  else key = ((r.x || 0) + (r.y || 0)) % 3 === 0 ? "murals" : "corridor";
  const asset = byKey.get(key) || list.find((a) => a?.category === "building" && a.path) || null;
  return asset ? { url: urlOf(asset.path), name: asset.name, key: asset.key } : null;
}
