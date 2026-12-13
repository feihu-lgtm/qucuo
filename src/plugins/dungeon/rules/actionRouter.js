// 地宫内层地图 · 房间动作路由层。
// 把「点按钮/输文本」翻译成对 runState 的确定性推进：
//   routeRoomAction 处理结构化动作（拾取/存档/开箱/陷阱箱/商人/交易/出口/BOSS/冒险者/分支）；
//   routeRoomText   处理自由文本（挂着 activePuzzle 时先走 parseIntent→applyAction，
//                   否则原样退回 needsAI，让上层 AI 意图识别接管）。

import { potWord } from "../../../domain/rules/combat/lifePractice.js";
import { resolveRoomEvent } from "./events.js";
import { mergeLoot, calcDungeonCheckRate, buildCombatNpc } from "./internal.js";

function applyFirstStrikeBonus(npc, runState) {
  const bonus = Number(runState?.envState?.firstStrikeBonus) || 0;
  if (!bonus || !npc) return npc;
  const sp = { ...(npc.special || {}) };
  sp.身法 = (Number(sp.身法) || 0) + Math.round(bonus * 10);
  return { ...npc, special: sp };
}

import { DUNGEON_DISTRICTS_ALL } from "../data/districts.js";
import { getAdventurerById } from "./dungeonPool.js";
import { rollChestRewards, runEnd, peddlerGoods } from "./mapRun.js";
import { random } from "../../../utils/rng.js";
import { itemTier } from "../../../domain/data/items/tierNames.js";

const PICK_LABEL = /拾取|捡起|捡起来|拿走/;
const SAVE_LABEL = /记录存档|存档|歇脚|休整/;

const withRoom = (runState, room) => ({
  ...runState,
  map: { ...runState.map, rooms: { ...runState.map.rooms, [runState.current]: room } },
});
const roomOf = (runState) => runState.map?.rooms?.[runState.current] || null;

const markEvent = (runState, patch) => {
  const room = roomOf(runState);
  if (!room?.roomEvent) return runState;
  return withRoom(runState, { ...room, roomEvent: { ...room.roomEvent, ...patch } });
};

// 13×13 大平面：房间事件了结（非「离开」）即记入 clearedRooms 账本，随 7 天世界落盘；
// 旧 10 区图没有世界持久化，不记（#669）。
const recordCleared = (runState) => (runState.map?.gridSize
  ? { ...runState, clearedRooms: [...new Set([...(runState.clearedRooms || []), runState.current])] }
  : runState);

const takeCheckpoint = (runState) => ({
  room: runState.current,
  hp: [...runState.hp],
  loot: { ...runState.loot, items: [...runState.loot.items] },
  step: runState.step,
});

const availableSilver = (rs) =>
  Math.max(0, (rs.charMoney || 0) + (rs.loot?.money || 0) - (rs.spentMoney || 0));

export function adjustEnvMeter(rs, config, delta) {
  const m = config?.envMeter;
  if (!m) return rs;
  const cur = rs.envTags?.[m.tagKey]?.[m.field] || 0;
  const nextVal = delta === 0 ? 0 : Math.max(0, Math.min(m.max ?? 3, cur + delta));
  return {
    ...rs,
    envTags: { ...(rs.envTags || {}), [m.tagKey]: { ...(rs.envTags?.[m.tagKey] || {}), [m.field]: nextVal } },
  };
}

function paySilver(rs, cost) {
  const lootMoney = rs.loot?.money || 0;
  const fromLoot = Math.min(lootMoney, cost);
  const fromChar = cost - fromLoot;
  return {
    ...rs,
    loot: { ...rs.loot, money: lootMoney - fromLoot },
    spentMoney: (rs.spentMoney || 0) + fromChar,
  };
}

function revealOneExit(runState) {
  const exits = runState.map?.exitRooms || [];
  // 已到过的出口在雾图上本就可见——「揭示」它们零信息，视同已揭示跳过（Review 修）。
  const revealed = new Set([...(runState.revealedExits || []), ...(runState.unlockedExits || []), ...(runState.visited || [])]);
  const nextExit = exits.find((name) => !revealed.has(name));
  if (!nextExit) return { runState, revealedName: null };
  const r = runState.map.rooms[nextExit];
  return {
    runState: { ...runState, revealedExits: [...(runState.revealedExits || []), nextExit] },
    revealedName: nextExit,
    coords: r ? `(${r.x},${r.y})` : "",
  };
}

function applyEffects(runState, res) {
  const next = { ...runState, hp: [...runState.hp], log: [...runState.log] };
  for (const e of res.effects || []) {
    if (e.type === "hp_loss") next.hp[0] = Math.max(0, next.hp[0] - (e.amount || 0));
    if (e.type === "checkpoint") next.checkpoint = takeCheckpoint(next);
  }
  const d = res.lootDelta || {};
  const delta = { ...d };
  if (d.supplies) { delta.pot = (delta.pot || 0) + d.supplies; delete delta.supplies; }
  if (delta.money || delta.exp || delta.pot || delta.items?.length) {
    next.loot = mergeLoot(next.loot, delta);
  }
  next.log.push(res.log);
  return next;
}

function chooseOption(runState, option, { attrs, rng }) {
  const eff = option.effect || {};
  if (eff.type === "leave") {
    const next = markEvent(runState, { options: undefined });
    next.log = [...next.log, `${option.label}，就此作罢。`];
    return { runState: next, log: next.log[next.log.length - 1] };
  }
  let success = true;
  let rate = null;
  if (option.check) {
    const dcBonus = Number(runState?.envState?.checkDcBonus) || 0;
    rate = calcDungeonCheckRate(Number(attrs?.[option.check]) || 5, (option.dc ?? 5) + dcBonus);
    success = rng() * 100 < rate;
  }
  const outcome = eff.outcome || "";
  const log = success
    ? `${option.label}——${outcome || "成了。"}`
    : `${option.label}——火候差了一线，${outcome || "没能如愿。"}`;
  let next = recordCleared(markEvent(runState, { resolved: true, options: undefined }));
  next.log = [...next.log, log];
  // 色色卡奇遇成功直接点亮对应收藏 flag
  const cardFlag = roomOf(runState)?.roomEvent?.cardFlag;
  if (success && cardFlag && eff.type === "nsfw_resolve") {
    next.unlockedCards = [...new Set([...(next.unlockedCards || []), cardFlag])];
  }
  return {
    runState: next,
    log,
    branchEffect: { type: eff.type, check: option.check || null, dc: option.dc ?? 0, rate, success },
  };
}

