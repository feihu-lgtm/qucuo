// COOK-9b 纯规则：周划钱庄、风控事件/急报节流、回信检定、同伴料仓。
import { describe, expect, it } from "vitest";
import {
  SHOP_SITE_BY_KEY, SHOP_NET_MAX, NETWORK_DAILY_CAP, INCIDENT_KINDS, INCIDENT_DAYS, LETTER_COOLDOWN_DAYS, BACKFILL_DAYS_CAP,
  remitTills, rollIncident, replyResolves, planShopAlerts, activeIncident, shopDayNet, settleNetwork, weekOfDay,
} from "./foodNetwork.js";

const strong = { npcId: "m", 厨艺: 100, 掌柜: 100, 胆气: 100 };
const weak = { npcId: "m", 厨艺: 60, 掌柜: 0, 胆气: 0 };
const shopOf = (key, extra = {}) => ({
  siteKey: key, managerId: "m", pots: [{ name: "a" }, { name: "b" }], dishes: [],
  lastSettledDay: 0, till: 0, arrears: 0, arrearsDays: 0, ...extra,
});
const net = (shops, extra = {}) => ({ apprentices: { m: weak }, shops, pantry: 0, lastRemitWeek: null, ...extra });
const firstIncidentDay = (key, mgr) => {
  for (let d = 0; d < 7 * 200; d += 7) if (rollIncident(SHOP_SITE_BY_KEY[key], mgr, d)) return d;
  return null;
};

describe("COOK-9b 每 7 日划入钱庄", () => {
  it("首次见账只立周序不划；同周重跑零变化", () => {
    const n = net({ yuding: shopOf("yuding", { till: 50 }) });
    const a = remitTills(n, 14);
    expect(a).toMatchObject({ amount: 0, changed: true });
    expect(a.net.lastRemitWeek).toBe(2);
    expect(a.net.shops.yuding.till).toBe(50);
    expect(remitTills(a.net, 20)).toMatchObject({ amount: 0, changed: false });
  });
  it("跨周：多店账房全数划出、账房清零；同周再跑不重复划", () => {
    const n = net({ yuding: shopOf("yuding", { till: 50 }), jinguan: shopOf("jinguan", { till: 120 }) }, { lastRemitWeek: 1 });
    const a = remitTills(n, 14);
    expect(a.amount).toBe(170);
    expect(a.net.shops.yuding.till).toBe(0);
    expect(a.net.shops.jinguan.till).toBe(0);
    expect(remitTills(a.net, 15)).toMatchObject({ amount: 0, changed: false });
  });
  it("跳多周只划一次（账房已由 30 日补算截断封顶），坏账不出负数", () => {
    const n = net({ yuding: shopOf("yuding", { till: 80 }), jinguan: shopOf("jinguan", { till: -5 }) }, { lastRemitWeek: 1 });
    const a = remitTills(n, 7 * 30);
    expect(a.amount).toBe(80);
    expect(a.net.lastRemitWeek).toBe(30);
    expect(remitTills(a.net, 7 * 30 + 6).amount).toBe(0);
  });
  it("跳日补算仍只补最近 30 日", () => {
    const n = net({ yuding: shopOf("yuding", { lastSettledDay: 0 }) });
    expect(settleNetwork(n, 400).settledDays).toBe(BACKFILL_DAYS_CAP);
  });
});

