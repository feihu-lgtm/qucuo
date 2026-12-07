// DUNGEON-1 地宫插件边界守卫：主干不得直连地宫内部实现；地宫冻结新增主干耦合。
//   A. 主干生产代码 → 地宫：只许经门面 ui/plugins/dungeonPlugin.js。
//   B. 主干测试 → 地宫内部：冻结在 CORE_TESTS_CROSSING，只减不增（随后续迁移批单搬进插件）。
//   C. 地宫生产代码 → 主干：冻结在 PLUGIN_CORE_DEPS，只减不增；新增依赖须先改契约。
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = normalize(join(import.meta.dirname, ".."));
const DUNGEON_PLUGIN_PATHS = [
  // DUNGEON-2 起数据已迁入插件根目录 plugins/dungeon/；其余路径随后续批单迁入后从此处收口。
  "plugins/dungeon/", "domain/rules/dungeon/", "features/dungeon/", "ui/screens/dungeon/",
  "app/hooks/dungeonBeat.js", "app/hooks/weddingBeat.js", "app/hooks/feastVariantBeat.js", "app/hooks/feastBanquetBeat.js", "app/hooks/cookoffBeat.js", "app/hooks/paomaFairBeat.js", "store/dungeonWrites.js", "ui/components/DungeonMapPanel.jsx", "ui/motion/dungeonMotion.js",
];
const FACADE = "ui/plugins/dungeonPlugin.js";

const CORE_TESTS_CROSSING = [
  // DUNGEON-2：npcSignatureMoves.newfive.test.js 随数据迁入插件，strongholdWiring.test.js 改走门面名册，9 → 7。
  "app/hooks/dungeonBeat.test.js", "domain/rules/npc/ocWiring.test.js",
  "features/npc/duelSpoils.test.js", "features/npc/xuMingyue.test.js",
  "ui/components/DungeonMapPanel.test.jsx", "ui/motion/dungeonMotion.test.js", "ui/panels/left/snowlandCast.test.js",
  // FEAST-2：weddingBeat 行为验收跨插件（probe/settle 在 features/dungeon）。
  "app/hooks/weddingBeat.test.js", "app/hooks/feastVariantBeat.test.js", "app/hooks/paomaFairBeat.test.js",
  // FEAST-3：掌勺三巡行为验收跨插件（probe/settle 在 features/dungeon）。
  "app/hooks/feastBanquetBeat.test.js",
  // FEAST-6：大赛呈菜行为验收跨插件（同模）。
  "app/hooks/cookoffBeat.test.js",
  // 合龙自查接线回归：白事/礼账台入口真达行为验收跨插件（同模）。
  "app/hooks/feastWiring.test.js",
  // 捎信随礼 handler 行为回归同模（probe 在 features/dungeon/regards）。
  "app/hooks/sendRegardsHandler.test.js",
];

