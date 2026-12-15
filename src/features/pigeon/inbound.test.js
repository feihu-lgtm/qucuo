import { describe, expect, it } from "vitest";
import {
  applyInboundLetter, dueInboundLetters, inboundFallbackLine, inboundLetterResult, markAllLettersRead,
  npcLetterRule, pickLetterSender, queueInboundLetter, unreadLetterCount, LETTER_TUNE,
} from "./inbound.js";
import { questInviteReasons } from "../../domain/rules/letters/questInvite.js";

const base = (over = {}) => ({
  time: 100,
  room: { name: "锦官城", npcs: [] },
  char: { name: "主角", pigeons: 2 },
  varTree: {
    世界: { 已认识人物: ["元朵朵", "余味"], 来信待发: [], 来信箱: [] },
    角色: {
      元朵朵: { 好感度: 80, 所在地: "鱼定村" },
      余味: { 好感度: 10, 所在地: "锦官城" },
    },
  },
  npcState: {},
  ...over,
});

const applyVarTree = (state, res) => res.changes.varTree(state.varTree);

describe("queueInboundLetter · 抽签入队", () => {
  it("命中概率 → 信件入队带到达时刻", () => {
    const res = queueInboundLetter(base(), () => 0.1);
    const next = applyVarTree(base(), res);
    const pending = next.世界.来信待发;
    expect(pending).toHaveLength(1);
    expect(["元朵朵", "余味"]).toContain(pending[0].npcName);
    expect(pending[0].arriveTime).toBeGreaterThan(100);
  });

  it("掷签落空 / 已有在途信 / 全局冷却 → 不入队", () => {
    expect(queueInboundLetter(base(), () => 0.9)).toBeNull();
    const pending = base(); pending.varTree.世界.来信待发 = [{ id: "x", npcName: "元朵朵", arriveTime: 200 }];
    expect(queueInboundLetter(pending, () => 0.1)).toBeNull();
    const recent = base(); recent.varTree.世界.来信箱 = [{ id: "a", npcName: "铁伯", turn: 90, read: true }];
    expect(queueInboundLetter(recent, () => 0.1)).toBeNull();
  });

  it("写信人冷却：刚来过信的人不再写", () => {
    const s = base();
    s.varTree.世界.来信箱 = [{ id: "a", npcName: "元朵朵", turn: 100 - LETTER_TUNE.senderCooldown + 1, read: true }];
    // 好感加权后只剩余味可选
    const res = queueInboundLetter(s, () => 0.1);
    const next = applyVarTree(s, res);
    expect(next.世界.来信待发[0].npcName).toBe("余味");
  });

  it("好感加权：rng 打在高好感区间挑中元朵朵", () => {
    const s = base();
    s.varTree.世界.已认识人物 = ["余味", "元朵朵"]; // 顺序无关，权重说话
    const rolls = [0.1, 0.6]; let i = 0; // 第一掷过概率，第二掷挑人
    const res = queueInboundLetter(s, () => rolls[i++ % rolls.length]); // 余味 w=1.4, 朵朵 w=4.2 → 0.6*5.6=3.36 落朵朵
    const next = applyVarTree(s, res);
    expect(next.世界.来信待发[0].npcName).toBe("元朵朵");
  });
});

describe("pickLetterSender · 随机龙套不写", () => {
  it("在场带 randomPasser 标记的被滤掉", () => {
    const s = base();
    s.varTree.世界.已认识人物 = ["元朵朵", "阿猫"];
    s.room.npcs = [{ name: "阿猫", personality: "x", randomPasser: 3 }];
    const picked = pickLetterSender(s, () => 0.99);
    expect(picked.name).toBe("元朵朵");
  });
  it("不在场只剩裸壳的也被滤掉", () => {
    const s = base();
    s.varTree.世界.已认识人物 = ["元朵朵", "路人丁"];
    const picked = pickLetterSender(s, () => 0.99);
    expect(picked.name).toBe("元朵朵");
  });
});

