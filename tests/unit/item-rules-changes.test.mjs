import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync, existsSync } from "node:fs";

function load() {
  const c = vm.createContext({});
  for (const path of [
    "src/items/catalog.js",
    "src/domain/items/targets.js",
    "src/domain/items/power-round.js",
  ])
    if (existsSync(path)) vm.runInContext(readFileSync(path, "utf8"), c);
  return {
    blueprints: c.ItemBlueprints,
    targets: vm.runInContext("ItemTargets", c),
    power: vm.runInContext(
      "typeof PowerRound === 'undefined'?null:PowerRound",
      c,
    ),
  };
}

function loadOperationRuntime() {
  const toasts = [];
  const state = {
    groups: [],
    itemGlobal: { mkwState: { matchStartedAt: 0, lastUsedAt: {}, lastUsedSession: {} } },
    randomEvents: null,
  };
  const c = vm.createContext({
    state,
    ITEM_DEFS: {
      spiny: { name: "刺刺龟壳", charges: 1 },
      hammer: { name: "锤子", charges: 1 },
      banana: { name: "香蕉皮", charges: 1 },
      triple_banana: { name: "三重香蕉皮", charges: 3 },
      coin: { name: "金币", charges: 1 },
      coin_shell: { name: "黄金龟壳", charges: 1 },
      mushroom: { name: "冲刺蘑菇", charges: 1 },
      triple_mushroom: { name: "三重冲刺蘑菇", charges: 3 },
      boomerang_flower: { name: "回旋镖花", charges: 3 },
      bullet: { name: "炮弹刺客", charges: 1 },
      star: { name: "无敌星", charges: 1 },
      mega: { name: "巨大蘑菇", charges: 1 },
      feather: { name: "羽毛", charges: 1 },
      green: { name: "绿龟壳", charges: 1 },
      lightning: { name: "闪电", charges: 1 },
    },
    ItemModules: {
      scoreDelta: (_k, d) => d,
      inventory: (key) => ({ key, charges: 1, itemInstanceId: `inst-${key}` }),
    },
    RankingRules: {
      ordered: (groups) =>
        groups
          .slice()
          .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || a.id - b.id),
    },
    showToast: (msg) => toasts.push(msg),
    tinyDefenseToast: (msg) => toasts.push(msg),
    playAttackTargetFx: () => {},
    scheduleScoreEffect: () => {},
    showItemUseFx: () => {},
    flashBomb: () => {},
    queueItemScoreChanges: () => {},
    snapshotScores: () => new Map(state.groups.map((g) => [String(g.id), Number(g.score) || 0])),
    itemScoreBatchDepth: 0,
    attackRenderGate: false,
    setTimeout: () => {},
  });
  for (const path of [
    "src/items/catalog.js",
    "src/domain/items/targets.js",
    "src/domain/items/defense-policy.js",
    "src/domain/competition/effects.js",
    "src/runtime/items/ranking-and-drop-legacy.js",
    "src/runtime/items/defense-chain-compat.js",
    "src/runtime/items/lightning-and-hit-legacy.js",
    "src/application/item-defense-adapter.js",
    "src/core/item-score.js",
    "src/items/operation.js",
  ])
    vm.runInContext(readFileSync(path, "utf8"), c);
  return {
    state,
    toasts,
    run: vm.runInContext("ItemOperationBlocks.run", c),
    applyLightningHit: vm.runInContext("applyLightningHit", c),
    tryDefendLightning: vm.runInContext("tryDefendLightning", c),
    damageFraction: vm.runInContext("damageFraction", c),
    effects: c.CompetitionEffects,
  };
}

test("catalog balance parameters reflect 2-round star/mega, 3-round power, 1/6 triple mushroom, 1/8 boomerang, and discardOnEmpty", () => {
  const { blueprints: b } = load();
  for (const key of ["green", "triple_green", "mushroom"])
    assert.equal(b[key].denominator, 3, key);
  assert.equal(b.triple_mushroom.denominator, 6);
  assert.equal(b.boomerang_flower.denominator, 8);
  assert.equal(b.power.rounds, 3);
  assert.equal(b.star.hits, 2);
  assert.equal(b.mega.hits, 2);
  for (const k of ["spiny", "banana", "triple_banana", "hammer"])
    assert.equal(b[k].discardOnEmpty, true, k);
  for (const k of [
    "banana",
    "bomb",
    "horn",
    "fire_flower",
    "coin_shell",
    "question",
  ])
    assert.equal(b[k].denominator, 4, k);
});