// ── 叙事先行 beat 注册表（大集女伴/特产摊/喂珍珠等新事件的闸与落账，纯函数）──
// gate：过闸——闸不过返回 { refuse }（系统提示，不调 AI）；过了返回 { prompt, npcName }，
//   prompt 是系统事实拼成的提示词事实，只许 AI 照着写、不许改数。
// settle：重裁落账——AI 写成后由 settleBeatAction 按最新 runState 重跑 gate 再调用，
//   扣钱/加好感/加热闹度/清房间，AI 正文进 run.log。
// 设计稿：docs/_archive/村口大集_字段级与逻辑代码详设.md 3.2/3.4。房间产出这些选项在 U4/U5 接线。
const wifeEncounterOf = (config, option) =>
  (config?.wifeEncounters || []).find((w) => w.npcId === option.npcId) || null;

export const BEAT_ACTIONS = {
  wifeTreat: {
    gate(runState, option, { config } = {}) {
      const w = wifeEncounterOf(config, option);
      const cost = w?.treatCost ?? option.treatCost ?? 10;
      const npcName = option.npcName || "她";
      // 已结事件/已清房间不得重复派发——连点两下、飞行中重进都不能再开一局（Review 实证）。
      const evNow = roomOf(runState)?.roomEvent;
      if (evNow?.resolved || (runState.clearedRooms || []).includes(runState.current)) {
        return { refuse: "  这一处已经罢了——换个摊子再逛。" };
      }
      if (availableSilver(runState) < cost) return { refuse: `  银两不够——请点心要 ${cost} 两，眼下凑不出。` };
      return {
        npcName,
        cost,
        prompt: `集市摊前，玩家花 ${cost} 两银子请${npcName}吃糖葫芦点心。${npcName}受了这一请，眉眼松动，与玩家多说了一会话。`,
      };
    },
    settle(runState, option, { config, narratedText } = {}) {
      const w = wifeEncounterOf(config, option);
      const cost = w?.treatCost ?? option.treatCost ?? 10;
      // 好感按 npcId 记键（梅朵三处重名，稿子定按 ID 匹配），显示名结算时运行期反查。
      const favorKey = option.npcId || option.npcName || "unknown";
      let next = paySilver(runState, cost);
      next.favorDeltas = { ...(next.favorDeltas || {}), [favorKey]: ((next.favorDeltas || {})[favorKey] || 0) + 4 };
      next = adjustEnvMeter(next, config, +1);
      next = recordCleared(markEvent(next, { resolved: true, options: undefined }));
      // 不许预制正文：进得了 settle 必有 AI 正文（settleBeatAction 空正文拒落账兜底）。
      next.log = [...next.log, narratedText];
      return next;
    },
  },
  wifeChat: {
    gate(runState, option) {
      const npcName = option.npcName || "她";
      const evNow = roomOf(runState)?.roomEvent;
      if (evNow?.resolved || (runState.clearedRooms || []).includes(runState.current)) {
        return { refuse: "  这一处已经罢了——换个摊子再逛。" };
      }
      return {
        npcName,
        prompt: `集市摊前，玩家上前与${npcName}搭话寒暄，两人就着摊前灯火说了一会子话，彼此熟络了几分。`,
      };
    },
    settle(runState, option, { config, narratedText } = {}) {
      const favorKey = option.npcId || option.npcName || "unknown";
      let next = { ...runState };
      next.favorDeltas = { ...(next.favorDeltas || {}), [favorKey]: ((next.favorDeltas || {})[favorKey] || 0) + 2 };
      next = adjustEnvMeter(next, config, +1);
      next = recordCleared(markEvent(next, { resolved: true, options: undefined }));
      next.log = [...next.log, narratedText];
      return next;
    },
  },
  stallBuy: {
    gate(runState, option, { config } = {}) {
      const st = (config?.specialtyStalls || []).find((x) => x.region === option.region);
      const it = st?.items?.find((x) => x.name === option.itemName);
      const price = it?.price ?? option.price ?? 10;
      const evNow = roomOf(runState)?.roomEvent;
      if (evNow?.resolved || (runState.clearedRooms || []).includes(runState.current)) {
        return { refuse: "  这一处已经罢了——换个摊子再逛。" };
      }
      if (!it) return { refuse: "  这宗货刚刚卖断了。" };
      if (availableSilver(runState) < price) return { refuse: `  银两不够——「${option.itemName}」要 ${price} 两。` };
      return {
        cost: price,
        prompt: `${option.region}特产摊前，玩家花 ${price} 两银子买下「${option.itemName}」。摊主热情吆喝，买卖两欢。`,
      };
    },
    settle(runState, option, { config, narratedText } = {}) {
      // settle 与 gate 同源：按 config 重新查册价，伪造 option.price 不生效；货不在册拒落账。
      const st = (config?.specialtyStalls || []).find((x) => x.region === option.region);
      const it = st?.items?.find((x) => x.name === option.itemName);
      if (!it) return runState;
      let next = paySilver(runState, it.price);
      next.loot = mergeLoot(next.loot, { items: [option.itemName] });
      next = adjustEnvMeter(next, config, +1);
      next = recordCleared(markEvent(next, { resolved: true, options: undefined }));
      next.log = [...next.log, narratedText];
      return next;
    },
  },
  // 谜题解开（副本谜题交互单元）：解开瞬间只出 beat——AI 写成后重裁落账；
  // 同一题只记一次（solvedPuzzles 账），大集解谜落账热闹度 +1。
  puzzleSolve: {
    gate(runState, option) {
      const room = option.puzzleRoom || runState.current;
      if ((runState.solvedPuzzles || []).includes(room)) return { refuse: "  这道机关已经解开了。" };
      if (runState.map?.rooms?.[room]?.roomEvent?.resolved) return { refuse: "  这道机关已经解开了。" };
      return { cost: null, prompt: option.prompt || "玩家解开了地宫机关谜题，机括轰然运转，奖赏就在眼前。" };
    },
    settle(runState, option, { config, narratedText } = {}) {
      const room = option.puzzleRoom || runState.current;
      // 重裁：同题不重复发奖——solvedPuzzles 与 roomEvent.resolved 任一已记即原样退回
      if ((runState.solvedPuzzles || []).includes(room)) return runState;
      if (runState.map?.rooms?.[room]?.roomEvent?.resolved) return runState;
      let next = { ...runState };
      delete next.activePuzzle;
      next = markEvent(next, { resolved: true, options: undefined });
      // 不分 grid 一律记账：防重只看这本账
      next.solvedPuzzles = [...new Set([...(next.solvedPuzzles || []), room])];
      if (next.map?.gridSize) {
        next.loot = mergeLoot(next.loot, { money: 20, exp: 5, pot: 8 });
      }
      // 只有大集解谜加热闹度——其他宫的环境槽是警戒/灯火等危害槽，解开谜题不该推高（Review 修）。
      if (config?.envMeter?.tagKey === "buzz") next = adjustEnvMeter(next, config, +1);
      next.log = [...next.log, narratedText];
      return next;
    },
  },
  // 大集市井三人（详设 5.6）：算命/杂耍/货郎，全部先闸后 AI 后重裁落账。
  dajiDivine: {
    gate(runState, option, { config } = {}) {
      const npc = (config?.neutralNpcs || []).find((x) => x.id === option.npcId && x.mechanic === "divine");
      if (!npc) return { refuse: "  算命摊子这会儿没人。" };
      const evNow = roomOf(runState)?.roomEvent;
      if (evNow?.resolved || (runState.clearedRooms || []).includes(runState.current)) {
        return { refuse: "  这一签已经求过了——换个摊子再逛。" };
      }
      if (availableSilver(runState) < npc.cost) return { refuse: `  银两不够——求一签要 ${npc.cost} 两。` };
      return { cost: npc.cost, npcName: npc.name, prompt: npc.prompt };
    },
    settle(runState, option, { config, narratedText } = {}) {
      const npc = (config?.neutralNpcs || []).find((x) => x.id === option.npcId && x.mechanic === "divine");
      if (!npc) return runState;
      let next = paySilver(runState, npc.cost);
      next.loot = mergeLoot(next.loot, { pot: 2 });
      next = adjustEnvMeter(next, config, +1);
      next = recordCleared(markEvent(next, { resolved: true, options: undefined }));
      next.log = [...next.log, narratedText];
      return next;
    },
  },
  dajiTricks: {
    gate(runState, option, { config } = {}) {
      const npc = (config?.neutralNpcs || []).find((x) => x.id === option.npcId && x.mechanic === "tricks");
      if (!npc) return { refuse: "  杂耍场子这会儿没开锣。" };
      const evNow = roomOf(runState)?.roomEvent;
      if (evNow?.resolved || (runState.clearedRooms || []).includes(runState.current)) {
        return { refuse: "  这一场已经捧过场了——换个摊子再逛。" };
      }
      if (availableSilver(runState) < npc.cost) return { refuse: `  银两不够——捧场要 ${npc.cost} 两。` };
      return { cost: npc.cost, npcName: npc.name, prompt: npc.prompt };
    },
    settle(runState, option, { config, narratedText } = {}) {
      const npc = (config?.neutralNpcs || []).find((x) => x.id === option.npcId && x.mechanic === "tricks");
      if (!npc) return runState;
      let next = paySilver(runState, npc.cost);
      const rev = revealOneExit(next);
      next = rev.runState;
      if (!rev.revealedName) next.loot = mergeLoot(next.loot, { money: 15 });
      next = recordCleared(markEvent(next, { resolved: true, options: undefined }));
      next.log = [...next.log, narratedText];
      return next;
    },
  },
  dajiPeddlerBuy: {
    gate(runState, option, { config } = {}) {
      // 必须是本房货郎这一集 seeded 抽中的 3 件之一——防伪造 option 买全册特产。
      const onSale = peddlerGoods(config, runState.runId || runState.seed, runState.current).some((g) => g.name === option.itemName);
      if (!onSale) return { refuse: "  阿牛的挑子上没有这宗货。" };
      const st = (config?.specialtyStalls || []).find((x) => x.region === option.region);
      const it = st?.items?.find((x) => x.name === option.itemName);
      if (!it) return { refuse: "  这宗货刚刚卖断了。" };
      if ((runState.peddlerBought?.[runState.current] || []).includes(option.itemName)) {
        return { refuse: "  这件已经卖出去了。" };
      }
      if (availableSilver(runState) < it.price) return { refuse: `  银两不够——「${option.itemName}」要 ${it.price} 两。` };
      const npc = (config?.neutralNpcs || []).find((x) => x.mechanic === "peddler");
      return { cost: it.price, npcName: npc?.name || "货郎阿牛", prompt: `${npc?.prompt || ""}（买下「${option.itemName}」）` };
    },
    settle(runState, option, { config, narratedText } = {}) {
      // 与 gate 同源：先核本房货单（seeded 3 件），再按 config 重查册价；不在货单/不在册拒落账。
      const onSale = peddlerGoods(config, runState.runId || runState.seed, runState.current).some((g) => g.name === option.itemName);
      if (!onSale) return runState;
      const st = (config?.specialtyStalls || []).find((x) => x.region === option.region);
      const it = st?.items?.find((x) => x.name === option.itemName);
      if (!it) return runState;
      let next = paySilver(runState, it.price);
      next.loot = mergeLoot(next.loot, { items: [option.itemName] });
      const roomName = runState.current;
      const bought = [...(runState.peddlerBought?.[roomName] || []), option.itemName];
      next.peddlerBought = { ...(runState.peddlerBought || {}), [roomName]: bought };
      // 货郎库存按「每次进集」重抽（详设 5.6）——卖完只结本 run 内事件，不 recordCleared：
      // clearedRooms 会随 syncDungeonWorld 跨 run 持久，结房会让下集摊子死锁（Review 修）。
      const evNow = roomOf(next)?.roomEvent;
      const remaining = (evNow?.options || []).filter((o) => o.beatAction === "dajiPeddlerBuy" && !bought.includes(o.itemName));
      if (!remaining.length) {
        next = markEvent(next, { resolved: true, options: undefined });
      } else {
        next = markEvent(next, { options: (evNow?.options || []).filter((o) => !(o.beatAction === "dajiPeddlerBuy" && bought.includes(o.itemName))) });
      }
      next.log = [...next.log, narratedText];
      return next;
    },
  },
  pearlFeed: {
    gate(runState, option, { config } = {}) {
      if (!runState.marketChampion || runState.pearlFed) return { refuse: "  戏台上下这会儿用不上吃食。" };
      const buzz = runState.envTags?.buzz?.level || 0;
      if (buzz < 3) return { refuse: "  集市还不够热闹——珍珠懒得理你，先去集上转转。" };
      const invNames = (runState.playerInv || []).map((x) => (typeof x === "string" ? x : x?.name));
      const lootNames = (runState.loot?.items || []).map((x) => (typeof x === "string" ? x : x?.name));
      const food = option.food && (invNames.includes(option.food) || lootNames.includes(option.food)) ? option.food : null;
      if (!food) return { refuse: "  手上没有珍珠吃得的吃食——去集上采买一些再来。" };
      return {
        npcName: "珍珠",
        prompt: `擂台头彩之后，玩家拿着${food}走到草料棚前喂小白马珍珠。珍珠凑过来就着玩家的手大嚼，鬃毛蹭着掌心，尾巴摇个不停。`,
      };
    },
    settle(runState, option, { config, narratedText } = {}) {
      let next = { ...runState };
      // 消耗一份吃食（loot 优先，背包次之）：
      // - loot 路径直接移除即可——loot 尚未入背包，记 usedItems 会误扣背包同名食；
      // - 背包路径 playerInv 只是 run 内快照，settleDungeonRun 不认它——必须记 usedItems
      //   才会在结算时从真背包扣掉这份食（两路各扣一次、不多不少）。
      const food = option.food;
      const lootItems = [...(next.loot?.items || [])];
      const li = lootItems.findIndex((x) => (typeof x === "string" ? x : x?.name) === food);
      if (li >= 0) {
        lootItems.splice(li, 1);
        next.loot = { ...next.loot, items: lootItems };
      } else {
        next.playerInv = (next.playerInv || []).filter((x) => (typeof x === "string" ? x : x?.name) !== food);
        next.usedItems = [...(next.usedItems || []), food];
      }
      next.favorDeltas = { ...(next.favorDeltas || {}), resident_pearl: ((next.favorDeltas || {}).resident_pearl || 0) + 6 };
      next.pearlFed = true;
      next.bossDefeated = true;
      next.log = [...next.log, narratedText];
      return runEnd(next, "victory").runState;
    },
  },
};

