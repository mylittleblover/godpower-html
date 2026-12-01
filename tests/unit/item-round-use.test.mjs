import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { existsSync, readFileSync } from "node:fs";
function api() {
  const c = vm.createContext({});
  if (existsSync("src/domain/items/round-use.js"))
    vm.runInContext(readFileSync("src/domain/items/round-use.js", "utf8"), c);
  const module = vm.runInContext(
    "typeof ItemRoundUse === 'undefined' ? null : ItemRoundUse",
    c,
  );
  assert.ok(module, "instance-bound round item policy must exist");
  return module;
}
test("round continuation belongs to the same physical item, including flower charges", () => {
  const f = api(),
    item = {
      key: "fire_flower",
      itemInstanceId: "item-instance-a",
      charges: 2,
    };
  const g = { itemUsedThisRound: false };
  assert.equal(f.canContinue(g, item), false);
  f.mark(g, item);
  assert.equal(f.canContinue(g, item), true);
  assert.equal(
    f.canContinue(g, { ...item, itemInstanceId: "item-instance-b" }),
    false,
  );
  assert.equal(f.canContinue(g, { ...item, charges: 0 }), false);
  assert.equal(f.canContinue({ ...g, roundItemInstanceId: "" }, item), false);
  f.reset(g);
  assert.equal(g.itemUsedThisRound, false);
  assert.equal(f.canContinue(g, item), false);
});
test("no instance identity is guessed from a same-name or old key-only lock", () => {
  const f = api();
  assert.equal(
    f.canContinue(
      { itemUsedThisRound: true, roundItemContinuationKey: "triple_green" },
      { key: "triple_green", charges: 2 },
    ),
    false,
  );
});
test("thawing freeze during an active round marks round item use and blocks immediate reuse or All In", () => {
  const group = {
    id: 1,
    name: "一组",
    allIn: false,
    itemUsedThisRound: false,
    inventory: [{ key: "coin", itemInstanceId: "inst-coin", charges: 1 }],
    competitionEffects: {},
  };
  const state = { roundActive: true, evaluated: false, groups: [group] };
  const c = vm.createContext({
    state,
    showToast: () => {},
    refreshAllInMusicAfterItemUse: () => {},
  });
  vm.runInContext(readFileSync("src/domain/items/round-use.js", "utf8"), c);
  vm.runInContext(readFileSync("src/runtime/items/round-use-lock.js", "utf8"), c);
  vm.runInContext(readFileSync("src/domain/competition/effects.js", "utf8"), c);

  c.CompetitionEffects.apply(group, "freeze");
  assert.equal(c.CompetitionEffects.cancelUse(group), true);
  assert.equal(c.CompetitionEffects.has(group, "freeze"), false);
  assert.equal(group.itemUsedThisRound, true);
  assert.equal(
    vm.runInContext("ItemRoundUse", c).canContinue(group, group.inventory[0]),
    false,
  );
});