const PLUGIN_CORE_DEPS = [
  // COOK-2：首领唯一锅发放前查 cookwareFoundFlag，地宫读锅具谱与发现旗。
  "app/calls/screenCalls.js", "app/hooks/narrativeBeat.js", "domain/data/adventurers/adventurers.js",
  "domain/data/adventurers/adventurersIP.js", "domain/data/items/catalog.js", "domain/data/log/logTypes.js",
  "domain/data/map/qucuoMap.js", "domain/rules/checks/percentCheckRate.js", "domain/rules/companion/companion.js",
  "domain/rules/companion/ocKungfu.js", "domain/rules/economy/cooking.js", "domain/rules/economy/equipment.js", "domain/rules/follower/followers.js",
  // FEAST-2：喜事成亲复用 questCookGate.requiresCook 灶闸（派工明文）与 life 人情账（随礼/敬酒参与者线）。
  "domain/rules/quests/questCookGate.js", "domain/rules/life/favorLedger.js",
  // FEAST-2：成亲世界规则按日种子扫 RESIDENT_NPCS 真实驻场表选角（派工明文真实 NPC 溯源）。
  "domain/data/npc/residentNpcs.js",
  // FEAST-2：weddingBeat 落账经 featureCtx（与 dungeonBeat 消费 narrativeBeat 同链）。
  "app/runtime/gameRuntime.js",
  // FEAST-2 Review 0002：选角滤死亡驻场（slainNames），不读静态表冒充在场。
  "domain/rules/combat/lethal.js",
  // FEAST-2 PR-B：压轴溯源暗流/势力断线账（outlawGroups/factionWeb），武解走 gauntlet 引擎
  // 与 teamUnits 真实装配，敌人经 npcGeneration/streetCrime 真生成；拜师/出师溯源营生梯与 culinaryArts 师傅谱。
  "domain/data/livingWorld/outlawGroups.js", "domain/data/factions/factionWeb.js",
  "domain/rules/combat/gauntlet.js", "domain/rules/combat/teamUnits.js", "domain/rules/festival/paomaSchedule.js",
  // PAOMA-5b：会期世界规则子时钉签复用主干 pinMidnightDraw（六路抽取同一纯函数，不另写）。
  "domain/rules/festival/rules.js",
  // G3：年度总魁领奖挂 paomaFairBeat 新 kind（派工明文），读主干总魁账/待领与传世金鞍唯一判定（同一纯函数，不另写）。
  "domain/rules/festival/paomaAnnual.js",
  "domain/rules/life/livelihood.js", "domain/rules/life/renown.js", "domain/rules/kitchen/culinaryArts.js",
  "domain/rules/livingWorld/streetCrime.js", "utils/buffSystem.js",
  // FEAST-3：掌勺三巡同桌逐人判定（culinaryProfile 口味档案）与犯忌好感落账（npcAwareness 角色账通道）。
  "domain/rules/kitchen/culinaryProfile.js", "domain/rules/npc/npcAwareness.js",
  // FEAST-3 PR-B：断料补料扣食材袋（pouch 分区口径）、投毒识破复用 darkGiftHook 同链（cookAlchemy）、
  // 帮厨走 #857 busySnack 通道（suTangKitchen）、识破结仇立生气账（stealSystem anger 通道）。
  "domain/rules/economy/pouch.js", "domain/rules/economy/cookAlchemy.js",
  "domain/rules/companion/suTangKitchen.js", "domain/rules/combat/stealSystem.js",
  // FEAST-5b：分家争产守恒走 itemDelivery 既有随身通道（死者遗物实转主丧，不凭空造）。
  "domain/rules/npc/itemDelivery.js",
  // LORE-1c 动态化：在世可用滤上移到 npc/ 叶模块（lore 与 dungeon 共用同一口径，防 core→plugin 越界），
  // dungeon 侧原文件转为纯转口；契约性新增在此申报。
  "domain/rules/npc/ceremonyNpcAvailable.js",
  // LORE-1c 动态化：宿敌行刺候选扫描抽为 nemesis/ 叶模块（lore 截杀组队与 feastClimax 压轴同源），
  // feastClimax 保留转口；契约性新增在此申报。
  "domain/rules/nemesis/nemesisAssassins.js",
  // FEAST-6：大赛评委/对手取十八厨侠谱真实名册（chefRoster），决赛夺魁授星走既有星账通道。
  "domain/rules/kitchen/chefRoster.js",
  // 切片 3 Review：盛事界面支持种类谓词放主干叶模块，插件 ceremonyConfigOf 与主干入口共用（防主干静态引插件）；契约性新增在此申报。
  "store/ceremonyKinds.js",
  "domain/rules/memory/note.js", "domain/rules/npc/intimacy.js", "domain/rules/npc/npcGeneration.js",
  "domain/rules/npc/resolveNpcById.js", "domain/rules/state/applyWrite.js", "engine/ports/ai.js", "engine/ports/withAI.js",
  "features/run.js", "store/gameStore.js", "store/sessionUiStore.js", "ui/components/NpcAvatar.jsx", "ui/motion/flip.js",
  "ui/motion/prefs.js", "ui/primitives/index.js", "ui/screens/DuelScreen.jsx", "ui/screens/buildings/common.jsx",
  "utils/mudHelpers.js", "utils/rng.js", "utils/seededRandom.js", "utils/theme.js",
];

const isPlugin = (rel) => DUNGEON_PLUGIN_PATHS.some((p) => rel === p || rel.startsWith(p));
const isTest = (rel) => /\.test\.jsx?$/.test(rel);

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : listFiles(p);
    return /\.(js|jsx)$/.test(e.name) ? [p] : [];
  });
}

const SPEC_RE = /(?:from\s*|import\(\s*|import\s+)["'](\.{1,2}\/[^"']+)["']/g;
function buildEdges() {
  const files = listFiles(SRC);
  const known = new Set(files);
  const resolve = (from, spec) => {
    const base = normalize(join(dirname(from), spec));
    return [base, `${base}.js`, `${base}.jsx`, join(base, "index.js")].find((c) => known.has(c)) || null;
  };
  const edges = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(SPEC_RE)) {
      const target = resolve(file, m[1]);
      if (target) edges.push([relative(SRC, file), relative(SRC, target)]);
    }
  }
  return edges;
}