// 纯探闸（不落账）：叙事前预裁与叙事前后重裁都用它——闸过返回 { pass:true, gated }。
export function probeBeatGate(runState, beat) {
  const handler = BEAT_ACTIONS[beat?.kind];
  if (!handler) return { pass: false, refuse: null };
  const config = DUNGEON_DISTRICTS_ALL[runState.districtKey] || {};
  const gated = handler.gate(runState, beat?.option || {}, { config });
  return gated.refuse ? { pass: false, refuse: gated.refuse } : { pass: true, gated };
}

// 重裁落账统一入口：按最新 runState 重跑 gate——闸不过（钱已不够、房已清）零落账；
// 过了才调 settle 扣钱加好感。返回 { applied, runState, refuse }。
export function settleBeatAction(runState, beat, { narratedText } = {}) {
  const handler = BEAT_ACTIONS[beat?.kind];
  if (!handler) return { applied: false, runState, refuse: null };
  // 没有 AI 正文就不该落账——预制兜底句已删，空正文进 settle 等于偷渡预制（Review 实证）。
  if (!narratedText || !String(narratedText).trim()) return { applied: false, runState, refuse: null };
  const config = DUNGEON_DISTRICTS_ALL[runState.districtKey] || {};
  const gated = handler.gate(runState, beat.option || {}, { config });
  if (gated.refuse) return { applied: false, runState, refuse: gated.refuse };
  const next = handler.settle(runState, beat.option || {}, { config, narratedText });
  return { applied: true, runState: next, refuse: null };
}

