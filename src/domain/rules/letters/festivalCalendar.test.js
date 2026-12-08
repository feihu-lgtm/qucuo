// MAIL-5 节令信日历、礼单、藏历与新正同日合并、每日节礼 ≤ 3 件、生辰忌日与节会行程单测
import { describe, expect, it } from "vitest";
import {
  FESTIVALS,
  MAX_FESTIVAL_GIFTS_PER_DAY,
  activeFestivalsOn,
  losarDayOfYear,
  scanFestivalReasons,
  upcomingNpcBirthdays,
} from "./festivalCalendar.js";
import { itineraryView } from "../../../store/itineraryView.js";

const T = (day, hour = 8) => day * 24 + hour;

const mkState = ({ day = 0, known = [], roles = {}, world = {}, flags = [], char = { name: "主角" }, companionState = {} } = {}) => ({
  time: T(day),
  room: { name: "鱼定村", npcs: [] },
  char,
  flags,
  companionState,
  varTree: { 世界: { 已认识人物: known, ...world }, 角色: roles },
});

describe("MAIL-5 节令日历与藏历合并", () => {
  it("完整纳入 14 项节令，含新正、藏历新年与腊八", () => {
    expect(FESTIVALS).toHaveLength(14);
    const ids = FESTIVALS.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(["new_year", "losar", "lantern", "qingming", "dragon_boat", "paoma_eve", "qixi", "zhongyuan", "mid_autumn", "double_ninth", "winter_solstice", "laba", "new_year_eve"]));
    expect(losarDayOfYear(1)).toBe(0);
    expect(activeFestivalsOn(T(0)).map((f) => f.id)).toEqual(expect.arrayContaining(["new_year", "losar"]));
  });

  it("藏历新年与新正同日（dayOfYear=0）对藏地熟人合并为一封；分日（losarOffset=30）则各寄各的", () => {
    const state = mkState({ day: 0, known: ["梅朵", "元朵朵"], roles: { 梅朵: { 好感度: 70 }, 元朵朵: { 好感度: 75 } } });
    const sameDay = scanFestivalReasons(state);
    const meiduo = sameDay.filter((c) => c.npcName === "梅朵");
    expect(meiduo).toHaveLength(1);
    expect(meiduo[0].facts.mergedLosar).toBe(true);
    expect(meiduo[0].facts.festivalIds).toEqual(["new_year", "losar"]);
    expect(meiduo[0].reasonKey).toBe("festival:new_year_losar:梅朵:y1");

    const duoduo = sameDay.find((c) => c.npcName === "元朵朵");
    expect(duoduo.giftItem.name).toBe("核桃糕");
    expect(duoduo.moneyGift).toBe(15);

    // 分日：第 30 天单过藏历新年
    const separate = scanFestivalReasons(mkState({ day: 30, known: ["梅朵"], roles: { 梅朵: { 好感度: 70 } } }), { losarOffset: 30 });
    expect(separate).toHaveLength(1);
    expect(separate[0].facts.festivalIds).toEqual(["losar"]);
  });

  it("全图每日节礼严格 ≤ 3 件（含当日已寄出扣减），同节同人每年只寄一次", () => {
    const names = ["苏唐", "元朵朵", "呼延雪", "陈狐飞", "梅朵", "福贵"];
    const roles = Object.fromEntries(names.map((n, i) => [n, { 好感度: 65 + i * 2 }]));
    const list = scanFestivalReasons(mkState({ day: 0, known: names, roles }));
    const gifted = list.filter((c) => c.giftItem);
    expect(gifted).toHaveLength(MAX_FESTIVAL_GIFTS_PER_DAY);
    expect(list).toHaveLength(6);

    // 当日已有 2 件节礼在途，再扫最多只剩 1 件
    const pending = [
      { npcName: "甲", reason: "festival", sentAt: T(0), giftItem: { name: "腊肉" } },
      { npcName: "乙", reason: "festival", sentAt: T(0), giftItem: { name: "门神剪纸" } },
    ];
    const limited = scanFestivalReasons(mkState({ day: 0, known: names, roles, world: { 来信待发: pending } }));
    expect(limited.filter((c) => c.giftItem)).toHaveLength(1);

    // 信件记忆已有当年记录 → 同节同人不重复寄
    const deduped = scanFestivalReasons(mkState({ day: 0, known: ["元朵朵"], roles: { 元朵朵: { 好感度: 75 } }, world: { 信件记忆: { "festival:new_year:元朵朵:y1": 0 } } }));
    expect(deduped).toHaveLength(0);
  });

  it("Canon 特色礼、失冠暗印、未化形冬至、腊八与节会行程", () => {
    // 上元：苏唐桂花酒酿 + 节会行程
    const lantern = scanFestivalReasons(mkState({ day: 14, known: ["苏唐"], roles: { 苏唐: { 好感度: 70 } } }));
    expect(lantern[0].giftItem.name).toBe("桂花酒酿");
    expect(lantern[0].itinerary.kind).toBe("festival");

    // 端午：龙汐月失冠线无落款只盖银鳞暗印
    const duanwu = scanFestivalReasons(mkState({ day: 124, known: ["龙汐月"], roles: { 龙汐月: { 好感度: 70 } }, flags: ["wuxian_chiwu_crowned"] }));
    expect(duanwu[0].giftItem.name).toBe("五灵避毒香囊");
    expect(duanwu[0].facts.summary).toContain("银鳞暗印");

    // 跑马会前夕（第 29 天，即 0-based day 28 -> getPaomaCycleInfo.daysLeft === 1）：梅朵风干牦牛肉 + 节会行程
    const paoma = scanFestivalReasons(mkState({ day: 28, known: ["梅朵"], roles: { 梅朵: { 好感度: 70 } } }));
    expect(paoma[0].giftItem.name).toBe("风干牦牛肉");
    expect(paoma[0].itinerary.district).toBe("后山平台");

    // 冬至：白栖雪未化形只塞雪豹绒毛与野果
    const solstice = scanFestivalReasons(mkState({
      day: 315, known: ["白栖雪"], roles: { 白栖雪: { 好感度: 75 } },
      companionState: { snowLeopard: { unlocked: true, humanForm: false } },
    }));
    expect(solstice[0].giftItem.name).toBe("雪豹绒毛与野果");

    // 腊八：福贵百味腊八粥
    const laba = scanFestivalReasons(mkState({ day: 337, known: ["福贵"], roles: { 福贵: { 好感度: 70 } } }));
    expect(laba[0].giftItem.name).toBe("百味腊八粥");
  });

  it("玩家生辰（越熟越早）、NPC 生辰提前 3 日进 itineraryView、忌日无礼附吊唁行程", () => {
    // 玩家生辰 dayOfYear = 50：day 48（提前 2 日）只有好感 ≥ 80 的寄，好感 65 不寄
    const early = scanFestivalReasons(mkState({
      day: 48, known: ["苏唐", "老孙"], roles: { 苏唐: { 好感度: 85 }, 老孙: { 好感度: 65 } },
      char: { name: "主角", birthdayDayOfYear: 50 },
    }));
    expect(early.map((c) => c.npcName)).toEqual(["苏唐"]);

    // NPC 生辰：苏唐生辰在 dayOfYear 38，day 36（提前 2 日）进 itineraryView
    const bState = mkState({ day: 36, known: ["苏唐"], roles: { 苏唐: { 好感度: 50 } } });
    expect(upcomingNpcBirthdays(bState)).toHaveLength(1);
    const view = itineraryView(bState);
    expect(view.all.some((it) => it.origin === "npc_birthday" && it.npcName === "苏唐")).toBe(true);

    // 忌日：第 1 年第 20 天亡故，第 2 年第 20 天（day = 380）由亲友寄忌日祭扫信（无礼 + funeral 行程）
    const memorial = scanFestivalReasons(mkState({
      day: 380, known: ["苏唐", "老孙"], roles: { 苏唐: { 好感度: 70 }, 老孙: { 好感度: 50 } },
      world: { 生死: { 老孙: { status: "dead", turn: T(20), place: "鱼定村" } } },
    }));
    expect(memorial).toHaveLength(1);
    expect(memorial[0].npcName).toBe("苏唐");
    expect(memorial[0].giftItem).toBeUndefined();
    expect(memorial[0].itinerary.kind).toBe("funeral");
  });

  it("死人、生气者、宿敌均不寄节令信", () => {
    const state = mkState({
      day: 0,
      known: ["甲", "乙", "丙"],
      roles: { 甲: { 好感度: 80 }, 乙: { 好感度: 80, 生气状态: true }, 丙: { 好感度: 80 } },
      world: {
        生死: { 甲: { status: "dead", turn: T(0) } },
        宿敌谱: { 雪山派: { entries: { e1: { name: "丙", status: "active" } } } },
      },
    });
    expect(scanFestivalReasons(state)).toHaveLength(0);
  });
});
