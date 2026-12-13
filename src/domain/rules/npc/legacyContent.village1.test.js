// 路见不平首段插入后的旧档迁移：应下过的补首段旗、重定位到第一个没走过的段；没开始的不动。
import { describe, expect, it } from "vitest";
import { migrateLegacySnapshot } from "./legacyContent.js";

const snap = (flags, currentStageIndex) => ({
  flags, inv: [], log: [], char: { name: "水木" },
  questProgress: { village1_lubujianbuping: { status: "active", currentStageIndex } },
});

describe("村1 路见不平旧档重排", () => {
  it("旧档停在熊山口（旧下标1、已立 quest_village1_s1）→ 新下标2，并补 quest_village1_ask", () => {
    const out = migrateLegacySnapshot(snap(["quest_village1_s1"], 1));
    expect(out.flags).toContain("quest_village1_ask");
    expect(out.questProgress.village1_lubujianbuping.currentStageIndex).toBe(2);
  });

  it("旧档停在复命（旧下标2、已立 s2_b）→ 新下标3", () => {
    const out = migrateLegacySnapshot(snap(["quest_village1_s1", "quest_village1_s2_b"], 2));
    expect(out.questProgress.village1_lubujianbuping.currentStageIndex).toBe(3);
  });

  it("旧档还没听老猎户讲（旧下标0、无旗）→ 新首段，不补旗", () => {
    const out = migrateLegacySnapshot(snap([], 0));
    expect(out.flags).not.toContain("quest_village1_ask");
    expect(out.questProgress.village1_lubujianbuping.currentStageIndex).toBe(0);
  });
});
