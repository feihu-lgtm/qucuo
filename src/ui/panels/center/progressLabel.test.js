import { describe, expect, it } from "vitest";
import { progressLabel } from "./CenterFooterBar.jsx";

// 「此处可推进」按钮文字：阶段 giver 明写 null 不提委托人；没写就沿用任务的委托人；绝不印出 undefined。
describe("progressLabel", () => {
  it("阶段没写委托人：沿用任务的委托人，不印 undefined", () => {
    expect(progressLabel({ quest: { title: "姐姐查岗", giver: "苏唐" }, stage: {} })).toBe("姐姐查岗（苏唐）");
  });
  it("阶段写了委托人：用阶段的", () => {
    expect(progressLabel({ quest: { title: "溪边借灶", giver: "老孙" }, stage: { giver: "苏唐" } })).toBe("溪边借灶（苏唐）");
  });
  it("阶段明写 null：不提委托人", () => {
    expect(progressLabel({ quest: { title: "茶里的破绽", giver: "苏宛" }, stage: { giver: null } })).toBe("茶里的破绽");
  });
  it("任务和阶段都没有委托人：只有任务名", () => {
    expect(progressLabel({ quest: { title: "姐姐查岗" }, stage: {} })).toBe("姐姐查岗");
  });
});
