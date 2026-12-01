import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

test("all current item encyclopedia effects share canonical descriptions across single-owner catalogs", () => {
  const ctx = vm.createContext({
    state: { groups: [], itemGlobal: {} },
    STORAGE: { getJSON: () => ({}), setJSON: () => {} },
    document: {
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementById: () => null,
    },
    window: { addEventListener: () => {} },
    requestAnimationFrame: () => 0,
    setTimeout: () => 0,
    saveState: () => {},
    escapeHtml: (s) => String(s ?? ""),
    ITEM_ICONS: {},
    BUILTIN_ITEM_ICONS: {},
  });
  for (const file of [
    "src/runtime/items/definitions-and-state.js",
    "src/runtime/items/encyclopedia-effects.js",
    "src/runtime/items/group-encyclopedia.js",
    "src/runtime/items/encyclopedia-rules.js",
    "src/runtime/items/encyclopedia-copy.js",
    "src/items/expansion-copy.js",
  ]) {
    vm.runInContext(readFileSync(file, "utf8"), ctx);
  }
  const {
    ITEM_DEFS,
    GROUP_ITEM_ORDER,
    GROUP_ITEM_DESCRIPTIONS,
    ITEM_ENCYCLOPEDIA_EFFECTS,
    ITEM_TACTICAL_TIPS,
    ITEM_FUNNY_COPY,
    ITEM_TIPS_OVERRIDES,
    statusMarkup,
  } = vm.runInContext(
    "({ ITEM_DEFS, GROUP_ITEM_ORDER, GROUP_ITEM_DESCRIPTIONS, ITEM_ENCYCLOPEDIA_EFFECTS, ITEM_TACTICAL_TIPS, ITEM_FUNNY_COPY, ITEM_TIPS_OVERRIDES, statusMarkup: competitionStatusGuideMarkup() })",
    ctx,
  );
  assert.equal(GROUP_ITEM_ORDER.length, 28);
  for (const key of GROUP_ITEM_ORDER) {
    assert.ok(ITEM_DEFS[key]?.desc, `missing ITEM_DEFS desc for ${key}`);
    assert.equal(GROUP_ITEM_DESCRIPTIONS[key], ITEM_DEFS[key].desc, key);
    assert.equal(ITEM_ENCYCLOPEDIA_EFFECTS[key], ITEM_DEFS[key].desc, key);
    assert.ok(
      !/前三名与最后两名|前三与末二|前三名\s*∪\s*后两名|前三∪后二/.test(
        ITEM_DEFS[key].desc,
      ),
      `obsolete top3+bottom2 pool copy in ${key}`,
    );
  }
  for (const key of ["star", "mega"]) {
    assert.ok(!/例[:：]|例如|比如/.test(ITEM_DEFS[key].desc));
    assert.match(ITEM_DEFS[key].desc, /2 轮/);
    assert.match(ITEM_DEFS[key].desc, /闪电/);
    assert.doesNotMatch(ITEM_DEFS[key].desc, /3 轮/);
  }
  assert.match(ITEM_DEFS.star.desc, /15%/);
  assert.match(ITEM_DEFS.star.desc, /封顶 \+12/);
  assert.match(ITEM_DEFS.mega.desc, /固定 \+4/);
  assert.match(ITEM_DEFS.triple_mushroom.desc, /\+1\/6/);
  assert.match(ITEM_DEFS.triple_mushroom.desc, /保底 \+2/);
  assert.match(ITEM_DEFS.mushroom.desc, /保底 \+2/);
  assert.match(ITEM_DEFS.boomerang_flower.desc, /1\/8/);
  assert.match(ITEM_DEFS.boomerang_flower.desc, /33%/);
  assert.match(ITEM_DEFS.boomerang_flower.desc, /不再摧毁/);
  assert.match(ITEM_DEFS.coin_shell.desc, /\+1\/3/);
  assert.match(ITEM_DEFS.coin_shell.desc, /保底 \+4/);
  assert.match(ITEM_DEFS.coin_shell.desc, /\+2/);
  assert.match(ITEM_DEFS.coin.desc, /8%/);
  assert.match(ITEM_DEFS.coin.desc, /保底 \+2/);
  assert.match(ITEM_DEFS.feather.desc, /闪电/);
  assert.match(ITEM_DEFS.feather.desc, /\+2/);
  assert.match(ITEM_DEFS.bullet.desc, /max\(1, floor\(总组数 \/ 4\)\)/);
  assert.match(ITEM_DEFS.bullet.desc, /羽毛/);
  assert.match(ITEM_DEFS.power.desc, /3 轮/);
  assert.doesNotMatch(ITEM_DEFS.power.desc, /5 次|5 轮/);
  for (const key of ["spiny", "hammer", "banana", "triple_banana"]) {
    assert.match(
      ITEM_DEFS[key].desc,
      /弃置/,
      `${key} must document soft-lock discard`,
    );
  }

  // Tactical tips, overrides, funny copy, and status guide stay aligned
  for (const map of [
    ITEM_TACTICAL_TIPS,
    ITEM_TIPS_OVERRIDES,
    ITEM_FUNNY_COPY,
  ]) {
    for (const [k, text] of Object.entries(map)) {
      assert.ok(
        !/前三名与末两名|前三与末二|前三名\s*∪\s*后两名|前三∪后二/.test(text),
        `obsolete pool copy in ${k}`,
      );
    }
  }
  assert.match(statusMarkup, /0 分保底/);
  assert.match(statusMarkup, /收益减半/);
  assert.match(statusMarkup, /至少 \+1/);
  assert.match(statusMarkup, /不吞随机事件奖励/);
  assert.match(statusMarkup, /计为本轮已用道具/);
  assert.match(statusMarkup, /33%/);
  assert.match(statusMarkup, /3 轮答题后自然解除/);
  assert.match(statusMarkup, /固定 \+4/);
  assert.doesNotMatch(statusMarkup, /持续 3 轮答题：/);

  // UI files reflect updated random pool, rounds default, auto 2~23 -> 1~12 mapping, and EV05/EV06/EV08 MKW weights
  const aboutSrc = readFileSync("src/ui/about-view.js", "utf8");
  assert.match(aboutSrc, /≥ 6 组时排除末两名/);
  assert.doesNotMatch(aboutSrc, /前三名与最后两名/);

  const drawUiSrc = readFileSync("src/ui/item-draw-settings.js", "utf8");
  assert.match(drawUiSrc, /rounds[\s\S]*默认推荐/);
  assert.match(drawUiSrc, /2～23 组线性映射至第 1～12 核心全道具列/);

  const gameplaySrc = readFileSync("src/ui/gameplay-page.js", "utf8");
  assert.match(gameplaySrc, /2～23 组线性映射至第[\s\S]*1～12/);
  assert.match(gameplaySrc, /rounds/);
  assert.match(gameplaySrc, /EV05/);
  assert.match(gameplaySrc, /EV06/);
  assert.match(gameplaySrc, /EV08/);
});