function handleGridOption(runState, room, ev, option, { attrs, rng }) {
  const config = DUNGEON_DISTRICTS_ALL[runState.districtKey] || {};
  const roomName = runState.current;

  // 金蛋领取（详设 3.4）：路由只出标记——实际开奖走 main 现有 handleGoldenEgg 链，
  // 领取成功后由界面层回调 routeRoomAction 加热闹度，这里不落任何账。
  if (option.goldenEggClaim) {
    return { runState, log: null, eggClaim: { npcName: config.merchant?.npcName || "元朵朵", npcId: config.merchant?.npcId } };
  }

  // 叙事先行 beat：不改 runState——闸不过直接系统提示（不调 AI）；
  // 闸过只出 beat 描述（提示词事实+身份指纹），AI 写成后经 settleBeatAction 重裁落账。
  if (option.beatAction) {
    const handler = BEAT_ACTIONS[option.beatAction];
    if (!handler) return { runState, log: null };
    const gated = handler.gate(runState, option, { config });
    if (gated.refuse) {
      const next = { ...runState, log: [...runState.log, gated.refuse] };
      return { runState: next, log: gated.refuse };
    }
    return {
      beat: {
        kind: option.beatAction,
        label: option.label,
        npcName: gated.npcName || option.npcName || null,
        costsMoney: gated.cost != null,
        districtName: runState.displayName || runState.districtKey,
        prompt: gated.prompt,
        option: { ...option },
        identity: { seed: runState.seed, room: runState.current, step: runState.step, runId: runState.runId },
      },
    };
  }

  // 纯离场类选项（不写账、不结房——回头还能再来）：妻摊点头走开/首领房先去转转/市井摊挤出去。
  if (option.wifeAction === "leave" || option.neutralAction === "leave" || option.leaveBossRoom) {
    const next = { ...runState, log: [...runState.log, `${option.label}。`] };
    return { runState: next, log: next.log[next.log.length - 1] };
  }

  if (option.isBossAction) {
    const b = config.boss;
    const npc = applyFirstStrikeBonus(buildCombatNpc(b, `boss_${runState.districtKey}`), runState);
    const next = {
      ...runState,
      status: "combat",
      activeBattle: { npc, isBoss: true, reward: b.reward || { money: 120, exp: 25, pot: 30 }, roomName },
      log: [...runState.log, `你踏步上前，直面镇宫首领「${b.name}」！`],
    };
    return { runState: next, log: next.log[next.log.length - 1], combatNpc: npc };
  }

  if (option.isExitUnlock) {
    const unlock = room.exitUnlock || { type: "check", stat: "身法", dc: 5 };
    if (unlock.type === "guard") {
      const tpl = (config.enemies || []).find((e) => e.id === unlock.enemyId) || config.enemies?.[0];
      const npc = applyFirstStrikeBonus(buildCombatNpc(tpl, `exit_${roomName}`), runState);
      const next = {
        ...runState,
        status: "combat",
        activeBattle: { npc, unlockExitRoom: roomName, reward: tpl?.reward || { money: 25, exp: 5, pot: 4 }, roomName },
        log: [...runState.log, `守在出口的「${npc.name}」拔刃拦路！`],
      };
      if (tpl?.alarmOnFight) {
        const bumped = adjustEnvMeter(next, config, +1);
        return { runState: bumped, log: bumped.log[bumped.log.length - 1], combatNpc: npc };
      }
      return { runState: next, log: next.log[next.log.length - 1], combatNpc: npc };
    }
    const hasBypass = unlock.bypassItem && (
      (runState.playerInv || []).some((i) => (i?.name || i) === unlock.bypassItem)
      || (runState.loot?.items || []).some((i) => (i?.name || i) === unlock.bypassItem)
    );
    const dcBonus = Number(runState?.envState?.checkDcBonus) || 0;
    const rate = hasBypass ? 100 : calcDungeonCheckRate(Number(attrs?.[unlock.stat]) || 5, (unlock.dc ?? 5) + dcBonus);
    const ok = hasBypass || rng() * 100 < rate;
    if (ok) {
      let next = withRoom(runState, {
        ...room,
        exitUnlocked: true,
        roomEvent: { ...ev, resolved: true, options: undefined },
      });
      next.unlockedExits = [...new Set([...(next.unlockedExits || []), roomName])];
      next.unlockedEntries = [...new Set([...(next.unlockedEntries || []), roomName])];
      const log = hasBypass
        ? `以「${unlock.bypassItem}」拨开暗扣，战术出口「${roomName}」已打通！`
        : `★ 检定通过，战术出口「${roomName}」已打通（下次下本可直接由此潜入）！`;
      next.log = [...next.log, log];
      return { runState: next, log };
    }
    const nextHp = [Math.max(1, runState.hp[0] - 8), runState.hp[1]];
    const next = { ...runState, hp: nextHp, log: [...runState.log, `尝试打通「${roomName}」失手，震伤手腕（气血 -8）。`] };
    return { runState: next, log: next.log[next.log.length - 1] };
  }

  if (option.label === "暂不动手") {
    const next = { ...runState, log: [...runState.log, "你暂且记下出口位置，未急着动手。"] };
    return { runState: next, log: next.log[next.log.length - 1] };
  }

  if (option.chestAction === "inspect") {
    const ok = rng() * 100 < calcDungeonCheckRate(Number(attrs?.智谋) || 5, 5);
    const bonus = ok ? 12 : 0;
    const nextOpts = ev.options.filter((o) => o.chestAction !== "inspect");
    let next = markEvent(runState, { options: nextOpts });
    if (bonus) next.loot = mergeLoot(next.loot, { money: bonus });
    const log = ok ? "你在箱底缝隙顺手摸出 12 两漏网散银。" : "箱身严丝合缝，没看出额外暗扣。";
    next.log = [...next.log, log];
    return { runState: next, log };
  }

  if (option.chestAction === "open") {
    const res = rollChestRewards(ev.chestTier || room.chestTier || "wood", config, {
      seed: runState.seed,
      roomName,
      playerFlags: runState.playerFlags,
      playerSkills: runState.playerSkills,
      playerInv: runState.playerInv,
      unlockedCards: runState.unlockedCards,
      learnedSkills: runState.learnedSkills,
      lootItems: runState.loot?.items,
    });
    let next = markEvent(runState, { resolved: true, options: undefined });
    next.loot = mergeLoot(next.loot, { money: res.money, exp: res.exp, pot: res.pot, items: res.items });
    next.openedChests = [...new Set([...(next.openedChests || []), roomName])];
    if (res.learnedSkill) next.learnedSkills = [...(next.learnedSkills || []), res.learnedSkill];
    if (res.cardUnlocked) next.unlockedCards = [...new Set([...(next.unlockedCards || []), res.cardUnlocked.flag])];
    if (res.divineDrop) next.divineFlags = [...new Set([...(next.divineFlags || []), res.divineDrop.flag])];
    const itemText = res.items.map((i) => i.name || i).join("、");
    const log = `开启宝匣：得银 ${res.money} 两、经验 ${res.exp}、${potWord()} ${res.pot}${itemText ? `、${itemText}` : ""}。${res.notes?.length ? res.notes.join("；") : ""}`;
    next.log = [...next.log, log];
    return { runState: next, log };
  }

  if (option.trapAction) {
    const tc = ev.trapConfig || {};
    let next = markEvent(runState, { resolved: true, options: undefined });
    next.openedChests = [...new Set([...(next.openedChests || []), roomName])];
    if (option.trapAction === "skip") {
      const log = "你看出了匣上暗簧不对劲，稳妥绕开不贪。";
      next.log = [...next.log, log];
      return { runState: next, log };
    }
    const rate = option.trapAction === "disarm"
      ? calcDungeonCheckRate(Number(attrs?.[tc.stat]) || 5, (tc.dc ?? 6) + (Number(runState?.envState?.trapDcBonus) || 0))
      : 35;
    if (rng() * 100 < rate) {
      const items = tc.successItem ? [tc.successItem] : [];
      next.loot = mergeLoot(next.loot, { money: tc.successMoney || 30, exp: 5, pot: 4, items });
      const log = `拆去陷阱暗簧！反倒从中摸出 ${tc.successMoney || 30} 两银子${items[0] ? `与「${items[0].name}」` : ""}。`;
      next.log = [...next.log, log];
      return { runState: next, log };
    }
    const loss = tc.hpLoss || 15;
    next.hp = [Math.max(1, next.hp[0] - loss), next.hp[1]];
    next = adjustEnvMeter(next, config, 1);
    const failMsg = tc.failText || config.texts?.trapFailText || "机括骤发伤身";
    const log = `触发${tc.title || "陷阱箱"}机关！${failMsg}（气血 -${loss}）。`;
    next.log = [...next.log, log];
    return { runState: next, log };
  }

  if (option.merchantBuy) {
    const good = config.merchant?.goods?.find((g) => g.id === option.merchantBuy);
    if (!good) return { runState, log: null };
    const bought = runState.marketBought?.[good.id] || 0;
    if (bought >= (good.limit || 99)) {
      const next = { ...runState, log: [...runState.log, `${config.merchant?.npcName || "摊主"}摆摆手：「${good.name}」这批已经卖空了。`] };
      return { runState: next, log: next.log[next.log.length - 1] };
    }
    if (availableSilver(runState) < good.price) {
      const next = { ...runState, log: [...runState.log, `银两不足（需 ${good.price} 两，当前可用 ${availableSilver(runState)} 两）。`] };
      return { runState: next, log: next.log[next.log.length - 1] };
    }
    let next = paySilver(runState, good.price);
    next.marketBought = { ...(next.marketBought || {}), [good.id]: bought + 1 };
    let note = `花 ${good.price} 两买下「${good.name}」。`;
    if (good.effect?.resetAlarm) {
      next = adjustEnvMeter(next, config, 0);
      note += ` 燃起「${good.name}」，${config.envMeter?.label || "警戒"}已清零。`;
    } else if (good.effect?.revealExit) {
      const rev = revealOneExit(next);
      next = rev.runState;
      note += rev.revealedName
        ? ` 残图标出未探出口「${rev.revealedName}」位于 ${rev.coords}。`
        : ` ${config.texts?.exitsAllRevealedText || "此地所有战术出口已尽数在握。"}`;
    } else if (good.effect?.blindBox) {
      const boxPool = [...(config.chestPools?.iron?.items || []), ...(config.chestPools?.stone?.items || [])];
      const fallback = config.texts?.blindBoxFallback || boxPool[0] || { name: "铁网僧袍", category: "armor", quality: "蓝" };
      const pick = boxPool[Math.floor(rng() * boxPool.length) % Math.max(1, boxPool.length)] || fallback;
      next.loot = mergeLoot(next.loot, { items: [pick] });
      note += ` 当场拆封，开出「${pick.name}」（${itemTier(pick).name}）！`;
    } else {
      next.loot = mergeLoot(next.loot, { items: [{ name: good.name, category: good.category || "misc", quality: good.quality || "白", desc: good.desc }] });
    }
    next.log = [...next.log, note];
    return { runState: next, log: note };
  }

  if (option.merchantSell) {
    const keep = [];
    let gained = 0;
    let soldCount = 0;
    for (const item of runState.loot?.items || []) {
      const name = typeof item === "string" ? item : item?.name;
      const q = typeof item === "object" ? item?.quality : "白";
      const isKey = name === config.divineArm?.itemName || name === config.divineArm?.clueItem || q === "红" || q === "橙";
      if (isKey) {
        keep.push(item);
      } else {
        const val = q === "紫" ? 45 : q === "蓝" ? 28 : q === "绿" ? 16 : 10;
        gained += val;
        soldCount += 1;
      }
    }
    if (!soldCount) {
      const next = { ...runState, log: [...runState.log, "行囊里眼下没有可出手的普通货色。"] };
      return { runState: next, log: next.log[next.log.length - 1] };
    }
    const next = {
      ...runState,
      loot: { ...runState.loot, money: (runState.loot?.money || 0) + gained, items: keep },
      log: [...runState.log, `在黑摊脱手 ${soldCount} 件杂货，换回银两 ${gained} 两。`],
    };
    return { runState: next, log: next.log[next.log.length - 1] };
  }

  if (option.tradeAction) {
    const tr = ev.tradeConfig;
    if (option.tradeAction === "decline" || !tr) {
      const next = markEvent({ ...runState, clearedRooms: [...new Set([...(runState.clearedRooms || []), roomName])] }, { resolved: true, options: undefined });
      next.log = [...next.log, "你抱拳谢绝，对方收起物事隐入暗处。"];
      return { runState: next, log: next.log[next.log.length - 1] };
    }
    if (availableSilver(runState) < tr.cost) {
      const next = { ...runState, log: [...runState.log, `银两不够（需 ${tr.cost} 两）。`] };
      return { runState: next, log: next.log[next.log.length - 1] };
    }
    let next = paySilver(runState, tr.cost);
    next = markEvent(next, { resolved: true, options: undefined });
    next.clearedRooms = [...new Set([...(next.clearedRooms || []), roomName])];
    let note = `付银 ${tr.cost} 两成交：`;
    if (tr.rewardType === "revealExit") {
      const rev = revealOneExit(next);
      next = rev.runState;
      note += rev.revealedName ? `对方指明了「${rev.revealedName}」方位 ${rev.coords}。` : "对方多塞给你 15 两作为回礼。";
      if (!rev.revealedName) next.loot = mergeLoot(next.loot, { money: 15 });
    } else {
      next.loot = mergeLoot(next.loot, { items: tr.item ? [tr.item] : [], pot: tr.potBonus || 0 });
      note += `换得「${tr.item?.name || "秘药"}」${tr.potBonus ? `与${potWord()} +${tr.potBonus}` : ""}。`;
    }
    next.log = [...next.log, note];
    return { runState: next, log: note };
  }

  if (option.supplyAction === "heal") {
    const ratio = room.isCheckpoint ? 0.35 : 0.25;
    const healAmt = Math.max(10, Math.round(runState.hp[1] * ratio));
    const nextHp = [Math.min(runState.hp[1], runState.hp[0] + healAmt), runState.hp[1]];
    let next = {
      ...runState,
      hp: nextHp,
      clearedRooms: [...new Set([...(runState.clearedRooms || []), roomName])],
    };
    if (room.isCheckpoint && config.envMeter) {
      next = adjustEnvMeter(next, config, 0);
    }
    next = markEvent(next, { resolved: true, options: room.isCheckpoint ? [{ label: "记录存档", supplyAction: "save" }] : undefined });
    const meterNote = (room.isCheckpoint && config.envMeter) ? `并稳住了${config.envMeter.label}` : "";
    const healAction = config.texts?.supplyHealAction || "在此歇息裹伤";
    const log = `${healAction}，恢复气血 ${nextHp[0] - runState.hp[0]} 点${meterNote}（气血 ${nextHp[0]}/${nextHp[1]}）。`;
    next.log = [...next.log, log];
    return { runState: next, log, prefab: true };
  }

  if (option.supplyAction === "save" && room.isCheckpoint) {
    const next = {
      ...runState,
      checkpoint: takeCheckpoint(runState),
      checkpointSnapshot: JSON.parse(JSON.stringify({
        seed: runState.seed,
        map: runState.map,
        current: runState.current,
        visited: runState.visited,
        envTags: runState.envTags || {},
        envState: runState.envState || {},
        hp: runState.hp,
        loot: runState.loot,
        step: runState.step,
      })),
      log: [...runState.log, "在检查点重新记录了当前进度。"],
    };
    return { runState: next, log: next.log[next.log.length - 1], prefab: true };
  }

  if (option.advAction) {
    const advId = option.advId || ev.advId;
    const adv = getAdventurerById(advId);
    const markAdvMet = (rs, patch = {}) => ({
      ...rs,
      adventurers: (rs.adventurers || []).map((a) => (a.advId === advId ? { ...a, met: true, ...patch } : a)),
    });

    if (option.advAction === "leave") {
      let next = markAdvMet(runState);
      next = withRoom(next, { ...room, residentNpcName: undefined, roomEvent: { ...ev, resolved: true, options: undefined } });
      next.log = [...next.log, `你与「${adv?.name || "对方"}」抱拳错身而过。`];
      return { runState: next, log: next.log[next.log.length - 1] };
    }
    if (option.advAction === "bribe") {
      if (availableSilver(runState) < 20) {
        const next = { ...runState, log: [...runState.log, "兜里银两不够 20 两，对方哼了一声没搭理。"] };
        return { runState: next, log: next.log[next.log.length - 1] };
      }
      let next = paySilver(markAdvMet(runState), 20);
      const rev = revealOneExit(next);
      next = rev.runState;
      next = withRoom(next, { ...room, residentNpcName: undefined, roomEvent: { ...ev, resolved: true, options: undefined } });
      const cx = Math.floor((runState.map.gridSize || 13) / 2);
      const centerHint = (config.texts?.centerHintText || "中心重地就在坐标 ({cx},{cy}) 一带。")
        .replaceAll("{cx}", String(cx))
        .replaceAll("{cy}", String(cx));
      const log = rev.revealedName
        ? `塞给「${adv?.name}」20 两银子，对方顺手点出了出口「${rev.revealedName}」方位 ${rev.coords}。`
        : `塞给「${adv?.name}」20 两银子，对方提醒你：「${centerHint}」`;
      next.log = [...next.log, log];
      return { runState: next, log };
    }
    if (option.advAction === "recruit") {
      const token = config.recruitToken;
      const hasToken = token && (runState.playerInv || []).concat(runState.loot?.items || []).some((i) => (i?.name || i) === token);
      const ok = hasToken || rng() * 100 < calcDungeonCheckRate(Number(attrs?.魅力 ?? attrs?.口才) || 5, 5);
      let next = markAdvMet(runState, { recruited: ok });
      next = withRoom(next, { ...room, residentNpcName: undefined, roomEvent: { ...ev, resolved: true, options: undefined } });
      if (ok) {
        next.recruitedAdvIds = [...new Set([...(next.recruitedAdvIds || []), advId])];
        next.log = [...next.log, `★ 「${adv?.name}」欣然应允结伴同行，出宫后可正式入队！`];
      } else {
        next.log = [...next.log, `「${adv?.name}」婉拒了同行之邀，拱手先一步隐入廊道。`];
      }
      return { runState: next, log: next.log[next.log.length - 1] };
    }
    if (option.advAction === "battle" && adv) {
      const npc = applyFirstStrikeBonus(buildCombatNpc({ ...adv, ocAdventurer: true, npcRef: adv.id, spar: option.spar === true }, `adv_${adv.id}`), runState);
      const next = {
        ...runState,
        status: "combat",
        activeBattle: { npc, advId, reward: { money: 42, exp: 8, pot: 6 }, roomName },
        log: [...runState.log, `与「${adv.name}」言不投机，当场亮兵刃拆招！`],
      };
      return { runState: next, log: next.log[next.log.length - 1], combatNpc: npc };
    }
  }

  return null;
}

