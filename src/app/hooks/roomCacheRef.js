// B01+B13 房间缓存引用化的 app 层转接——JSX 不直连 domain/rules 分层红线（ratchet 73 上限）。
// 逻辑本体在 domain/rules/npc/cacheRef.js，这里只做转发。
export { slimNpcForCache, hydrateCachedNpc, normalizeRoomCache } from "../../domain/rules/npc/cacheRef.js";
