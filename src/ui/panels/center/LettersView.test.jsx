import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LettersBoard, ThreadPane, whenSent } from "./LettersView.jsx";
import GiftPicker from "../../components/GiftPicker.jsx";
import { buildContacts, threadOf } from "../../../domain/rules/letters/threads.js";

const varTree = {
  角色: { 鱼丽: { 飞鸽: [
    { dir: "recv", content: "嚷嚷什么呀", turn: 30 },
    { dir: "send", content: "给你捎点茶", turn: 31, gift: "青城雀舌", giftItem: { name: "青城雀舌", quality: "绿" } },
    { dir: "reply", content: "茶收到了", turn: 33, gift: "鱼鳞坠", giftItem: { name: "鱼鳞坠", quality: "蓝", category: "accessory" }, giftClaimed: false },
  ] } },
  世界: { 来信箱: [{ npcName: "鱼丽", read: false }], 已认识人物: ["鱼丽"] },
};

describe("中栏书信", () => {
  it("没点开联系人时只列通讯录，带未读与有礼标记", () => {
    const html = renderToStaticMarkup(createElement(LettersBoard, { contacts: buildContacts(varTree), contact: null }));
    expect(html).toContain("通讯录");
    expect(html).toContain("letters-contact-name\">鱼丽");
    expect(html).toContain("有礼");
    expect(html).not.toContain("letters-composer");
  });

  it("点开联系人：你一封他一封按时间排，对方寄来的礼可领取，写信栏就在底下", () => {
    const html = renderToStaticMarkup(createElement(ThreadPane, { name: "鱼丽", thread: threadOf(varTree, "鱼丽"), pigeons: 3, pigeonHandlers: {} }));
    expect(html.indexOf("嚷嚷什么呀")).toBeLessThan(html.indexOf("给你捎点茶"));
    expect(html.indexOf("给你捎点茶")).toBeLessThan(html.indexOf("茶收到了"));
    expect(html).toContain("data-mine=\"\"");
    expect(html).toContain("领取");
    expect(html).toContain("letters-composer");
    expect(html).toContain("放飞信鸽");
    expect(html).toContain("信鸽 3 只");
  });

  it("没有信鸽时写信按钮不可用并说明去哪弄", () => {
    const html = renderToStaticMarkup(createElement(ThreadPane, { name: "鱼丽", thread: [], pigeons: 0, pigeonHandlers: {} }));
    expect(html).toContain("没有信鸽");
    expect(html).toMatch(/disabled=""[^>]*>放飞信鸽/);
  });

  it("挑礼弹层：每行带缩略图与品阶色名，不用原生输入框", () => {
    const html = renderToStaticMarkup(createElement(GiftPicker, {
      title: "送给鱼丽", inv: [{ id: "x", name: "鱼定枪", category: "weapon", quality: "白" }, "半袋青稞"], onPick: () => {}, onClose: () => {},
    }));
    expect(html).toContain("送给鱼丽");
    expect(html.match(/class="item-thumb /g)).toHaveLength(2);
    expect(html).toContain("data-quality=\"白\"");
    expect(html).toContain("半袋青稞");
  });
});

describe("寄出后清写信栏", () => {
  it("调度层返回 Promise 也认：寄出才清，没寄出不清", async () => {
    let cleared = 0;
    const clear = () => { cleared += 1; };
    expect(await whenSent(Promise.resolve({ sent: true }), clear)).toBe(true);
    expect(await whenSent({ sent: true }, clear)).toBe(true);
    expect(cleared).toBe(2);
    expect(await whenSent(Promise.resolve({ logs: [] }), clear)).toBe(false);
    expect(await whenSent(undefined, clear)).toBe(false);
    expect(cleared).toBe(2);
  });
});