test("random target pool excludes bottom 2 when >= 6 eligible others, includes all when < 6", () => {
  const { targets: t } = load(),
    groups = Array.from({ length: 14 }, (_, i) => ({
      id: i + 1,
      score: 100 - i,
    }));
  const c = {
    group: groups[6],
    ranking: groups,
    position: 6,
    others: groups.filter((g) => g.id !== 7),
  };
  const hitIds = new Set();
  for (let i = 0; i < 100; i++) {
    const [g] = t.select("randomOther", c, {
      random: () => i / 100,
      eligible: (g) => g.score >= 0,
    });
    assert.ok(g.id >= 1 && g.id <= 12 && g.id !== 7);
    hitIds.add(g.id);
  }
  assert.ok(hitIds.has(4) && hitIds.has(10), "mid-ranks participate");
  assert.equal(hitIds.has(13), false, "bottom 2 protected");
  assert.equal(hitIds.has(14), false, "bottom 2 protected");

  // < 6 eligible others: all eligible others included (including bottom 2)
  const small = groups.slice(0, 6);
  const cSmall = {
    group: small[0],
    ranking: small,
    position: 0,
    others: small.slice(1),
  };
  const smallPool = t.randomCandidates(cSmall, (g) => g.score >= 0);
  assert.deepEqual(
    smallPool.map((g) => g.id),
    [2, 3, 4, 5, 6],
  );
});

test("power uses frozen pre-answer upper neighbor, skips when frozen/paralyzed, and never piggybacks upper All In or Star multipliers", () => {
  const { power: p } = load();
  assert.ok(p, "pure power score stage must exist");
  const before = [
      { id: 1, score: 20 },
      { id: 2, score: 15 },
      { id: 3, score: 10 },
    ],
    after = [
      { id: 1, score: 22 },
      { id: 2, score: 17 },
      { id: 3, score: 12 },
    ];
  const run = (rows) =>
    p.calculate({
      before,
      after: rows,
      answers: [
        { id: 2, answered: true, correct: true },
        { id: 3, answered: true, correct: true },
      ],
      activeIds: [2, 3],
    });
  let r = run(after);
  assert.deepEqual(JSON.parse(JSON.stringify(r)), [
    { id: 2, score: 23 },
    { id: 3, score: 18 },
  ]);
  assert.deepEqual(
    JSON.parse(JSON.stringify(run(after.toReversed()))),
    JSON.parse(JSON.stringify(r)),
  );

  // Frozen or paralyzed power group does NOT jump
  assert.equal(
    p.calculate({
      before,
      after,
      answers: [
        { id: 2, answered: true, correct: true, freeze: true },
        { id: 3, answered: true, correct: true, paralysis: true },
      ],
      activeIds: [2, 3],
    }).length,
    0,
  );

  // Upper group used All In (20 -> 40): power caps reference gain to regular +2 (22 -> 23)
  assert.deepEqual(
    JSON.parse(
      JSON.stringify(
        p.calculate({
          before: [
            { id: 1, score: 20 },
            { id: 2, score: 15 },
          ],
          after: [
            { id: 1, score: 40 },
            { id: 2, score: 17 },
          ],
          answers: [
            { id: 1, answered: true, correct: true, allIn: true },
            { id: 2, answered: true, correct: true },
          ],
          activeIds: [2],
        }),
      ),
    ),
    [{ id: 2, score: 23 }],
  );

  // Upper group had Star (40 -> 50) with EV01 baseMultiplier=2 (regular +4): caps to 44 -> 45
  assert.deepEqual(
    JSON.parse(
      JSON.stringify(
        p.calculate({
          before: [
            { id: 1, score: 40 },
            { id: 2, score: 30 },
          ],
          after: [
            { id: 1, score: 50 },
            { id: 2, score: 34 },
          ],
          answers: [
            {
              id: 1,
              answered: true,
              correct: true,
              star: true,
              eventBaseMultiplier: 2,
            },
            { id: 2, answered: true, correct: true },
          ],
          activeIds: [2],
        }),
      ),
    ),
    [{ id: 2, score: 45 }],
  );
});