describe("DUNGEON-1 地宫插件边界", () => {
  const edges = buildEdges();

  // A 冻结清单（只减不增）：主干→插件破口逐项登记溯源，契约性新增须在 PR 正文申报。
  const CORE_TO_PLUGIN_FROZEN = [
    // FEAST-2：useWorldRulesRunner 注册 weddingLifeEvent（派工明文「开张经现有世界规则触发」）。
    // 门面只服务 UI 层、app 层不可反依赖 ui，插件引擎无第二条世界规则注册路径；
    // CAL-1/lifeEvents 正式立项时应收口（注册点下移或引擎出插件）。
    ["app/hooks/useWorldRulesRunner.js", "domain/rules/dungeon/weddingLifeEvent.js"],
    // FEAST-2 PR-B：变体世界规则同注册点同理（与上条同一契约破口，CAL-1 一并收口）。
    ["app/hooks/useWorldRulesRunner.js", "domain/rules/dungeon/feastVariantLifeEvent.js"],
    // FEAST-5a：白事世界规则同一注册点同一契约破口（与上两条同模，CAL-1 一并收口）。
    ["app/hooks/useWorldRulesRunner.js", "domain/rules/dungeon/funeralLifeEvent.js"],
    // FEAST-6 PR-B：lifeEventsRule 请帖分档/缺席结算世界规则同一注册点同一契约破口（与上三条同模，CAL-1 一并收口）。
    ["app/hooks/useWorldRulesRunner.js", "domain/rules/dungeon/lifeEventsRule.js"],
    // FEAST-2：玩家仪程/随礼/敬酒行动 handler 注册在主干 useBuildingHandlers（hooks 层不可下移），
    // 叙事 beat 本体在插件侧 weddingBeat——与 dungeonBeat 同 precedent。
    ["app/hooks/useBuildingHandlers.js", "app/hooks/weddingBeat.js"],
    // FEAST-2 PR-B：变体 beat 同 precedent（与 weddingBeat 同一形态）。
    ["app/hooks/useBuildingHandlers.js", "app/hooks/feastVariantBeat.js"],
    // PAOMA-5a：跑马会期复用 ceremony 外壳——世界规则（开张/推钟）与玩家行动 handler 同上两条 precedent。
    ["app/hooks/useWorldRulesRunner.js", "features/dungeon/paomaFair.js"],
    ["app/hooks/useBuildingHandlers.js", "app/hooks/paomaFairBeat.js"],
    ["app/hooks/useBuildingHandlers.js", "app/hooks/feastBanquetBeat.js"],
    // FEAST-6：大赛世界规则与呈菜 handler 同一注册点同一 precedent（CAL-1 一并收口）。
    ["app/hooks/useWorldRulesRunner.js", "domain/rules/dungeon/cookoffEvents.js"],
    ["app/hooks/useBuildingHandlers.js", "app/hooks/cookoffBeat.js"],
    // 合龙自查接线（调度裁决）：捎信随礼 handler 直调 features/dungeon/regards——确定性无 AI 不走 beat，
    // hooks 层不可下移，与上同模契约破口（CAL-1 一并收口）。
    ["app/hooks/useBuildingHandlers.js", "features/dungeon/regards.js"],
    // COOK-7B（调度批准）：请厨差事口味/禁忌评分只读复用宴事掌勺 scoreBanquetRound，不另造评分；
    // DUNGEON-3/4 搬迁方更新本引用。
    ["domain/rules/kitchen/chefErrand.js", "domain/rules/dungeon/feastBanquet.js"],
  ];
  it("A：主干生产代码只经门面接地宫（冻结清单只减不增）", () => {
    const crossing = edges.filter(([from, to]) => !isPlugin(from) && !isTest(from) && from !== FACADE && isPlugin(to));
    const extra = crossing.filter(([f, t]) => !CORE_TO_PLUGIN_FROZEN.some(([cf, ct]) => cf === f && ct === t));
    expect(extra).toEqual([]);
  });

  it("门面只懒加载两个声明入口：地宫屏幕与对外名册", () => {
    const facadeTargets = edges.filter(([from]) => from === FACADE).map(([, to]) => to);
    expect(facadeTargets).toEqual(["ui/screens/dungeon/DungeonScreen.jsx", "plugins/dungeon/data/roster.js"]);
  });

  it("B：越界的主干测试冻结，只减不增", () => {
    const crossing = [...new Set(edges.filter(([from, to]) => !isPlugin(from) && isTest(from) && isPlugin(to)).map(([from]) => from))];
    expect(crossing.filter((f) => !CORE_TESTS_CROSSING.includes(f))).toEqual([]);
  });

  it("C：地宫对主干的依赖冻结，只减不增", () => {
    const deps = [...new Set(edges.filter(([from, to]) => isPlugin(from) && !isTest(from) && !isPlugin(to)).map(([, to]) => to))];
    expect(deps.filter((d) => !PLUGIN_CORE_DEPS.includes(d))).toEqual([]);
  });

  it("冻结清单不留陈账：清单里的条目必须仍然存在对应的越界", () => {
    const testCross = new Set(edges.filter(([from, to]) => !isPlugin(from) && isTest(from) && isPlugin(to)).map(([from]) => from));
    const pluginDeps = new Set(edges.filter(([from, to]) => isPlugin(from) && !isTest(from) && !isPlugin(to)).map(([, to]) => to));
    expect(CORE_TESTS_CROSSING.filter((f) => !testCross.has(f))).toEqual([]);
    expect(PLUGIN_CORE_DEPS.filter((d) => !pluginDeps.has(d))).toEqual([]);
  });
});
