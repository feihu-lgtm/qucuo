import { describe, expect, it } from "vitest";
import { buildContacts, threadOf } from "./threads.js";

const varTree = {
  角色: {
    鱼丽: { 飞鸽: [
      { dir: "recv", content: "本鱼想你了", turn: 10 },
      { dir: "send", content: "回头去看你", turn: 12, gift: "青稞", giftItem: { name: "青稞" } },
      { dir: "reply", content: "那说定了", turn: 14, gift: "鱼鳞", giftItem: { name: "鱼鳞" }, giftClaimed: false },
    ] },
    梅朵: { 飞鸽: [{ dir: "recv", content: "听说你近来在河滩上", turn: 20 }] },
    才旦: {},
  },
  世界: {
    来信箱: [{ npcName: "梅朵", read: false }, { npcName: "鱼丽", read: true }],
    飞鸽待回: [{ npcName: "鱼丽" }],
  },
};

describe("书信通讯录与往来", () => {
  it("最新往来的联系人在最上，未读、待领的礼、在途都标出来", () => {
    const contacts = buildContacts(varTree);
    expect(contacts.map((c) => c.name)).toEqual(["梅朵", "鱼丽"]);
    expect(contacts[0]).toMatchObject({ unread: 1, preview: "听说你近来在河滩上", fromMe: false });
    expect(contacts[1]).toMatchObject({ unread: 0, pendingGifts: 1, inTransit: true, preview: "那说定了" });
  });

  it("已认识但没通过信的人排在最后；兽类等可排除", () => {
    const contacts = buildContacts(varTree, { extraNames: ["才旦", "雪豹", "鱼丽"], exclude: ["雪豹"] });
    expect(contacts.map((c) => c.name)).toEqual(["梅朵", "鱼丽", "才旦"]);
    expect(contacts[2]).toMatchObject({ lastTurn: null, preview: "" });
  });

  it("往来按时间正序，分清你寄出的与对方的；待领的礼可寻址", () => {
    const thread = threadOf(varTree, "鱼丽");
    expect(thread.map((m) => [m.fromMe, m.kind])).toEqual([[false, "recv"], [true, "send"], [false, "reply"]]);
    expect(thread[2]).toMatchObject({ index: 2, giftPending: true });
    expect(thread[1].giftPending).toBe(false);
  });
});