// 主聊天框打字的确定性动作闸（地宫共屏）：只有明确的拾取（且地上真有东西）、检点存档（且本房是检点）、
// 或与本房事件选项标签逐字相同的文本，才交 routeRoomAction 本地裁决；其余自由文本（如 look、闲聊）一律不碰——
// routeRoomAction 对未知标签会兜底触发未决房间事件（开打 / 开箱），打字不能误触。
export function isExplicitRoomAction(runState, text) {
  if (!runState || runState.status !== "exploring") return false;
  const room = roomOf(runState);
  const t = String(text || "").trim();
  if (!t) return false;
  if (PICK_LABEL.test(t) && (room?.groundLoot || []).length) return true;
  if (SAVE_LABEL.test(t) && room?.isCheckpoint) return true;
  return (room?.roomEvent?.options || []).some((o) => o?.label === t);
}

// 地宫内打坐：回的是本趟地宫的气血，不是外城的。时辰紧迫，一趟之内只许调息 MEDITATE_LIMIT 回，
// 每回回上限的两成；满血不耗次数。预制文案即时落主栏，不交说书人。
export const MEDITATE_LIMIT = 2;
export const MEDITATE_INPUT = /^(?:打坐|打坐运功|运功|调息|运功调息|盘膝调息|打坐调息)[。.！!]?$/;
export function meditateInRun(runState) {
  if (!runState || runState.status !== "exploring" || !Array.isArray(runState.hp)) return null;
  const [cur, max] = runState.hp;
  const used = runState.meditateUsed || 0;
  if (cur >= max) {
    return { runState, log: "你气血尚足，不必在此耽搁。", prefab: true };
  }
  if (used >= MEDITATE_LIMIT) {
    return {
      runState,
      log: `此间时辰紧迫，不容久坐。一趟之内只得调息${MEDITATE_LIMIT === 2 ? "两" : MEDITATE_LIMIT}回，余下的伤，须寻歇脚处包扎，或撤回外城再养。`,
      prefab: true,
    };
  }
  const gain = Math.max(5, Math.round(max * 0.2));
  const hp = [Math.min(max, cur + gain), max];
  const left = MEDITATE_LIMIT - used - 1;
  const log = `你寻了处背人的角落盘膝调息，气血回转 ${hp[0] - cur} 点（气血 ${hp[0]}/${max}）。${left > 0 ? `此行尚可再调息${left === 1 ? "一" : left}回。` : "此行再无闲暇调息。"}`;
  const next = { ...runState, hp, meditateUsed: used + 1, log: [...(runState.log || []), log] };
  return { runState: next, log, prefab: true };
}

