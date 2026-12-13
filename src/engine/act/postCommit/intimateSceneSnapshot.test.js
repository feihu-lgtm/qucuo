import { describe, expect, it } from "vitest";
import { burnIntimateTicket, stampPrivateScene } from "./intimateTicket.js";
import { INTIMATE_TICKET_NAME } from "../../../domain/rules/npc/goldenEgg.js";

const gate = { npc: "元朵朵" };
const scene = {
  stage: "foreplay",
  posture: "被揽腰按在木案边沿半坐",
  attire: "外袍滑落肩头，里衣盘扣解开两颗",
  freezeFrame: "你指尖停在她腰带结处，她仰头轻喘着抓紧你袖口",
};

describe("私密现场快照落账（#1116 §八.1/§八.2）", () => {
  it("确认亲密回合并入 stage/posture/attire/freezeFrame", () => {
    const out = stampPrivateScene({
      intimateGateInfo: gate, confirmed: true, intimateScene: scene,
      roomName: "鱼定村", time: 42, prevWorld: {},
    });
    const next = out.changes.varTree({ 世界: {} });
    expect(next.世界.私密现场).toMatchObject({ npc: "元朵朵", place: "鱼定村", turn: 42, ...scene });
  });

  it("本拍快照缺失/非法时，上拍四个字段原样保留", () => {
    const prevScene = { npc: "元朵朵", place: "鱼定村", turn: 41, ...scene };
    const out = stampPrivateScene({
      intimateGateInfo: gate, confirmed: true, intimateScene: null,
      roomName: "鱼定村", time: 42, prevWorld: { 私密现场: prevScene },
    });
    const next = out.changes.varTree({ 世界: { 私密现场: prevScene } });
    expect(next.世界.私密现场).toMatchObject({ ...scene, turn: 42 });
  });

  it("换对象或换地点时，缺失回填不继承上一任快照", () => {
    const prevScene = { npc: "元朵朵", place: "鱼定村", turn: 41, ...scene };
    const out = stampPrivateScene({
      intimateGateInfo: { npc: "苏唐" }, confirmed: true, intimateScene: null,
      roomName: "鱼定村", time: 42, prevWorld: { 私密现场: prevScene },
    });
    const marker = out.changes.varTree({ 世界: { 私密现场: prevScene } }).世界.私密现场;
    expect(marker).toMatchObject({ npc: "苏唐", place: "鱼定村", turn: 42 });
    expect(marker.stage).toBeUndefined();
    expect(marker.posture).toBeUndefined();
  });

  it("双调用门禁对象不一致不写快照；普通回合清空既有标记", () => {
    const wrong = stampPrivateScene({
      intimateGateInfo: gate, judgePipelineActive: true, judgeIntimateNpc: "别人", intimateScene: scene,
      roomName: "鱼定村", time: 42, prevWorld: {},
    });
    expect(wrong).toBeNull();
    const clear = stampPrivateScene({
      judgePipelineActive: true, judgeIntimateNpc: null,
      roomName: "鱼定村", time: 43, prevWorld: { 私密现场: { npc: "元朵朵", place: "鱼定村", turn: 42, ...scene } },
    });
    expect(clear.changes.varTree({ 世界: {} }).世界.私密现场).toBeNull();
  });
});

describe("凭卡烙印分层（#1116 §八.4）", () => {
  const inv = [{ name: INTIMATE_TICKET_NAME }];
  const room = { npcs: [{ name: "元朵朵" }] };

  it("凭卡 kiss 只焚卡，不盖已亲密、不点房间♥", () => {
    const out = burnIntimateTicket({ intimateTicket: "元朵朵", level: "kiss" });
    expect(out.changes.inv(inv)).toEqual([]);
    expect(out.changes.varTree).toBeUndefined();
    expect(out.changes.room).toBeUndefined();
    void room;
  });

  it("凭卡 penetration 焚卡并盖已亲密/房间♥", () => {
    const out = burnIntimateTicket({ intimateTicket: "元朵朵", level: "penetration" });
    expect(out.changes.inv(inv)).toEqual([]);
    expect(out.changes.varTree({ 角色: {} }).角色.元朵朵.已亲密).toBe(true);
    expect(out.changes.room(room).npcs[0].intimate).toBe(true);
  });
});