describe("pickLetterSender · 兽类不写", () => {
  it("beast 被滤掉", () => {
    const s = base();
    s.varTree.世界.已认识人物 = ["元朵朵", "大灰狼"];
    s.room.npcs = [{ name: "大灰狼", beast: true }];
    const picked = pickLetterSender(s, () => 0.99);
    expect(picked.name).toBe("元朵朵");
  });
});

describe("npcLetterRule · 按时辰抽签", () => {
  it("deps 按时间窗滚动", () => {
    expect(npcLetterRule.deps({ time: 0 })).toEqual([0]);
    expect(npcLetterRule.deps({ time: LETTER_TUNE.everyTurns })).toEqual([1]);
  });
  it("首轮 backfill 不发；确定性掷签——同一 seed 结果可复现", () => {
    expect(npcLetterRule.run(base(), { firstRun: true })).toBeNull();
    let hitAt = -1;
    for (let t = 0; t < 2000 && hitAt < 0; t++) {
      const s = base({ time: t });
      if (npcLetterRule.run(s, { firstRun: false })) hitAt = t;
    }
    expect(hitAt).toBeGreaterThanOrEqual(0); // 45%/窗，2000 窗内必有命中
    const res1 = npcLetterRule.run(base({ time: hitAt }), { firstRun: false });
    const res2 = npcLetterRule.run(base({ time: hitAt }), { firstRun: false });
    const n1 = res1.changes.varTree(base().varTree).世界.来信待发[0].npcName;
    const n2 = res2.changes.varTree(base().varTree).世界.来信待发[0].npcName;
    expect(n1).toBe(n2);
  });
});

describe("applyInboundLetter · 落地成信", () => {
  const letter = { id: "letter_in_元朵朵_100", npcName: "元朵朵", arriveTime: 110 };

  it("来信箱入未读条目 + 飞鸽往来 dir=recv + 鸽子+1 + 待发清除", () => {
    const s = base();
    s.varTree.世界.来信待发 = [letter];
    const res = applyInboundLetter(s, letter, "见字如面，近来可好？");
    const next = applyVarTree(s, res);
    const box = next.世界.来信箱;
    expect(box[0]).toMatchObject({ npcName: "元朵朵", content: "见字如面，近来可好？", read: false });
    expect(next.角色.元朵朵.飞鸽[0]).toMatchObject({ dir: "recv", content: "见字如面，近来可好？" });
    expect(next.世界.来信待发).toHaveLength(0);
    expect(res.changes.char({ pigeons: 2 }).pigeons).toBe(3);
    expect(res.logs.map((l) => l.text).join("")).toContain("元朵朵");
    expect(res.logs.some((l) => l.t === "narrator")).toBe(true);
    expect(res.factSummary.cue).toContain("元朵朵");
  });

  it("隐藏标记被剥掉、空文兜底", () => {
    const s = base();
    const res = applyInboundLetter(s, letter, "正文⟦好感5⟧⟦回礼:玉|misc⟧");
    const next = applyVarTree(s, res);
    expect(next.世界.来信箱[0].content).toBe("正文");
    const empty = applyInboundLetter(s, letter, "   ");
    expect(applyVarTree(s, empty).世界.来信箱[0].content).toContain("字迹潦草");
  });
});

describe("markAllLettersRead / unreadLetterCount", () => {
  it("点开即全部已读", () => {
    const s = base();
    s.varTree.世界.来信箱 = [
      { id: "a", npcName: "元朵朵", read: false, turn: 1 },
      { id: "b", npcName: "铁伯", read: true, turn: 2 },
    ];
    expect(unreadLetterCount(s)).toBe(1);
    const res = markAllLettersRead(s);
    expect(res.changes.varTree(s.varTree).世界.来信箱.every((l) => l.read)).toBe(true);
    expect(unreadLetterCount({ ...s, varTree: res.changes.varTree(s.varTree) })).toBe(0);
    expect(markAllLettersRead({ ...s, varTree: res.changes.varTree(s.varTree) })).toEqual({});
  });
});

