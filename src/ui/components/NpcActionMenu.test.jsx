// B02：切磋入口排除自己人——判据在 companion.js 的 ownTeamSparBlock，由上层
// （GlobalOverlays）算好经 sparBlockReason prop 传入（照 lethalBlockReason 惯例）。
// 菜单只管置灰与 deterministic 原因文案，不无声隐藏；自己人判据本身的用例在
// useDuel.test.js（打字路径）与 duelSpoils.test.js。
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import NpcActionMenu from "./NpcActionMenu.jsx";
import { OWN_TEAM_SPAR_REASON } from "../../domain/rules/companion/companion.js";

// 直调组件拿可点 vnode（照 useIntentRouter.test 的 react 替身）：useState 回初值；
// 同壳切换的 useLayoutEffect 只量 DOM，直调时无 DOM 可量，用空函数替身。
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useState: (v) => [v, vi.fn()],
  useLayoutEffect: () => {},
}));

// v0.24.20：组件订阅了 zustand 立绘档位钩子（useArtTier），直调用例里替身成固定值——
// 开关联动行为另有渲染级专测（liteArtRender.test.jsx），本套件只测切磋禁用的断言对象。
vi.mock("../../store/sessionUiStore.js", async (importOriginal) => ({
  ...await importOriginal(),
  useArtTier: () => "normal",
}));

const noop = () => {};
const menu = (props = {}) => renderToStaticMarkup(createElement(NpcActionMenu, {
  npc: { name: "素商", brief: "夜泊的琴师" }, inv: [],
  onClose: noop, onTalk: noop, onGift: noop, onDuel: noop, onSteal: noop, onLook: noop, onLearnSkill: noop,
  ...props,
}));

describe("B02 自己人不切磋", () => {
  it("sparBlockReason 到位时切磋卡禁用并给原因", () => {
    const html = menu({ sparBlockReason: OWN_TEAM_SPAR_REASON });
    expect(html).toContain("自己人在列");
    expect(html).not.toContain("以武会友");
  });

  it("点了也不开打：禁用项 onClick 为空操作", () => {
    let dueled = false;
    const vnode = NpcActionMenu({
      npc: { name: "素商" }, inv: [],
      onClose: noop, onTalk: noop, onGift: noop, onDuel: () => { dueled = true; },
      onSteal: noop, onLook: noop, onLearnSkill: noop,
      sparBlockReason: OWN_TEAM_SPAR_REASON,
    });
    const walk = function* (n) {
      if (n == null || typeof n !== "object") return;
      if (Array.isArray(n)) { for (const x of n) yield* walk(x); return; }
      yield n; yield* walk(n.props?.children);
    };
    // 找到显示「切磋」的可点动作卡并点击——父组件 onDuel 不得被调用。
    const textOf = (n) => {
      let out = "";
      const rec = (x) => {
        if (x == null || typeof x === "boolean") return;
        if (typeof x === "string" || typeof x === "number") { out += x; return; }
        if (Array.isArray(x)) { x.forEach(rec); return; }
        rec(x?.props?.children);
      };
      rec(n);
      return out;
    };
    const duelCard = [...walk(vnode)].find((n) =>
      typeof n.props?.onClick === "function" && textOf(n).includes("切磋"));
    expect(duelCard).toBeTruthy();
    duelCard.props.onClick();
    expect(dueled).toBe(false);
  });

  it("路人切磋照常开放", () => {
    const html = menu();
    expect(html).toContain("以武会友，点到为止");
    expect(html).not.toContain("自己人在列");
  });
});

describe("LORE-1b 借阅抄录入口", () => {
  it("有抄录要约才出现「借阅抄录」，写明卷名、润笔与时辰", () => {
    const tomeCopy = { scrollId: "shu", title: "《三江天烹录·蜀卷》", cost: 30, hours: 6 };
    const html = menu({ tomeCopy, onCopyTome: noop });
    expect(html).toContain("借阅抄录");
    expect(html).toContain("《三江天烹录·蜀卷》 · 润笔 30 两 · 闭门誊抄 6 时辰");
    expect(menu()).not.toContain("借阅抄录");
    expect(menu({ tomeCopy })).not.toContain("借阅抄录");
  });
  it("点击把这位 NPC 交给抄录处理器并关菜单", () => {
    const onCopyTome = vi.fn();
    const onClose = vi.fn();
    const npc = { name: "苏酥", id: "resident_su_su" };
    const vnode = NpcActionMenu({ npc, inv: [], onClose, onTalk: noop, onGift: noop, onDuel: noop, onSteal: noop, onLook: noop, onLearnSkill: noop,
      tomeCopy: { scrollId: "shu", title: "《三江天烹录·蜀卷》", cost: 30, hours: 6 }, onCopyTome });
    const walk = function* (n) {
      if (n == null || typeof n !== "object") return;
      if (Array.isArray(n)) { for (const x of n) yield* walk(x); return; }
      yield n; yield* walk(n.props?.children);
    };
    const textOf = (n) => { let out = ""; const rec = (x) => { if (x == null || typeof x === "boolean") return; if (typeof x === "string" || typeof x === "number") { out += x; return; } if (Array.isArray(x)) { x.forEach(rec); return; } rec(x?.props?.children); }; rec(n); return out; };
    const card = [...walk(vnode)].find((n) => typeof n.props?.onClick === "function" && textOf(n).includes("借阅抄录"));
    card.props.onClick();
    expect(onCopyTome).toHaveBeenCalledWith(npc);
    expect(onClose).toHaveBeenCalled();
  });
});

describe("随行队友交易入口", () => {
  it("随行队友（未留守）显示「交易」按钮", () => {
    const html = menu({
      npc: { name: "阿青", brief: "随行侠女", companion: true, stationed: false },
      onTrade: noop,
    });
    expect(html).toContain("交易");
  });

  it("留守异地的队友不显示「交易」按钮", () => {
    const html = menu({
      npc: { name: "阿青", brief: "留守侠女", companion: true, stationed: true },
      onTrade: noop,
    });
    expect(html).not.toContain("随身货单");
  });
});
