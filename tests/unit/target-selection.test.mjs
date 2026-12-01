import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
const file = "src/domain/items/targets.js";
const ctx = vm.createContext({});
vm.runInContext(
  (existsSync(file) ? readFileSync(file, "utf8") : "") +
    '\nglobalThis.api=typeof ItemTargets==="undefined"?null:ItemTargets;',
  ctx,
);
const api = ctx.api;
const ranked = [
  { id: 1, score: 40 },
  { id: 2, score: 30 },
  { id: 3, score: 20 },
  { id: 4, score: 10 },
  { id: 5, score: -1 },
];
const context = {
  group: ranked[2],
  ranking: ranked,
  position: 2,
  others: ranked.filter((g) => g.id !== 3 && g.score >= 0),
};
const ids = (v) => Array.from(v, (g) => g.id);
const policy = { random: () => 0, eligible: (g) => g.score >= 0 };
test("item target selection is a separately injectable domain port", () =>
  assert.equal(typeof api?.select, "function"));
for (const [name, expected] of [
  ["self", [3]],
  ["above", [2]],
  ["below", [4]],
  ["leader", [1]],
  ["adjacent", [2, 4]],
  ["aheadInclusive", [1, 2, 3]],
  ["behindInclusive", [3, 4, 5]],
  ["allAhead", [1, 2]],
  ["threeAhead", [2]],
  ["randomOther", [1]],
  ["randomUnfrozen", [1]],
  ["blast", [1, 2]],
])
  test(
    name + " selects existing group references without mutating the ranking",
    () => {
      const before = JSON.stringify(context);
      const result = api.select(name, context, policy);
      assert.deepEqual(ids(result), expected);
      assert.ok(Array.from(result).every((g) => ranked.includes(g)));
      assert.equal(JSON.stringify(context), before);
    },
  );
test("threeAhead (Bullet Bill) scales jump distance by floor(N/4), min 1, capped at leader", () => {
  for (const [n, pos, expectedIdx] of [
    [4, 3, 2],
    [7, 6, 5],
    [8, 7, 5],
    [11, 10, 8],
    [12, 11, 8],
    [14, 13, 10],
    [16, 15, 11],
    [14, 1, 0],
  ]) {
    const list = Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      score: 100 - i,
    }));
    const res = api.select(
      "threeAhead",
      { group: list[pos], ranking: list, position: pos, others: list },
      policy,
    );
    assert.deepEqual(ids(res), [expectedIdx + 1], `n=${n} pos=${pos}`);
  }
});
test("randomAhead selects from all valid ahead groups and blast includes actual adjacent neighbors even near bottom 2", () => {
  const list = Array.from({ length: 14 }, (_, i) => ({
    id: i + 1,
    score: 100 - i,
  }));
  // Rank #14 using hammer can hit mid-ranks and rank #13
  const aheadRes = api.select(
    "randomAhead",
    {
      group: list[13],
      ranking: list,
      position: 13,
      others: list.slice(0, 13),
    },
    { random: () => 0.99, eligible: (g) => g.score >= 0 },
  );
  assert.deepEqual(ids(aheadRes), [13, 12, 11]);

  // Rank #1 using bomb with random -> 0.99 picks rank #12 (last non-protected)
  // and blasts its actual adjacent neighbors #11, #12, #13
  const blastRes = api.select(
    "blast",
    {
      group: list[0],
      ranking: list,
      position: 0,
      others: list.slice(1),
    },
    { random: () => 0.99, eligible: (g) => g.score >= 0 },
  );
  assert.deepEqual(ids(blastRes), [11, 12, 13]);
});
test("empty and all-frozen pools consume no random values", () => {
  let calls = 0;
  const p = {
    ...policy,
    random: () => {
      calls++;
      return 0.8;
    },
  };
  assert.deepEqual(
    ids(api.select("randomOther", { ...context, others: [] }, p)),
    [],
  );
  assert.deepEqual(
    ids(
      api.select(
        "randomUnfrozen",
        { ...context, others: [{ id: 1, itemEffect: { iceLock: 1 } }] },
        p,
      ),
    ),
    [],
  );
  assert.equal(calls, 0);
});
test("random pool uses exactly one supplied value and preserves eligibility ordering", () => {
  let calls = 0;
  const result = api.select("randomOther", context, {
    ...policy,
    random: () => {
      calls++;
      return 0.99;
    },
  });
  assert.deepEqual(ids(result), [4]);
  assert.equal(calls, 1);
});
test("a first-ranked caster is not targeted by leader attacks", () =>
  assert.deepEqual(
    ids(
      api.select(
        "leader",
        { ...context, group: ranked[0], position: 0 },
        policy,
      ),
    ),
    [],
  ));
test("unknown selector is rejected rather than silently selecting a target", () =>
  assert.throws(() => api.select("unknown", context, policy), /Unknown/));
