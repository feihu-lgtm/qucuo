// @vitest-environment jsdom
// v0.24.22 选武学页：随身装备展示、门类筛选/推荐、主辅修边界、确认按钮校验；形貌步双表查找回归。
import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import StarterSkillCards, { groupStarterSkills, recommendedSkillIds } from "./StarterSkillCards.jsx";
import PortraitBodyStep from "./PortraitBodyStep.jsx";
import { STARTER_SKILLS } from "../../domain/data/kungfu/starterKungfu.js";
import { CLASSIC_STARTER_SKILLS } from "../../domain/data/kungfu/classicKungfu.js";
import { getHero54Profile } from "../../domain/rules/character/hero54Profile.js";
import { emptyBodyProfile } from "../../domain/rules/character/bodyProfile.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const draws = STARTER_SKILLS.slice(0, 3);
const fakeProfile = {
  name: "测试侠", title: "试剑", faction: "青城", weaponTag: "剑客", weaponKind: "剑",
  equipment: [{ name: "青锋剑", category: "weapon", categoryText: "兵刃", quality: "绿", desc: "随身佩剑" }],
  starterKungfuIds: ["kf_qingchengjian", "kf_classic_taiji"],
};

function Harness({ profile = null, onConfirm = () => {} }) {
  const [main, setMain] = useState(null);
  const [aux, setAux] = useState(null);
  return (
    <StarterSkillCards
      skills={draws} selectedId={main} auxId={aux} rerolls={3} profile={profile}
      onSelect={setMain} onSelectAux={setAux} onReroll={() => {}} onConfirm={() => onConfirm({ main, aux })}
    />
  );
}

describe("选武学页（v0.24.22）", () => {
  let host; let root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });
  const buttons = (text) => [...host.querySelectorAll("button")].filter((b) => b.textContent.includes(text));
  const card = (name) => [...host.querySelectorAll(".starter-skill-card")].find((b) => b.querySelector(".starter-skill-name").textContent === name);
  const confirm = () => buttons("踏入曲措乡")[0];

  it("侠客预设：随身装备带品阶与简述，默认推荐页高亮首推", () => {
    act(() => root.render(<Harness profile={fakeProfile} />));
    expect(host.querySelector(".starter-equip-list").textContent).toContain("青锋剑");
    expect(host.querySelector(".starter-equip-list .q").dataset.quality).toBe("绿");
    expect(host.textContent).toContain("随身佩剑");
    expect(card("青城剑法").textContent).toContain("首推");
    expect(card("松风剑法").textContent).toContain("契合");
    // 推荐页也摆出本局抽到的三门乡野杂学，排在推荐之后，带重抽
    expect(card("野球拳").textContent).not.toContain("首推");
    const keys = [...host.querySelectorAll(".starter-skill-group-head > span")].map((n) => n.textContent);
    expect(keys).toEqual(["推荐", "乡野杂学"]);
    expect(buttons("重抽")).toHaveLength(1);
  });

  it("推荐页可直接选乡野杂学作主修", () => {
    const got = [];
    act(() => root.render(<Harness profile={fakeProfile} onConfirm={(v) => got.push(v)} />));
    act(() => card(draws[0].name).click());
    expect(confirm().disabled).toBe(false);
    act(() => confirm().click());
    expect(got[0].main).toBe(draws[0].id);
  });

  it("寻常出身：无推荐页，全部列出乡野杂学与十五门正统武学；e2e 首卡即可选主修", () => {
    const got = [];
    act(() => root.render(<Harness onConfirm={(v) => got.push(v)} />));
    expect(host.textContent).toContain("寻常出身");
    expect(host.querySelectorAll(".starter-skill-card")).toHaveLength(3 + 15);
    expect(confirm().disabled).toBe(true);
    const first = host.querySelector(".starter-skill-card-list > button");
    act(() => first.click());
    expect(first.getAttribute("aria-pressed")).toBe("true");
    expect(confirm().disabled).toBe(false);
    act(() => confirm().click());
    expect(got[0].main).toBe(draws[0].id);
  });

  it("门类筛选只留该类", () => {
    act(() => root.render(<Harness />));
    act(() => buttons("刀法")[0].click());
    const names = [...host.querySelectorAll(".starter-skill-name")].map((n) => n.textContent);
    expect(names).toEqual(["四象刀法", "五虎断门刀", "狂风快刀"]);
  });

  it("辅修位只认内功/轻功，选错不生效；主修换成同类时辅修自动清掉", () => {
    act(() => root.render(<Harness />));
    act(() => card("四象刀法").click());
    act(() => buttons("辅修")[0].click());
    act(() => card("铁砂掌").click());
    expect(card("铁砂掌").getAttribute("aria-pressed")).toBe("false");
    expect(card("铁砂掌").getAttribute("aria-disabled")).toBe("true");
    act(() => card("太极吐纳功").click());
    expect(card("太极吐纳功").dataset.slot).toBe("aux");
    expect(confirm().disabled).toBe(false);
    act(() => buttons("主修")[0].click());
    act(() => card("太极吐纳功").click());
    expect(card("太极吐纳功").dataset.slot).toBe("main");
    expect(host.querySelector('[data-slot="aux"]')).toBeNull();
  });

  it("纯函数：推荐集合与分组", () => {
    const { first, fit } = recommendedSkillIds(fakeProfile);
    expect([...first]).toEqual(["kf_qingchengjian", "kf_classic_taiji"]);
    expect(fit.has("kf_classic_liangyi")).toBe(true);
    expect(fit.has("kf_classic_sixiang")).toBe(false);
    const groups = groupStarterSkills({ draws, classics: CLASSIC_STARTER_SKILLS, filter: "全部" });
    expect(groups.map((g) => g.key)).toEqual(["乡野杂学", "剑法", "刀法", "拳掌", "长兵重器", "暗器火器", "奇门雅器", "身法内功"]);
    const rec = groupStarterSkills({ draws, classics: CLASSIC_STARTER_SKILLS, filter: "推荐", recommended: fit });
    expect(rec.map((g) => g.key)).toEqual(["推荐", "乡野杂学"]);
    expect(rec[1].skills.map((sk) => sk.id)).toEqual(draws.map((sk) => sk.id));
  });
});

describe("形貌步选中侠客读双表（v0.24.22 回归）", () => {
  let host; let root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("选 h54_01 显示该侠客名与档案，不退回第一张旧立绘", () => {
    const profile = getHero54Profile("h54_01");
    act(() => root.render(
      <PortraitBodyStep
        base="/" selectedPortraitId="h54_01" bodyProfile={emptyBodyProfile()} includeIntimate
        onSelectPortrait={() => {}} onBodyChange={() => {}} onIncludeIntimateChange={() => {}} onBack={() => {}} onContinue={() => {}}
      />,
    ));
    expect(host.querySelector(".character-create-section-meta").textContent).toBe("立春·折柳剑");
    const card = host.querySelector(".hero54-profile");
    expect(card.dataset.adv).toBe(profile.advId);
    expect(card.textContent).toContain(profile.brief);
    expect(card.textContent).toContain(profile.faction);
    expect(card.textContent).toContain("开局武学");
  });
});