export function routeRoomAction(runState, label, { attrs = {}, rng = random } = {}) {
  if (!runState || runState.status !== "exploring") {
    return { runState, log: null };
  }
  const room = roomOf(runState);
  const text = String(label || "").trim();

  // ① 地上之物：拾取入袋
  if (PICK_LABEL.test(text) && (room?.groundLoot || []).length) {
    const picked = room.groundLoot.map((g) => (typeof g === "string" ? g : g?.name)).filter(Boolean);
    const next = withRoom(runState, { ...room, groundLoot: [] });
    next.loot = mergeLoot(next.loot, { items: picked });
    const log = `拾取了${picked.join("、")}。`;
    next.log = [...next.log, log];
    return { runState: next, log };
  }

  const ev = room?.roomEvent;

  // ③ 已挂分支选项：按 label 选一项（先检查 13×13 扩展选项，再检查传统 branch options）
  if (ev?.options?.length) {
    const option = ev.options.find((o) => o.label === text);
    if (option) {
      if (option.effect) return chooseOption(runState, option, { attrs, rng });
      const gridHandled = handleGridOption(runState, room, ev, option, { attrs, rng });
      if (gridHandled) return gridHandled;
    }
  }

  // ② 存档点：手动记录（排在选项匹配之后——歇脚包扎等回复选项含「歇脚」字样，须先按选项走）
  if (SAVE_LABEL.test(text) && room?.isCheckpoint) {
    const next = { ...runState, checkpoint: takeCheckpoint(runState) };
    const log = "在此歇脚避风，进度重新记下。";
    next.log = [...next.log, log];
    return { runState: next, log, prefab: true };
  }

  // ④ 未决房间事件：触发 resolver
  if (ev && !ev.resolved) {
    const res = resolveRoomEvent(ev.kind, ev, { attrs, loot: runState.loot, rng });
    let next = applyEffects(runState, res);
    if (res.combatNpc) {
      // 13×13 大平面的遭遇战不在开打时结清：赢了由 applyMapBattleResult 结清并记账，
      // 脱出战圈则敌人仍在原地，可再迎战（#669）。旧 10 区图维持开打即结清。
      if (!runState.map?.gridSize) next = markEvent(next, { resolved: true, options: undefined });
      if (runState.map?.gridSize) {
        next.status = "combat";
        next.activeBattle = {
          npc: res.combatNpc,
          reward: ev.enemy?.reward || { money: 28, exp: 5, pot: 4 },
          roomName: runState.current,
        };
      }
      return { runState: next, log: res.log, combatNpc: res.combatNpc };
    }
    if (res.puzzleInstance || res.effects?.some((e) => e.type === "puzzle")) {
      const inst = res.puzzleInstance || res.effects.find((e) => e.type === "puzzle").instance;
      next.activePuzzle = { instance: inst, state: inst.state, room: runState.current };
      return { runState: next, log: res.log, puzzleInstance: inst, prefab: true };
    }
    if (res.nsfwBranch) {
      next = markEvent(next, { options: res.nsfwBranch.options });
      return { runState: next, log: res.log, nsfwBranch: res.nsfwBranch };
    }
    if (res.branch) {
      next = markEvent(next, { options: res.branch.options });
      return { runState: next, log: res.log, branch: res.branch };
    }
    next = recordCleared(markEvent(next, { resolved: true, options: undefined }));
    return { runState: next, log: res.log };
  }

  // ⑤ 挂着谜题时，结构化按钮也当文本喂给 parseIntent
  if (runState.activePuzzle) {
    return routeRoomText(runState, text, { attrs });
  }

  return { runState, log: null, needsAI: true, text };
}

