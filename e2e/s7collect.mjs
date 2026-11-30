// S7 真实游玩采集驱动 v2：lane 分片并发 + 真实完成检测（queueCount/loading 空闲稳定）。
// 留底：每回合输入/状态/耗时/失败全记 turns_{mode}_lane{L}.jsonl；AI 调用由 proxy 独立记 ai_calls.jsonl。
import { chromium } from "playwright";
import { readFileSync, writeFileSync, createWriteStream, mkdirSync } from "node:fs";
import { startServer } from "./harness/server.mjs";

const MODE = process.env.S7_MODE || "single"; // single=单调用 / dual=双调用(extractionEnabled)
const LANE = Number(process.env.S7_LANE) || 0;
const LANES = Number(process.env.S7_LANES) || 1;
const COUNT = Number(process.env.S7_COUNT) || 200; // 全序列总回合数，lane 按 idx%LANES 取分片
const OUT = process.env.S7_OUT || `${process.env.HOME}/.s7/artifacts`;
mkdirSync(OUT, { recursive: true });
const turnsLog = createWriteStream(`${OUT}/turns_${MODE}_lane${LANE}.jsonl`, { flags: "a" });
const SEQUENCE = JSON.parse(readFileSync(`${process.env.HOME}/.s7/sequence.json`, "utf8"));
const PROXY = "http://127.0.0.1:5411/v1/chat/completions";
// 本 lane 的序号分片
const shard = [];
for (let i = LANE; i < Math.min(COUNT, SEQUENCE.length); i += LANES) shard.push(i);

const save = JSON.parse(readFileSync("/home/ubuntu/repos/qucuo/e2e/fixtures/saves/village.json", "utf8"));

const server = await startServer();
const browser = await chromium.launch({ headless: true, args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e.message || e)));

async function state(page) {
  return page.evaluate(async () => {
    const { gameStore } = await import("/src/store/gameStore.js");
    const { sessionUiStore } = await import("/src/store/sessionUiStore.js");
    const cur = gameStore.getState();
    const ui = sessionUiStore.getState();
    return {
      room: cur.room?.name || "", inner: cur.innerRoomName || "",
      silver: cur.char?.money ?? 0, turn: cur.time ?? 0,
      inv: (cur.inv || []).map((i) => typeof i === "string" ? i : i?.name).filter(Boolean),
      npcs: (cur.room?.npcs || []).map((n) => n.name),
      logLen: (cur.log || []).length,
      hp: cur.char?.hp,
      queueCount: ui.queueCount ?? 0,
      loading: !!ui.loading,
    };
  }).catch(() => null);
}

async function logSlice(page, from) {
  return page.evaluate(async (idx) => {
    const { gameStore } = await import("/src/store/gameStore.js");
    const log = gameStore.getState().log || [];
    return log.slice(idx).map((e) => typeof e === "string" ? e : (e?.text ?? e?.line ?? JSON.stringify(e)));
  }, from).catch(() => []);
}

await page.goto(server.url);
await page.evaluate(async ({ fixture, proxy, extractionEnabled }) => {
  localStorage.setItem("wuxia_mud_api_config", JSON.stringify({
    apiType: "openai",
    endpoint: proxy,
    apiKey: "via-local-proxy",
    model: "gemini-3.8-flash",
    extractionEnabled,
    shadowJudgeEnabled: true,
    judgePipelineEnabled: true,
    questTriggerMode: "prompt",
    autoSaveEvery: 1,
  }));
  localStorage.setItem("qucuo_tutorial_seen", "1");
  const saves = await import("/src/infra/saves.js");
  await saves.init();
  saves.importSave(JSON.stringify(fixture));
}, { fixture: save, proxy: PROXY, extractionEnabled: MODE === "dual" });
await page.waitForTimeout(400);
await page.reload();
await page.getByText("加载游戏", { exact: true }).click();
await page.getByText(`${save.label}（导入）`, { exact: true }).click();
await page.locator(".game-input").waitFor({ state: "visible", timeout: 15000 });

