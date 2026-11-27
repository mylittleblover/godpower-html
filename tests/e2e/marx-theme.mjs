import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { launch, setup } from "../fixtures/browser.mjs";
import { battle14, measure14 } from "../fixtures/battle14.mjs";
const html = await readFile("dist/godpower.html");
const server = createServer((q, s) => {
  s.setHeader("Content-Type", "text/html;charset=utf-8");
  s.end(html);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await launch(),
  page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const root = "artifacts/marx-theme";
await mkdir(root, { recursive: true });
try {
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await setup(page, 14);
  await page.evaluate(battle14, 1);
  await page.waitForTimeout(900);
  const baseline = await page.evaluate(measure14);
  await page.screenshot({ path: `${root}/classic-battle.png` });
  assert.equal(
    await page.evaluate(() => typeof window.GodpowerTheme),
    "object",
    "central theme service must exist",
  );
  const version = JSON.parse(await readFile("package.json", "utf8")).version;
  assert.equal(
    await page.evaluate(() => window.__GOD_POWER_VERSION__),
    "V" + version,
  );
  assert.equal(
    await page.locator(".gp-brand-label small").textContent(),
    "V" + version,
  );
  const settlementGold = await page
    .locator("#btnFinalSettlement")
    .evaluate((e) => {
      const cs = getComputedStyle(e);
      return {
        bg: cs.backgroundColor,
        shadow: cs.boxShadow,
        radius: parseFloat(cs.borderRadius),
      };
    });
  assert.equal(
    settlementGold.bg,
    "rgb(247, 205, 103)",
    "archive action must retain Animal Island warm gold pill fill in classic theme",
  );
  assert.notEqual(
    settlementGold.shadow,
    "none",
    "archive action must retain tactile 3D pixel-stack shadow",
  );
  assert.ok(
    settlementGold.radius >= 20,
    `archive action must retain pill radius, got ${settlementGold.radius}`,
  );
  await page.evaluate(() => {
    switchView("settings");
    DesktopUI.selectSettings("appearance");
  });
  assert.equal(
    await page
      .locator("#cfgResizerEnabled")
      .evaluate((e) => getComputedStyle(e).appearance),
    "none",
    "spacer must use the shared switch",
  );
  await page.evaluate(() => switchView("battle"));
  assert.equal(
    await page.evaluate(() => buildClassroomBackup().appVersion),
    "V" + version,
  );
  const classicNavIcons = await page.locator(".nav-tab").evaluateAll((tabs) =>
    tabs.map((tab) => {
      const svg = tab.querySelector(".ui-icon");
      return {
        view: tab.dataset.view,
        key: svg?.dataset.themeIcon || "",
        viewBox: svg?.getAttribute("viewBox") || "",
        children: svg ? svg.children.length : 0,
        markup: svg ? svg.innerHTML.trim() : "",
      };
    }),
  );
  assert.equal(
    classicNavIcons.length,
    7,
    "all 7 navigation tabs must render naive-icons",
  );
  for (const item of classicNavIcons) {
    assert.equal(
      item.viewBox,
      "0 0 48 48",
      `classic ${item.view} icon must use 48x48 naive-icons viewBox`,
    );
    assert.ok(
      item.children >= 2,
      `classic ${item.view} icon must be a multi-element naive-icon`,
    );
  }
  assert.equal(
    new Set(classicNavIcons.map((i) => i.markup)).size,
    7,
    "all 7 classic navigation icons must remain distinguishable",
  );
  const business = await page.evaluate(() => JSON.stringify(state));
  await page.evaluate(() => GodpowerTheme.set("marx"));
  await page.waitForFunction(() => !GodpowerTheme.isSwitching());
  assert.equal(await page.evaluate(() => GodpowerTheme.get()), "marx");
  const semanticColors = await page.evaluate(async () => {
    const button = document.querySelector(".opt-btn");
    button.classList.add("correct");
    await new Promise((resolve) => setTimeout(resolve, 300));
    const correct = getComputedStyle(button).backgroundColor;
    button.classList.remove("correct");
    const positive = document.createElement("span");
    positive.className = "ui-positive";
    document.body.append(positive);
    const gain = getComputedStyle(positive).color;
    positive.remove();
    return { correct, gain };
  });
  assert.equal(
    semanticColors.correct,
    "rgb(111, 186, 44)",
    "correct answers must stay Animal Island green (#6fba2c) in Marx theme",
  );
  assert.equal(
    semanticColors.gain,
    "rgb(90, 158, 30)",
    "positive score deltas must stay Animal Island warm green (#5a9e1e)",
  );
  const marxTokens = await page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    return {
      windowSideBg: cs.getPropertyValue("--window-side-bg").trim(),
      contentBg: cs.getPropertyValue("--animal-bg-color-content").trim(),
    };
  });
  assert.equal(
    marxTokens.windowSideBg,
    "#efe2c6",
    "window palette aliases resolve in the active Marx theme scope",
  );
  assert.equal(
    marxTokens.contentBg,
    "#f6edd8",
    "Animal Island content surface token resolves in the active Marx theme scope",
  );
  assert.match(await page.title(), /马克思的力量/);
  assert.match(
    await page.locator(".gp-brand-label").textContent(),
    /马克思的力量/,
  );
  assert.equal(
    await page.evaluate(() => JSON.stringify(state)),
    business,
    "theme must not mutate classroom state",
  );
  const marx = await page.evaluate(measure14);
  assert.deepEqual(
    marx,
    baseline,
    "theme must preserve exact 14-group geometry",
  );
  assert.equal(
    await page.evaluate(() => GodpowerPicker.getSnapshot().theme),
    "marx",
  );
  const marxNavIcons = await page.locator(".nav-tab").evaluateAll((tabs) =>
    tabs.map((tab) => {
      const svg = tab.querySelector(".ui-icon");
      return {
        view: tab.dataset.view,
        key: svg?.dataset.themeIcon || "",
        viewBox: svg?.getAttribute("viewBox") || "",
        children: svg ? svg.children.length : 0,
        markup: svg ? svg.innerHTML.trim() : "",
      };
    }),
  );
  assert.equal(
    marxNavIcons.length,
    7,
    "all 7 Marx navigation tabs must render naive-icons",
  );
  for (const item of marxNavIcons) {
    assert.equal(
      item.viewBox,
      "0 0 48 48",
      `Marx ${item.view} icon must use 48x48 naive-icons viewBox`,
    );
    assert.ok(
      item.children >= 2,
      `Marx ${item.view} icon must be a multi-element naive-icon`,
    );
  }
  assert.equal(
    new Set(marxNavIcons.map((i) => i.markup)).size,
    7,
    "all 7 Marx navigation icons must remain distinguishable",
  );
  const classicByView = new Map(
    classicNavIcons.map((item) => [item.view, item.markup]),
  );
  for (const swappedView of ["welcome", "battle", "archives", "ai"]) {
    const marxItem = marxNavIcons.find((item) => item.view === swappedView);
    assert.notEqual(
      marxItem?.markup,
      classicByView.get(swappedView),
      `Marx theme must swap the themed ${swappedView} navigation icon`,
    );
  }
  for (const view of ["welcome", "battle", "history", "archives", "settings"]) {
    await page.evaluate((view) => {
      switchView(view);
      if (view === "settings") DesktopUI.selectSettings("appearance");
    }, view);
    await page.waitForTimeout(850);
    await page.screenshot({ path: `${root}/marx-${view}.png` });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      `${view}: no horizontal overflow`,
    );
  }
  await page.locator("#gpTheme-classic").click();
  await page.waitForFunction(() => !GodpowerTheme.isSwitching());
  assert.match(await page.title(), /上帝的力量/);
  await page.locator("#gpTheme-marx").click();
  await page.waitForFunction(() => GodpowerTheme.isSwitching());
  await page.screenshot({ path: `${root}/theme-transition.png` });
  await page.locator("#gpThemeSkip").click();
  assert.equal(await page.locator("#gpThemeTransition").count(), 0);
  await page.reload();
  await page.waitForFunction(() => window.GodpowerTheme?.get() === "marx");
  assert.equal(
    await page.locator("#gpThemeTransition").count(),
    0,
    "restoration must not replay transition",
  );
  await setup(page, 14);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => GodpowerTheme.set("classic"));
  assert.equal(await page.locator("#gpThemeTransition").count(), 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => {
    GodpowerTheme.set("marx");
    GodpowerTheme.set("classic");
    GodpowerTheme.set("marx");
  });
  await page.waitForFunction(() => !GodpowerTheme.isSwitching());
  assert.equal(await page.evaluate(() => GodpowerTheme.get()), "marx");
  await page.evaluate(() => {
    GodpowerTheme.set("classic");
    switchView("welcome");
  });
  await page.waitForFunction(() => !GodpowerTheme.isSwitching());
  assert.equal(await page.locator("#gpThemeTransition").count(), 0);
  await page.evaluate(() => GodpowerTheme.set("marx", { animate: false }));
  await page.evaluate(() => {
    openItemEncyclopedia();
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${root}/marx-encyclopedia.png` });
  await page.evaluate(() => {
    closeAbout();
    openPickerModal({ internal: true });
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${root}/marx-picker.png` });
  await page.evaluate(() => closePickerModal());
  // Storage denial affects appearance preference only, never classroom data.
  const failure = await page.evaluate(async () => {
    const original = Storage.prototype.setItem;
    const before = JSON.stringify(state);
    Storage.prototype.setItem = function (key, value) {
      if (key === "godpower_appearance_v1")
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      return original.call(this, key, value);
    };
    try {
      return {
        result: await GodpowerTheme.set("classic", { animate: false }),
        unchanged: JSON.stringify(state) === before,
      };
    } finally {
      Storage.prototype.setItem = original;
    }
  });
  assert.equal(failure.result.persisted, false);
  assert.equal(failure.unchanged, true);
  assert.equal(await page.evaluate(() => GodpowerTheme.get()), "classic");
  assert.deepEqual(errors, []);
  await writeFile(
    `${root}/results.json`,
    JSON.stringify(
      { status: "PASS", viewport: "1920x1080@1", baseline, marx, errors },
      null,
      2,
    ),
  );
  console.log(
    "PASS Marx theme: branding, persistence, 5 pages, unique icons, 14-group exact geometry, skip, reduced motion, rapid interruption, no classroom mutation",
  );
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
