// MAIL-6a 八类江湖大事回响、大雪封山延信与茶楼说书人采风单测
import { describe, expect, it } from "vitest";
import { MAX_REPORTERS_PER_EVENT, SNOWSTORM_DELAY_TICKS, isSnowstormSealed, scanWorldNewsReasons } from "./worldNews.js";
import { queueInboundLetter } from "../../../features/pigeon/inbound.js";

const T = (day, hour = 10) => day * 24 + hour;
const mkState = ({ day = 10, known = [], roles = {}, world = {}, flags = [], char = { name: "主角" } } = {}) => ({
  time: T(day),
  room: { name: "鱼定村", npcs: [] },
  char,
  flags,
  varTree: { 世界: { 已认识人物: known, ...world }, 角色: roles },
});

describe("MAIL-6a 八类江湖大事与说书人采风", () => {
  it("1. 熟人身故：近 2 日生死簿新增 → 丧讯（obituary/urgent）+ 吊唁行程 + 遗物，同事至多 2 人报", () => {
    const state = mkState({
      day: 10,
      known: ["老孙", "苏唐", "元朵朵", "陈狐飞"],
      roles: { 苏唐: { 好感度: 70 }, 元朵朵: { 好感度: 60 }, 陈狐飞: { 好感度: 50 } },
      world: { 生死: { 老孙: { status: "dead", turn: T(9), place: "鱼定村", violent: true, killer: "黑风贼", relic: { name: "老孙的旧菜刀", quality: "绿" } } } },
    });
    const list = scanWorldNewsReasons(state).filter((c) => c.reason === "obituary");
    expect(list).toHaveLength(MAX_REPORTERS_PER_EVENT);
    expect(list[0].itinerary.kind).toBe("funeral");
    expect(list[0].giftItem.name).toBe("老孙的旧菜刀");
    expect(list.every((c) => c.npcName !== "老孙")).toBe(true);
  });

  it("2. 狼曲走廊定局：巴桑按四解法寄土烧信（brokered）或绝交信（tusi）", () => {
    const brokered = scanWorldNewsReasons(mkState({
      day: 10, known: ["巴桑", "陈狐飞"], roles: { 巴桑: { 好感度: 50 }, 陈狐飞: { 好感度: 50 } },
      world: { 活世界: { worldStates: { ws_langqu_brokered: true } } },
    }));
    const basang = brokered.find((c) => c.npcName === "巴桑");
    expect(basang.facts.summary).toContain("第四路");
    expect(basang.giftItem.name).toBe("康巴土烧");

    const tusi = scanWorldNewsReasons(mkState({
      day: 10, known: ["巴桑"], roles: { 巴桑: { 好感度: 50 } },
      flags: ["langqu_resolved_tusi"],
    }));
    expect(tusi[0].facts.summary).toContain("绝交信");
    expect(tusi[0].giftItem).toBeUndefined();
  });

  it("3 & 9. 跑马夺魁：笑敖吐槽庄家赔惨 + 茶楼说书人采风寄 2 两请定调", () => {
    const list = scanWorldNewsReasons(mkState({
      day: 30, known: ["笑敖", "梅朵"], roles: { 笑敖: { 好感度: 60 }, 梅朵: { 好感度: 60 } },
      world: { 跑马赛绩: { 总魁: { s1: { isPlayer: true, winner: "主角", day: 30 } } } },
    }));
    const xiao = list.find((c) => c.npcName === "笑敖");
    expect(xiao.facts.summary).toContain("庄家赔得底朝天");
    const storyteller = list.find((c) => c.facts.eventType === "storyteller_interview");
    expect(storyteller).toBeTruthy();
    expect(storyteller.moneyGift).toBe(2);
    expect(storyteller.actions).toHaveLength(3);
  });

  it("4. 市井大案袖手旁观：受害者亲友点破在场未出手", () => {
    const list = scanWorldNewsReasons(mkState({
      day: 10, known: ["老孙"], roles: { 老孙: { 好感度: 50 } },
      world: { 市井恶行: { history: [{ id: "crime_1", day: 9, outcome: "bystander", victim: "阿婆", perp: "地痞", place: "天都镇" }] } },
    }));
    expect(list.some((c) => c.facts.eventType === "street_crime" && c.facts.summary.includes("袖手旁观"))).toBe(true);
  });

  it("5. 宿敌动向：出没落追踪行程，斩宿敌后燕绾烟分战利品", () => {
    const list = scanWorldNewsReasons(mkState({
      day: 12, known: ["燕绾烟", "陈狐飞"], roles: { 燕绾烟: { 好感度: 65 }, 陈狐飞: { 好感度: 60 } },
      world: {
        宿敌谱: {
          黑风寨: {
            entries: {
              n1: { name: "独眼虎", status: "dead", slainDay: 11 },
              n2: { name: "铁面客", status: "active", sightedDistrict: "打箭炉", sightedDay: 12 },
            },
          },
        },
      },
    }));
    const yan = list.find((c) => c.npcName === "燕绾烟" && c.facts.eventType === "nemesis_slain");
    expect(yan.giftItem.name).toBe("宿敌残囊战利品");
    const sighted = list.find((c) => c.facts.eventType === "nemesis_sighted");
    expect(sighted.reason).toBe("urgent");
    expect(sighted.itinerary.district).toBe("打箭炉");
  });

  it("6. 门派大事：五仙失冠燕绾烟密报《银冠余烬》，保冠收龙汐月解毒香丸", () => {
    const lost = scanWorldNewsReasons(mkState({ day: 10, known: ["燕绾烟"], roles: { 燕绾烟: { 好感度: 60 } }, flags: ["wuxian_chiwu_crowned"] }));
    expect(lost[0].facts.summary).toContain("银冠余烬");

    const kept = scanWorldNewsReasons(mkState({ day: 10, known: ["龙汐月"], roles: { 龙汐月: { 好感度: 60 } }, flags: ["wuxian_holy_oath"] }));
    expect(kept[0].giftItem.name).toBe("五仙秘制解毒香丸");
  });

  it("7. 分号与生意：开新分号元朵朵剪彩 + 苏唐《开张避坑小账本》；分号急报与酒窖酸败落 urgent", () => {
    const list = scanWorldNewsReasons(mkState({
      day: 10, known: ["元朵朵", "苏唐"], roles: { 元朵朵: { 好感度: 60 }, 苏唐: { 好感度: 65 } },
      world: {
        食业网: { branches: [{ key: "jg_shop", district: "锦官城", openedDay: 10, crisis: "灶头失火" }] },
        酒窖: { tanks: [{ id: "tk1", state: "spoiled" }] },
      },
    }));
    expect(list.find((c) => c.npcName === "苏唐" && c.facts.eventType === "food_network_open").giftItem.name).toBe("开张避坑小账本");
    expect(list.find((c) => c.npcName === "元朵朵" && c.facts.eventType === "food_network_open").facts.summary).toContain("剪彩");
    expect(list.some((c) => c.facts.eventType === "food_network_crisis" && c.reason === "urgent")).toBe(true);
    expect(list.some((c) => c.facts.eventType === "cellar_spoiled" && c.reason === "urgent")).toBe(true);
  });

  it("8. 天时异象大雪封山：福贵寄《百味施粥账》，且远信到达时间延迟 +1 日", () => {
    const baseState = mkState({
      day: 10, known: ["福贵"], roles: { 福贵: { 好感度: 60, 所在地: "锦官城" } },
      world: { 活世界: { situations: { 雪山派: [{ id: "sit_snowstorm_seal" }] } } },
    });
    expect(isSnowstormSealed(baseState)).toBe(true);
    const list = scanWorldNewsReasons(baseState);
    expect(list[0].facts.summary).toContain("百味施粥账");

    const queued = queueInboundLetter(baseState, () => 0);
    const letter = queued.changes.varTree(baseState.varTree).世界.来信待发[0];
    // 无封山时同距离基线
    const clearState = mkState({
      day: 10, known: ["福贵"], roles: { 福贵: { 好感度: 60, 所在地: "锦官城" } },
      flags: ["wuxian_holy_oath"],
    });
    const clearQueued = queueInboundLetter({ ...clearState, varTree: { ...clearState.varTree, 世界: { ...clearState.varTree.世界, 已认识人物: ["龙汐月"] }, 角色: { 龙汐月: { 好感度: 60, 所在地: "锦官城" } } } }, () => 0);
    const clearLetter = clearQueued.changes.varTree(clearState.varTree).世界.来信待发[0];
    expect(letter.arriveTime - letter.sentAt).toBeGreaterThanOrEqual(clearLetter.arriveTime - clearLetter.sentAt + SNOWSTORM_DELAY_TICKS - 4);
  });
});