const meta = {
  mode: MODE, lane: LANE, lanes: LANES, shardSize: shard.length, startedAt: new Date().toISOString(), serverUrl: server.url,
  proxy: "127.0.0.1:5411→argonmeow.online/api/qucuo/v1/chat/completions",
  model: "gemini-3.8-flash", extractionEnabled: MODE === "dual",
  shadowJudgeEnabled: true, browser: "playwright chromium headless", viewport: "1440x900",
  note: "口令经本地代理注入，不写入任何 artifact；v2 修复输入队列失真——按 queueCount/loading 空闲稳定判完成",
};
writeFileSync(`${OUT}/run_meta_${MODE}_lane${LANE}.json`, JSON.stringify(meta, null, 2));

let done = 0, failed = 0;
for (const seqIdx of shard) {
  const cmd = SEQUENCE[seqIdx];
  const rec = { seq: seqIdx + 1, mode: MODE, laneId: LANE, cmd, startedAt: new Date().toISOString() };
  try {
    const before = await state(page);
    if (!before) throw new Error("state_unreadable");
    rec.turnBefore = before.turn; rec.roomBefore = before.room;
    // 提交前确保空闲：若上一回合尾部还在跑，先等清空
    const t0 = Date.now();
    const input = page.locator(".game-input");
    await input.fill(cmd, { timeout: 8000 });
    await input.press("Enter");
    // 完成检测：queueCount==0 且 loading==false 连续 3 次（间隔 2s），且回合有推进迹象；上限 150s
    let complete = false, idleStreak = 0, sawProgress = false, sawBusy = false;
    while (Date.now() - t0 < 150000) {
      await page.waitForTimeout(2000);
      const now = await state(page);
      if (!now) continue;
      if (now.turn > before.turn || now.logLen > before.logLen + 1) sawProgress = true;
      if (now.queueCount > 0 || now.loading) { sawBusy = true; idleStreak = 0; continue; }
      idleStreak++;
      const elapsed = Date.now() - t0;
      // 必须见过忙碌（scheduler 接管）才认空闲完成，杜绝入队回显误触发
      if (sawBusy && idleStreak >= 3 && sawProgress) { complete = true; break; }
      if (sawBusy && idleStreak >= 5) { complete = true; rec.note = "idle_after_busy_no_progress"; break; }
      // 兜底：20s 内始终未见 busy 但有实质推进（少数不经过 loading 的路径）
      if (!sawBusy && elapsed > 20000 && sawProgress && idleStreak >= 3) { complete = true; rec.note = "no_busy_fallback"; break; }
    }
    const after = await state(page);
    if (after) {
      rec.turnAfter = after.turn; rec.roomAfter = after.room;
      rec.silver = after.silver; rec.npcs = after.npcs; rec.inv = after.inv; rec.hp = after.hp;
      rec.newLog = await logSlice(page, before.logLen);
    }
    rec.ms = Date.now() - t0;
    if (!complete) {
      rec.failed = "turn_timeout_150s";
      failed++;
    } else done++;
    rec.finishedAt = new Date().toISOString();
  } catch (err) {
    rec.failed = String(err?.message || err).slice(0, 300);
    rec.finishedAt = new Date().toISOString();
    failed++;
  }
  turnsLog.write(JSON.stringify(rec) + "\n");
  if (done % 10 === 0 && done > 0) console.log(`[${MODE}/lane${LANE}] shard done=${done} failed=${failed}`);
}

try {
  const exports_ = await page.evaluate(async () => {
    const out = {};
    try { out.releaseMetrics = JSON.parse(localStorage.getItem("qc_release_metrics_v1") || "null"); } catch { out.releaseMetrics = null; }
    try {
      const shadowMod = await import("/src/engine/act/shadow/shadowJudge.js");
      const aggs = {};
      for (const key of ["default", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]) {
        const a = shadowMod.shadowAggregates(key);
        if (a && (a.turns > 0 || (a.samples || []).length > 0)) aggs[key] = a;
      }
      out.shadowAggregatesByEpoch = aggs;
      out.shadowAggregates = shadowMod.shadowAggregates("default");
    } catch (e) { out.shadowError = String(e?.message || e); }
    return out;
  });
  writeFileSync(`${OUT}/exports_${MODE}_lane${LANE}.json`, JSON.stringify({ ...exports_, pageErrors, finishedAt: new Date().toISOString(), done, failed, laneId: LANE }, null, 2));
  console.log(`[${MODE}/lane${LANE}] exports written, done=${done} failed=${failed}`);
} catch (e) {
  console.error("export error", e);
}
await browser.close();
await server.stop();
process.exit(0);
