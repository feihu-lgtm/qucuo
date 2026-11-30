import assert from "node:assert/strict";

export const viewport = { width: 390, height: 693 };

export default async function characterCreate({ page, game }) {
  await page.evaluate(() => {
    localStorage.setItem("wuxia_mud_api_config", JSON.stringify({
      apiType: "openai",
      endpoint: `${globalThis.location.origin}/__qa_ai/v1/chat/completions`,
      apiKey: "local-test-only",
      model: "browser-fixture",
      streamEnabled: false,
      bookkeepEnabled: false,
      softSettleEnabled: false,
      questTriggerMode: "prompt",
      autoSaveEvery: 1,
    }));
    localStorage.setItem("qucuo_tutorial_seen", "1");
  });
  await page.reload();
  await page.getByRole("button", { name: /开始游戏/ }).click();
  await page.getByText("新建角色", { exact: true }).click();
  await page.getByText("少侠名讳", { exact: true }).waitFor();
  await page.locator(".character-create-card input").first().fill("QA少侠");
  // 性别三段是单选组：方向键要能换选项，焦点跟着走（#735 审查：原先只能点）。
  const genderGroup = page.getByRole("radiogroup");
  await genderGroup.getByRole("radio", { name: "男" }).focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await genderGroup.getByRole("radio", { name: "女" }).getAttribute("aria-checked"), "true");
  assert.equal(await genderGroup.locator(":focus").innerText(), "女");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await genderGroup.getByRole("radio", { name: "男" }).getAttribute("aria-checked"), "true");
  // 白天模式下首页与创角仍是固定暗夜（#735 审查：白字卷题压在米色板上看不清）。
  assert.equal(await page.locator(".character-create-root").getAttribute("data-theme"), "night");
  await page.getByRole("button", { name: "下一步：选立绘与体貌" }).click();
  // 关掉「连带私密层」后去七维再点上一步回来，开关不能被重置成开
  // （#735 审查：重置后再换立绘会覆盖手写的私密层）。
  const intimateSwitch = page.getByRole("switch", { name: "换立绘或模板时连带私密层" });
  assert.equal(await intimateSwitch.getAttribute("aria-checked"), "true");
  await intimateSwitch.click();
  assert.equal(await intimateSwitch.getAttribute("aria-checked"), "false");
  await page.getByRole("button", { name: "下一步：分配七维" }).click();
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  assert.equal(await intimateSwitch.getAttribute("aria-checked"), "false");
  await page.getByRole("button", { name: "下一步：分配七维" }).click();
  const continueButton = page.getByRole("button", { name: "选好了" });
  await page.getByText("尚余 20 点", { exact: true }).waitFor();
  assert.equal(await continueButton.isDisabled(), true);
  if (process.env.QA_SCREENSHOT_PATH) {
    await page.screenshot({ path: process.env.QA_SCREENSHOT_PATH });
  }
  await page.getByRole("button", { name: "随机分配", exact: true }).click();
  assert.equal(await continueButton.isDisabled(), false);
  await continueButton.click();
  const firstCard = page.locator(".starter-skill-card-list > button").first();
  const skillName = await firstCard.locator("span").first().innerText();
  await firstCard.click();
  await page.getByRole("button", { name: "踏入曲措乡" }).click();
  await page.locator(".opening-sequence-root").click();
  await page.locator(".opening-sequence-root").click();
  await page.locator(".game-input").waitFor();
  const tabs = page.getByRole("navigation", { name: "界面栏目" });
  await tabs.getByRole("button", { name: /^右/ }).click();
  const right = page.getByTestId("right-panel");
  // 右栏「任务」单独成面后（#163），武学排在第三面，要翻过去。
  const current = right.locator('[aria-current="true"]');
  for (let turn = 0; turn < 8 && (await current.innerText()) !== "武学"; turn++) {
    await right.getByRole("button", { name: "下一面" }).first().click();
  }
  await right.getByText(skillName).waitFor();
  if (game.consoleErrors.some((error) => !error.startsWith("Request failed:"))) {
    throw new Error(game.consoleErrors.filter((error) => !error.startsWith("Request failed:")).join("\n"));
  }
}