describe("COOK-9b 风控事件", () => {
  it("固定种子可复现；种类只在四类里", () => {
    const d = firstIncidentDay("yuding", weak);
    expect(d).not.toBeNull();
    const a = rollIncident(SHOP_SITE_BY_KEY.yuding, weak, d);
    expect(rollIncident(SHOP_SITE_BY_KEY.yuding, weak, d)).toEqual(a);
    expect(INCIDENT_KINDS).toContain(a.kind);
    expect(rollIncident(SHOP_SITE_BY_KEY.yuding, weak, d + 3)).toEqual({ ...a, day: d + 3 });
  });
  it("胆气掌柜满值当场自解，全零摆不平", () => {
    const d = firstIncidentDay("yuding", weak);
    expect(rollIncident(SHOP_SITE_BY_KEY.yuding, strong, d).status).toBe("self");
    expect(rollIncident(SHOP_SITE_BY_KEY.yuding, weak, d).status).toBe("open");
  });
  it("未化解风控 7 日内压低流水，过期或已化解不再生效", () => {
    const site = SHOP_SITE_BY_KEY.jinguan;
    for (const kind of INCIDENT_KINDS) {
      const inc = { kind, day: 10, status: "open" };
      const clean = shopDayNet(shopOf("jinguan"), site, weak, 12).raw;
      expect(shopDayNet(shopOf("jinguan", { incident: inc }), site, weak, 12).raw).toBeLessThan(clean);
      expect(activeIncident({ incident: inc }, 10 + INCIDENT_DAYS)).toBeNull();
      expect(activeIncident({ incident: { ...inc, status: "reply" } }, 12)).toBeNull();
    }
  });
  it("回信检定确定性：悟性/魅力 10 必过，4 必不过", () => {
    const inc = { kind: "挖角", day: 30 };
    expect(replyResolves(inc, "yuding", { 悟性: 10 })).toBe(true);
    expect(replyResolves(inc, "yuding", { 魅力: 10 })).toBe(true);
    expect(replyResolves(inc, "yuding", { 悟性: 4, 魅力: 4 })).toBe(false);
    expect(replyResolves(inc, "yuding", { 悟性: 7 })).toBe(replyResolves(inc, "yuding", { 悟性: 7 }));
  });
});

describe("COOK-9b 急报节流", () => {
  it("每店 7 日至多一封；同一欠租段只求援一次，欠租清零后可再报", () => {
    const d = firstIncidentDay("yuding", weak);
    let n = net({ yuding: shopOf("yuding", { needsHelp: true, arrearsDays: 3 }) });
    let out = planShopAlerts(n, d);
    expect(out.alerts).toHaveLength(1);
    expect(out.alerts[0].kind).not.toBe("求援");
    for (let k = 1; k < LETTER_COOLDOWN_DAYS; k++) expect(planShopAlerts(out.net, d + k).alerts).toEqual([]);
    out = planShopAlerts(out.net, d + LETTER_COOLDOWN_DAYS);
    const kinds = out.alerts.map((a) => a.kind);
    expect(kinds.length).toBe(1);
    n = out.net;
    if (kinds[0] === "求援") {
      expect(planShopAlerts(n, d + 2 * LETTER_COOLDOWN_DAYS).alerts.filter((a) => a.kind === "求援")).toEqual([]);
    }
    const cleared = { ...n, shops: { yuding: { ...n.shops.yuding, needsHelp: false, arrearsDays: 0 } } };
    const reset = planShopAlerts(cleared, d + 2 * LETTER_COOLDOWN_DAYS + 1).net.shops.yuding;
    expect(reset.helpLettered).toBe(false);
  });
  it("同日重跑不再起事件、不再出信（按周幂等）", () => {
    const d = firstIncidentDay("yuding", weak);
    const out = planShopAlerts(net({ yuding: shopOf("yuding") }), d);
    expect(out.net.shops.yuding.lastIncidentWeek).toBe(weekOfDay(d));
    expect(planShopAlerts(out.net, d)).toEqual({ net: out.net, alerts: [] });
  });
});

describe("COOK-9b 同伴料仓", () => {
  it("料仓垫食材钱：不为负、单店不超上限、全网不超 120", () => {
    const shops = Object.fromEntries(["jinguan", "tiandu", "yuding", "dajianlu"].filter((k) => SHOP_SITE_BY_KEY[k]).map((k) => [k, shopOf(k)]));
    const base = settleNetwork(net(shops), 10);
    const fed = settleNetwork(net(shops, { pantry: 500 }), 10);
    expect(fed.net.pantry).toBeGreaterThanOrEqual(0);
    expect(fed.net.pantry).toBeLessThan(500);
    const sum = (o) => Object.values(o.net.shops).reduce((a, s) => a + s.till, 0);
    expect(sum(fed)).toBeGreaterThanOrEqual(sum(base));
    for (const s of Object.values(fed.net.shops)) expect(s.till).toBeLessThanOrEqual(SHOP_NET_MAX * 9);
    expect(sum(fed)).toBeLessThanOrEqual(NETWORK_DAILY_CAP * 9);
  });
  it("料仓见底即止，余额恰为 0", () => {
    const fed = settleNetwork(net({ yuding: shopOf("yuding", { lastSettledDay: 0 }) }, { pantry: 3 }), 31);
    expect(fed.net.pantry).toBe(0);
  });
});