test("runtime operations: P0.5 discardOnEmpty, Coin Shell Plan A, Coin scaling, Mushroom/Triple Mushroom min +2, Boomerang 1/8 blocked by defense, Bullet preserves featherDodge, Mega & Feather block Lightning", () => {
  const rt = loadOperationRuntime();
  rt.state.groups = [
    { id: 1, groupUid: "g1", name: "一组", score: 100, displayScore: 100, inventory: [], itemEffect: null, competitionEffects: {} },
    { id: 2, groupUid: "g2", name: "二组", score: 60, displayScore: 60, inventory: [], itemEffect: null, competitionEffects: {} },
    { id: 3, groupUid: "g3", name: "三组", score: 30, displayScore: 30, inventory: [], itemEffect: null, competitionEffects: {} },
    { id: 4, groupUid: "g4", name: "四组", score: 10, displayScore: 10, inventory: [], itemEffect: null, competitionEffects: {} },
  ];

  // P0.5: rank #1 discards spiny cleanly; last place discards triple_banana cleanly
  rt.state.groups[0].inventory = [{ key: "spiny", charges: 1 }];
  assert.equal(rt.run("spiny", rt.state.groups[0], 0), true);
  assert.equal(rt.state.groups[0].inventory.length, 0);
  assert.ok(rt.toasts.at(-1).includes("已弃置【刺刺龟壳】腾出主道具栏"));

  rt.state.groups[3].inventory = [{ key: "triple_banana", charges: 3 }];
  assert.equal(rt.run("triple_banana", rt.state.groups[3], 0), true);
  assert.equal(rt.state.groups[3].inventory.length, 0);
  assert.ok(rt.toasts.at(-1).includes("已弃置【三重香蕉皮】腾出主道具栏"));

  // P1.3: Coin Shell caster gets +max(4, round(score/3)), ahead targets get +2
  rt.state.groups[2].inventory = [{ key: "coin_shell", charges: 1 }];
  assert.equal(rt.run("coin_shell", rt.state.groups[2], 0), true);
  assert.equal(rt.state.groups[2].score, 40, "30 + round(30/3) = 40");
  assert.equal(rt.state.groups[0].score, 102, "ahead +2");
  assert.equal(rt.state.groups[1].score, 62, "ahead +2");
  assert.equal(rt.state.groups[3].score, 10, "behind unchanged");

  // P1.2: Triple Mushroom (+1/6 min +2) & Single Mushroom (+1/3 min +2)
  rt.state.groups[3].score = 0;
  rt.state.groups[3].inventory = [{ key: "mushroom", charges: 1 }];
  assert.equal(rt.run("mushroom", rt.state.groups[3], 0), true);
  assert.equal(rt.state.groups[3].score, 2, "single mushroom floor +2 at 0");

  rt.state.groups[2].score = 30;
  rt.state.groups[2].inventory = [{ key: "triple_mushroom", charges: 3 }];
  assert.equal(rt.run("triple_mushroom", rt.state.groups[2], 0), true);
  assert.equal(rt.state.groups[2].score, 35, "30 + round(30/6) = 35");

  // P2.4: Coin grants +max(2, round(avgPositiveScore * 0.08))
  // Scores: [102, 62, 35, 2] -> sum=201, avg=50.25, 8%=4.02 -> +4
  rt.state.groups[0].inventory = [{ key: "coin", charges: 1 }];
  assert.equal(rt.run("coin", rt.state.groups[0], 0), true);
  assert.equal(rt.state.groups[0].score, 106, "102 + 4 = 106");

  // P1.2: Boomerang 1/8 damage and blocked by basic primary defense without breaking it pre-hit
  rt.state.groups[0].inventory = [{ key: "green", charges: 1 }];
  rt.state.groups[1].inventory = [{ key: "boomerang_flower", charges: 3 }];
  rt.state.groups[2].score = 40;
  rt.state.groups[2].inventory = [];
  assert.equal(rt.run("boomerang_flower", rt.state.groups[1], 0), true);
  assert.equal(rt.state.groups[0].score, 106, "basic green shell blocked boomerang");
  assert.equal(rt.state.groups[0].inventory.length, 0, "consumed 1 basic defense normally");
  assert.equal(rt.effects.has(rt.state.groups[0], "dizziness"), false);
  assert.equal(rt.state.groups[2].score, 35, "40 - round(40/8) = 35");
  assert.equal(rt.effects.has(rt.state.groups[2], "dizziness"), true);

  // P1.6: Bullet Bill preserves featherDodge
  rt.state.groups[3].itemEffect = { featherDodge: 1 };
  rt.state.groups[3].inventory = [{ key: "bullet", charges: 1 }];
  assert.equal(rt.run("bullet", rt.state.groups[3], 0), true);
  assert.equal(rt.state.groups[3].itemEffect?.featherDodge, 1);

  // P1.1 & P2.4: Mega Mushroom blocks Lightning AND Feather blocks Lightning with +2 bonus
  rt.state.groups[0].itemEffect = { type: "mega", roundsLeft: 2 };
  rt.state.groups[0].inventory = [{ key: "mega", charges: 1 }];
  const megaBefore = rt.state.groups[0].score;
  assert.equal(rt.applyLightningHit(rt.state.groups[3], rt.state.groups[0]), false);
  assert.equal(rt.state.groups[0].score, megaBefore, "Mega Mushroom blocks Lightning");
  assert.equal(rt.state.groups[0].inventory[0].key, "mega");

  rt.state.groups[1].itemEffect = { featherDodge: 1 };
  const featherBefore = rt.state.groups[1].score;
  assert.equal(rt.applyLightningHit(rt.state.groups[3], rt.state.groups[1]), false);
  assert.equal(
    rt.state.groups[1].score,
    featherBefore + 2,
    "Feather dodges Lightning and grants +2 bonus",
  );
  assert.equal(rt.state.groups[1].itemEffect, null);
});
