import assert from "node:assert/strict";

// 首页中英切换的浏览器级验收：英文浏览器首屏英文+覆盖范围提示 → 点「中」变中文 → 刷新保持中文。
// locale en-US 是本规格的题中之义（run.mjs 默认 zh-CN，这里显式覆盖）。
export const locale = "en-US";
export const viewport = { width: 1280, height: 800 };

export default async function entryLanguage({ page }) {
  await page.goto(page.url());
  // 英文浏览器首屏：菜单英文 + scope note 明示游戏正文仍为中文
  await page.getByRole("button", { name: /^Begin/ }).waitFor({ timeout: 15000 });
  const scope = page.locator('[data-testid="entry-lang-scope"]');
  assert.ok(await scope.count() > 0, "en 首屏应有覆盖范围提示");
  assert.match(await scope.first().innerText(), /in Chinese/);
  assert.equal(await page.evaluate(() => globalThis.document.documentElement.lang), "en");
  // 点「中」切回中文
  await page.locator(".start-screen-lang-switch button", { hasText: "中" }).click();
  await page.getByRole("button", { name: /开始游戏/ }).waitFor();
  assert.equal(await page.evaluate(() => globalThis.document.documentElement.lang), "zh-CN");
  // 刷新后保持中文
  await page.reload();
  await page.getByRole("button", { name: /开始游戏/ }).waitFor({ timeout: 15000 });
  assert.equal(await page.evaluate(() => localStorage.getItem("qucuo.entryLang")), "zh");
  // 再切 EN 刷新应保持英文（对称锁回归）
  await page.locator(".start-screen-lang-switch button", { hasText: "EN" }).click();
  await page.reload();
  await page.getByRole("button", { name: /^Begin/ }).waitFor({ timeout: 15000 });
}