describe("dueInboundLetters · 到点过滤", () => {
  it("只发 arriveTime 到点的", () => {
    const s = base();
    s.varTree.世界.来信待发 = [
      { id: "x", npcName: "元朵朵", arriveTime: 90 },
      { id: "y", npcName: "铁伯", arriveTime: 200 },
    ];
    expect(dueInboundLetters(s).map((l) => l.id)).toEqual(["x"]);
  });
});

describe("inboundFallbackLine · 写不成信只记事实", () => {
  it("寒暄信：只记谁来的信，写明信文没能誊出，不论好感生气都不拿成句顶替", () => {
    const s = base();
    s.varTree.角色.元朵朵.生气状态 = { reason: "被偷" };
    expect(inboundFallbackLine(s, { npcName: "元朵朵", reason: "chitchat" })).toBe("元朵朵来信。信文没能誊出。");
    expect(inboundFallbackLine(base(), { npcName: "元朵朵" })).toBe("元朵朵来信。信文没能誊出。");
  });
  it("有事由的信：事由、随信的东西、银两、约见地点逐项记成事实；事实摘要原句不搬进信里", () => {
    const line = inboundFallbackLine(base(), {
      npcName: "元朵朵", reason: "festival", facts: { summary: "拜年问你新年打算，顺手塞了核桃糕——夸她聪明次日还会多塞一块糕" },
      giftItem: { name: "核桃糕" }, moneyGift: 15, itinerary: { district: "鱼定村", inner: "溪边小屋" },
    });
    expect(line).toBe("元朵朵来信（节令问候）：随信捎来「核桃糕」，附碎银15两，约在鱼定村·溪边小屋相见。信文没能誊出。");
    expect(line).not.toContain("夸她聪明");
  });

  it("X5 #1：委托邀约信 AI 空白时落差事名、地点与定金/信物，且区分应下定金与随信碎银", () => {
    const inviteState = base({
      flags: ["f_main"],
      varTree: {
        世界: { 已认识人物: ["元朵朵", "陈狐飞"], 来信待发: [], 来信箱: [], 信件记忆: {} },
        角色: {
          元朵朵: { 好感度: 80, 所在地: "鱼定村" },
          陈狐飞: { 好感度: 80, 所在地: "锦官城" },
        },
      },
    });
    // 真实 questInviteReasons 产出的邀约应携带 meta.title
    const reasons = questInviteReasons(inviteState);
    if (reasons.length) {
      expect(reasons[0].meta.title).toBeTruthy();
    }
    const letter = {
      id: "letter_in_invite_1",
      npcName: "陈狐飞",
      arriveTime: 100,
      reason: "invite",
      meta: {
        questId: "q_test",
        title: "茶马古道寻货",
        invite: true,
        kind: "side",
        place: { district: "锦官城", inner: "悦来客栈" },
        variant: { deposit: 30 },
      },
    };
    const res = inboundLetterResult(inviteState, letter, "");
    const body = res.changes.varTree(inviteState.varTree).世界.来信箱[0].content;
    expect(body).toContain("茶马古道寻货");
    expect(body).toContain("锦官城·悦来客栈");
    expect(body).toContain("应下后先付定金30两");
    expect(body).not.toContain("附碎银");

    const compLine = inboundFallbackLine(inviteState, {
      npcName: "元朵朵",
      reason: "invite",
      meta: {
        questId: "q_comp",
        title: "假地契与少主心",
        invite: true,
        kind: "companion",
        place: { district: "鱼定村", inner: "灶房" },
        variant: { token: "元朵朵的信物" },
      },
    });
    expect(compLine).toContain("假地契与少主心");
    expect(compLine).toContain("鱼定村·灶房");
    expect(compLine).toContain("应下后附信物「元朵朵的信物」");
  });

  it("X5 #2：急报与丧讯行程不写成「约…相见」，待应约与已定行程区分", () => {
    const duelChallengeLine = inboundFallbackLine(base(), {
      npcName: "无名侠客",
      reason: "anon_challenge",
      itinerary: { kind: "urgent", district: "锦官城", inner: "城西破庙", note: "无名约斗", requireAccept: true },
    });
    expect(duelChallengeLine).toContain("应下后前往锦官城·城西破庙（无名约斗）");
    expect(duelChallengeLine).not.toContain("急报前往");

    const urgentLine = inboundFallbackLine(base(), {
      npcName: "元朵朵",
      reason: "urgent",
      itinerary: { kind: "urgent", district: "锦官城", note: "追踪宿敌黑风煞" },
    });
    expect(urgentLine).toContain("急报前往锦官城（追踪宿敌黑风煞）");
    expect(urgentLine).not.toContain("相见");

    const funeralLine = inboundFallbackLine(base(), {
      npcName: "老孙",
      reason: "obituary",
      itinerary: { kind: "funeral", district: "鱼定村", note: "张屠户吊唁" },
    });
    expect(funeralLine).toContain("前往鱼定村（张屠户吊唁）");
    expect(funeralLine).not.toContain("相见");

    const pendingDate = inboundFallbackLine(base(), {
      npcName: "元朵朵",
      reason: "night_date",
      itinerary: { kind: "date", district: "鱼定村", inner: "老柳树", note: "元朵朵亥时夜约", requireAccept: true },
    });
    expect(pendingDate).toContain("待应约");
  });

  it("X5 #3：合并试刀信 AI 空白时不列未随信送达的固定赠礼，无兵刃时也不虚报", () => {
    const s = base();
    const mergedTrial = {
      id: "letter_in_trial_1",
      npcName: "铁伯",
      arriveTime: 100,
      reason: "smithy_trial",
      giftItem: { name: "核桃糕", quality: "绿", category: "misc" },
      smithyTrial: { item: "冷铁砍刀", id: "trial_1" },
    };
    const res = inboundLetterResult(s, mergedTrial, "");
    const nextTree = res.changes.varTree(s.varTree);
    const body = nextTree.世界.来信箱[0].content;
    const delivered = nextTree.角色.铁伯.飞鸽[0].giftItem;
    expect(body).not.toContain("核桃糕");
    if (delivered) {
      expect(body).toContain(delivered.name);
    } else {
      expect(body).not.toContain("寄来试手兵刃");
    }

    const noBlade = {
      id: "letter_in_trial_2",
      npcName: "铁伯",
      arriveTime: 100,
      reason: "smithy_trial",
      giftItem: { name: "核桃糕", quality: "绿", category: "misc" },
      smithyTrial: { item: "不存在的试刀名" },
    };
    const res2 = inboundLetterResult(s, noBlade, "");
    const nextTree2 = res2.changes.varTree(s.varTree);
    const body2 = nextTree2.世界.来信箱[0].content;
    const delivered2 = nextTree2.角色.铁伯.飞鸽[0].giftItem;
    expect(body2).not.toContain("核桃糕");
    if (!delivered2) {
      expect(body2).not.toContain("寄来试手兵刃");
    }
  });
});

describe("同屋的人不飞鸽来信，同城不同屋照常写", async () => {
  const { isHereWithYou: here } = await import("./inbound.js");
  it("锦官城：你在文渊书肆，熟人在云锦成衣铺——不算在跟前；同在成衣铺才算", () => {
    const npcs = [{ name: "过路客甲", innerRoom: "云锦成衣铺" }];
    expect(here({ room: { name: "锦官城", npcs }, innerRoomName: "文渊书肆" }, "过路客甲")).toBe(false);
    expect(here({ room: { name: "锦官城", npcs }, innerRoomName: "云锦成衣铺" }, "过路客甲")).toBe(true);
  });
});

describe("同在一个据点的人不飞鸽来信", async () => {
  const { isHereWithYou } = await import("./inbound.js");
  it("此人在你所在据点的在场名单里就算在跟前", () => {
    const state = { room: { name: "鱼定村", npcs: [{ name: "荆棘" }, { name: "苏唐" }] } };
    expect(isHereWithYou(state, "荆棘")).toBe(true);
    expect(isHereWithYou(state, "云无月")).toBe(false);
    expect(isHereWithYou({}, "荆棘")).toBe(false);
  });
});
