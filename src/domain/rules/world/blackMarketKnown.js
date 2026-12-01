// blackmarket.auto-stamp-known（WO-27E 设计稿 §6.2.2 防锁死双保险）：
// 玩家合法踏入三处黑市或前导暗道，立即落永久识路旗——进出回程永不卡死。
export const BLACKMARKET_KNOWN_ROOMS = {
  // 天都：暗渠前导 + 暗集本体
  花池水渠暗埠: "tiandu_blackmarket_known",
  鹰曲栈道暗集: "tiandu_blackmarket_known",
  // 锦官：鬼市入口（暗道）+ 桥洞本体
  锦官鬼市入口: "jinguan_blackmarket_known",
  桥洞鬼灯集: "jinguan_blackmarket_known",
  // 广汉：挂碗巷前导 + 鬼墟两房
  "断墙狗洞·挂碗巷": "gaibang_blackmarket_known",
  "百衲鬼墟·万货旱井": "gaibang_blackmarket_known",
  "摸骨暗拍棚·换皮寮": "gaibang_blackmarket_known",
};

export const blackMarketAutoStampRule = {
  id: "blackmarket.auto-stamp-known",
  deps: (state) => [state.room?.name, state.innerRoomName, state.flags],
  run(state) {
    const where = state.innerRoomName || state.room?.name;
    const flag = BLACKMARKET_KNOWN_ROOMS[where];
    if (!flag) return null;
    const flags = state.flags || [];
    if (flags.includes(flag)) return null;
    return { changes: { flags: [...flags, flag] } };
  },
};