export function routeRoomText(runState, text, { attrs = {} } = {}) {
  let ap = runState?.activePuzzle;
  if (ap?.instance && ap.room !== runState.current) {
    // 谜题是房内交互：离了房即作废，绝不跨房记账/误吃别的房的输入（Review 修）。
    runState = { ...runState };
    delete runState.activePuzzle;
    ap = null;
  }
  if (!ap?.instance) return { runState, log: null, needsAI: true, text };
  const input = ap.instance.parseIntent?.(text);
  if (!input) return { runState, log: null, needsAI: true, text };

  const r = ap.instance.applyAction(input, ap.state, attrs);
  const next = { ...runState, log: [...runState.log, r.log] };
  if (r.done) {
    // 解开瞬间不落账也不摘谜题——只出 beat；AI 失败/空正文/丢弃时谜题原样保留可重交，
    // 只有 settle 成功才摘除 activePuzzle（失败零副作用）。
    const config = DUNGEON_DISTRICTS_ALL[runState.districtKey] || {};
    const gate = BEAT_ACTIONS.puzzleSolve.gate(next, { puzzleRoom: ap.room });
    if (gate.refuse) {
      const refuseNext = { ...next, log: [...next.log, gate.refuse] };
      return { runState: refuseNext, log: gate.refuse, done: true, fail: false };
    }
    const prompt = `玩家在地宫「${runState.displayName || runState.districtKey}」里解开了机关谜题（${ap.instance.prompt || "谜题"}）。写谜题解开瞬间机括运转的场景与玩家的收获感。`;
    next.activePuzzle = { ...ap, state: r.state };
    return {
      runState: next,
      log: r.log,
      done: true,
      fail: false,
      beat: {
        kind: "puzzleSolve",
        label: "解开谜题",
        npcName: null,
        costsMoney: false,
        districtName: runState.displayName || runState.districtKey,
        prompt,
        option: { puzzleRoom: ap.room, prompt },
        identity: { seed: runState.seed, room: runState.current, step: runState.step, runId: runState.runId },
      },
    };
  }
  next.activePuzzle = { ...ap, state: r.state };
  // 机关每一推、每一试都是确定性裁定：预制一行即时落主栏，不排说书人的队（只有解开那一下走叙事）
  return { runState: next, log: r.log, done: false, fail: !!r.fail, prefab: true };
}
