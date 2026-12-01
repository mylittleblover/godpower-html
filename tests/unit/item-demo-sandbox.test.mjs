import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function loadSandboxEnv() {
  const ctx = vm.createContext({});
  const files = [
    "src/domain/competition/ranking.js",
    "src/domain/competition/effects.js",
    "src/domain/competition/rules.js",
    "src/domain/items/defense-policy.js",
    "src/domain/items/power-round.js",
    "src/domain/items/mkw-tables.js",
    "src/domain/items/draw-policy.js",
    "src/items/catalog.js",
    "src/domain/items/targets.js",
    "src/domain/items/sandbox-demo.js",
  ];
  for (const file of files) {
    vm.runInContext(readFileSync(file, "utf8"), ctx, { filename: file });
  }
  return ctx;
}

const env = loadSandboxEnv();
const Sandbox = env.ItemDemoSandbox;
const plain = (value) => JSON.parse(JSON.stringify(value));

test("covers all 28 registered items without touching any classroom state global", () => {
  const blueprintKeys = Object.keys(env.ItemBlueprints).sort();
  const sandboxKeys = [...Sandbox.ITEM_KEYS].sort();
  assert.equal(sandboxKeys.length, 28);
  assert.deepEqual(sandboxKeys, blueprintKeys);
  assert.equal("state" in env, false);
});

for (const key of Sandbox.ITEM_KEYS) {
  test(`item ${key} executes cleanly across all its scenarios with structured results`, () => {
    const scenarios = Sandbox.listScenarios(key);
    assert.ok(scenarios.length >= 1, `${key} has at least one scenario`);

    for (const sc of scenarios) {
      const sb = Sandbox.create(key, { scenarioId: sc.id });
      const snapBefore = Sandbox.snapshot(sb);
      assert.equal(snapBefore.groups.length, 6);

      const res = Sandbox.step(sb);
      assert.equal(res.skipped, undefined);
      assert.equal(typeof res.casterId, "number");
      assert.ok(res.actionLabel.length > 0);
      assert.equal(res.before.length, 6);
      assert.equal(res.after.length, 6);
      assert.ok(Array.isArray(res.outcomes) && res.outcomes.length >= 1);
      assert.ok(Array.isArray(res.logEntries) && res.logEntries.length >= 1);
      assert.ok(Array.isArray(res.soundSlots));

      // Verify genuine state change happened (score, inventory, status, shield, or mask).
      const beforeSig = JSON.stringify({
        groups: res.before.map((g) => ({
          id: g.id,
          score: g.score,
          inv: g.inventory.map((it) => `${it.key}:${it.charges}`),
          fx: g.itemEffect,
          boo: g.booShield,
          ce: g.competitionEffects,
        })),
        masked: false,
      });
      const afterSig = JSON.stringify({
        groups: res.after.map((g) => ({
          id: g.id,
          score: g.score,
          inv: g.inventory.map((it) => `${it.key}:${it.charges}`),
          fx: g.itemEffect,
          boo: g.booShield,
          ce: g.competitionEffects,
        })),
        masked: res.blooperMasked,
      });
      assert.notEqual(
        afterSig,
        beforeSig,
        `${key}:${sc.id} must produce real sandbox state change`,
      );
    }
    assert.equal("state" in env, false);
  });
}

test("seeded PRNG is deterministic and reset/reroll behave predictably", () => {
  const a = Sandbox.create("green", { seed: 2026 });
  const b = Sandbox.create("green", { seed: 2026 });
  const ra = Sandbox.step(a);
  const rb = Sandbox.step(b);
  assert.deepEqual(ra.logEntries, rb.logEntries);
  assert.deepEqual(
    ra.after.map((g) => [g.id, g.score]),
    rb.after.map((g) => [g.id, g.score]),
  );

  Sandbox.reset(a);
  assert.equal(a.stepCount, 0);
  const raAgain = Sandbox.step(a);
  assert.deepEqual(raAgain.logEntries, ra.logEntries);

  const oldSeed = a.seed;
  Sandbox.reroll(a);
  assert.notEqual(a.seed, oldSeed);
  assert.equal(a.stepCount, 0);
});

test("all 7 multi-charge items decrement charges 3 -> 2 -> 1 -> 0 and autoReset replays cleanly", () => {
  const multiChargeKeys = [
    "triple_mushroom",
    "triple_green",
    "triple_red",
    "triple_banana",
    "fire_flower",
    "ice_flower",
    "boomerang_flower",
  ];
  for (const key of multiChargeKeys) {
    const sb = Sandbox.create(key);
    assert.equal(Sandbox.snapshot(sb).remainingCharges, 3);
    const r1 = Sandbox.step(sb);
    assert.equal(r1.remainingCharges, 2, `${key} shot 1`);
    const r2 = Sandbox.step(sb);
    assert.equal(r2.remainingCharges, 1, `${key} shot 2`);
    const r3 = Sandbox.step(sb);
    assert.equal(r3.remainingCharges, 0, `${key} shot 3`);
    assert.equal(Sandbox.canStep(sb), false);

    const skipped = Sandbox.step(sb);
    assert.equal(skipped.skipped, true);

    const replayed = Sandbox.step(sb, { autoReset: true });
    assert.equal(replayed.skipped, undefined);
    assert.equal(replayed.remainingCharges, 2);
  }
});

test("triple_red re-reads live ranking across shots so shot 2 switches target", () => {
  const sb = Sandbox.create("triple_red");
  const r1 = Sandbox.step(sb);
  assert.ok(
    r1.outcomes.some((o) => o.groupId === 3 && o.scoreDelta === -24),
    "shot 1 hits #3 (72 -> 48)",
  );
  const r2 = Sandbox.step(sb);
  assert.ok(
    r2.outcomes.some((o) => o.groupId === 2 && o.scoreDelta === -32),
    "shot 2 dynamically targets new above #2 (96 -> 64)",
  );
  const r3 = Sandbox.step(sb);
  assert.ok(
    r3.outcomes.some((o) => o.groupId === 2 && o.scoreDelta === -21),
    "shot 3 hits #2 again (64 -> 43)",
  );
});

test("all 10 defense-capable items block attacks in defense scenarios without defender score loss", () => {
  for (const key of Sandbox.DEFENSE_CAPABLE_KEYS) {
    const sb = Sandbox.create(key, { scenarioId: "defense" });
    const beforeDef = Sandbox.snapshot(sb).groups.find(
      (g) => g.id === sb.casterId,
    );
    const res = Sandbox.step(sb);
    const afterDef = res.after.find((g) => g.id === sb.casterId);
    assert.equal(
      afterDef.score,
      beforeDef.score,
      `${key} defender must take zero score loss`,
    );
    assert.ok(
      res.outcomes.some(
        (o) => o.groupId === sb.casterId && o.role === "defend",
      ),
      `${key} must emit defend outcome`,
    );
    if (key === "bomb") {
      // Bomb blocking red shell must detonate onto neighbors #2 and #4!
      assert.ok(
        res.outcomes.some((o) => o.groupId === 2 && o.scoreDelta === -24),
        "bomb defense explosion hits #2 (-24)",
      );
      assert.ok(
        res.outcomes.some((o) => o.groupId === 4 && o.scoreDelta === -15),
        "bomb defense explosion hits #4 (-15)",
      );
    }
  }
});

test("spiny destroys primary bomb triggering chain explosion onto #2, halves leader score, counters horn, and allows discard as #1", () => {
  const sb = Sandbox.create("spiny", { scenarioId: "active" });
  const res = Sandbox.step(sb);
  const g1 = res.after.find((g) => g.id === 1);
  const g2 = res.after.find((g) => g.id === 2);
  assert.equal(g1.score, 74, "leader halved 148 -> 74");
  assert.equal(
    res.after.find((g) => g.id === 3).rank,
    1,
    "#3 (76) takes rank #1 while #1 (74) stays above #2 (72)",
  );
  assert.deepEqual(
    plain(g1.inventory.map((x) => x.key)),
    ["coin"],
    "primary bomb destroyed, coin promoted",
  );
  assert.equal(g2.score, 72, "neighbor #2 hit by bomb chain 96 -> 72");

  const sbCounter = Sandbox.create("spiny", { scenarioId: "counter" });
  const resCounter = Sandbox.step(sbCounter);
  assert.equal(
    resCounter.after.find((g) => g.id === 1).score,
    120,
    "horn counters spiny cleanly",
  );

  const sbDiscard = Sandbox.create("spiny", { scenarioId: "discard" });
  const resDiscard = Sandbox.step(sbDiscard);
  assert.deepEqual(
    plain(resDiscard.after.find((g) => g.id === 1).inventory.map((x) => x.key)),
    ["coin"],
    "leader can discard spiny to free slot 0",
  );
});

test("soft-lock escape allows discarding hammer, banana, and triple_banana when no legal target exists", () => {
  const ham = Sandbox.create("hammer", { scenarioId: "discard" });
  const hamRes = Sandbox.step(ham);
  assert.deepEqual(
    plain(hamRes.after.find((g) => g.id === 1).inventory.map((x) => x.key)),
    ["coin"],
    "leader can discard hammer to promote coin",
  );

  const ban = Sandbox.create("banana", { scenarioId: "discard" });
  const banRes = Sandbox.step(ban);
  assert.deepEqual(
    plain(banRes.after.find((g) => g.id === 6).inventory.map((x) => x.key)),
    ["coin"],
    "last place can discard banana to promote coin",
  );

  const tban = Sandbox.create("triple_banana", { scenarioId: "discard" });
  const tbanRes = Sandbox.step(tban);
  assert.equal(
    tbanRes.remainingCharges,
    2,
    "last place can discard triple_banana charge",
  );
});

test("coin scales dynamically by max(2, round(mean * 8%)) and floors at +2 in early game", () => {
  const sbLate = Sandbox.create("coin", { scenarioId: "active" });
  const rLate = Sandbox.step(sbLate);
  // Mean of [120, 96, 72, 71, 48, 32] = 73.167 -> round(5.853) = +6 -> 71 + 6 = 77
  assert.equal(rLate.after.find((g) => g.id === 4).score, 77);

  const sbEarly = Sandbox.create("coin", { scenarioId: "early_floor" });
  const rEarly = Sandbox.step(sbEarly);
  // Mean of [12, 10, 8, 6, 4, 2] = 7 -> round(0.56) = 1 -> floor +2 -> 6 + 2 = 8
  assert.equal(rEarly.after.find((g) => g.id === 4).score, 8);
});

test("mushroom (+1/3 min +2), triple_mushroom (3x +1/6 min +2), and coin_shell (self +1/3 min +4, ahead +2)", () => {
  const mush = Sandbox.create("mushroom");
  const mRes = Sandbox.step(mush);
  assert.equal(mRes.after.find((g) => g.id === 4).score, 80, "60 + 20 = 80");

  const tmush = Sandbox.create("triple_mushroom");
  const t1 = Sandbox.step(tmush);
  assert.equal(
    t1.after.find((g) => g.id === 5).score,
    56,
    "48 + round(48/6)=8 -> 56",
  );
  const t2 = Sandbox.step(tmush);
  assert.equal(
    t2.after.find((g) => g.id === 5).score,
    65,
    "56 + round(56/6)=9 -> 65",
  );
  const t3 = Sandbox.step(tmush);
  assert.equal(
    t3.after.find((g) => g.id === 5).score,
    76,
    "65 + round(65/6)=11 -> 76",
  );

  const cshell = Sandbox.create("coin_shell");
  const cRes = Sandbox.step(cshell);
  const byId = new Map(cRes.after.map((g) => [g.id, g]));
  assert.equal(byId.get(4).score, 80, "caster gets +1/3 (60 -> 80, min +4)");
  assert.equal(byId.get(1).score, 122, "ahead #1 gets +2");
  assert.equal(byId.get(2).score, 98, "ahead #2 gets +2");
  assert.equal(byId.get(3).score, 74, "ahead #3 gets +2");
  assert.equal(byId.get(5).score, 48, "behind #5 unchanged");
});

test("lightning respects star, mega, boo, and feather (+2) shields, bypasses green, wipes inventory, clears power, and reports ThunderFrame", () => {
  const sb = Sandbox.create("lightning", { scenarioId: "active" });
  const res = Sandbox.step(sb);
  const byId = new Map(res.after.map((g) => [g.id, g]));
  assert.equal(byId.get(1).score, 120, "#1 star blocks lightning");
  assert.equal(byId.get(2).score, 48, "#2 green bypassed, 96 -> 48");
  assert.deepEqual(plain(byId.get(2).inventory), [], "#2 inventory wiped");
  assert.equal(byId.get(2).itemEffect, null, "#2 power cleared");
  assert.equal(byId.get(3).score, 72, "#3 boo blocks lightning");
  assert.equal(byId.get(3).booRoundsLeft, 3, "#3 timed boo keeps 3 rounds");
  assert.equal(byId.get(4).score, 30, "#4 halved 60 -> 30");
  assert.deepEqual(plain(byId.get(4).inventory), [], "#4 inventory wiped");
  assert.equal(byId.get(6).score, 32, "#6 below caster unaffected");
  assert.ok(
    res.mkwParam?.thunderFrames?.length === 4,
    "MKW ThunderFrame computed for all 4 ahead targets",
  );

  const sbSpec = Sandbox.create("lightning", {
    scenarioId: "special_defenses",
  });
  const resSpec = Sandbox.step(sbSpec);
  const specById = new Map(resSpec.after.map((g) => [g.id, g]));
  assert.equal(
    specById.get(1).score,
    120,
    "#1 mega keeps MKW Lightning immunity",
  );
  assert.equal(
    specById.get(1).itemEffect?.roundsLeft,
    2,
    "#1 mega rounds intact",
  );
  assert.equal(
    specById.get(2).score,
    98,
    "#2 feather dodges lightning and gains +2 (96 -> 98)",
  );
  assert.equal(
    specById.get(2).itemEffect,
    null,
    "#2 feather spent after dodge",
  );
  assert.deepEqual(
    plain(specById.get(2).inventory.map((x) => x.key)),
    ["coin"],
    "#2 inventory preserved by feather",
  );
  assert.equal(
    specById.get(3).score,
    36,
    "#3 banana bypassed and halved 72 -> 36",
  );
});

test("blooper masks scores across InkLevel 3/2/1 (120s/90s/60s) and lifts cleanly", () => {
  for (const [scenarioId, expectedSec] of [
    ["front_rank", 120],
    ["mid_rank", 90],
    ["back_rank", 60],
  ]) {
    const sb = Sandbox.create("blooper", { scenarioId });
    const res = Sandbox.step(sb);
    assert.equal(res.blooperMasked, true);
    assert.equal(res.blooperInfo.durationSec, expectedSec);
    const lifted = Sandbox.runFollowUp(sb, "lift_blooper");
    assert.equal(lifted.blooperMasked, false);
  }
});

test("boo steals newest item or falls back to mushroom, and 3-round ghost shield blocks attacks", () => {
  const sb1 = Sandbox.create("boo", { scenarioId: "active" });
  const r1 = Sandbox.step(sb1);
  const caster1 = r1.after.find((g) => g.id === 4);
  assert.deepEqual(
    plain(caster1.inventory.map((x) => x.key)),
    ["star"],
    "stole newest item (star) from #3",
  );
  assert.equal(caster1.booRoundsLeft, 3);
  const atk = Sandbox.simulateIncomingAttack(sb1);
  assert.equal(
    atk.after.find((g) => g.id === 4).score,
    60,
    "ghost shield blocks incoming attack",
  );
  assert.equal(
    atk.after.find((g) => g.id === 4).booRoundsLeft,
    3,
    "timed ghost shield does not lose rounds on block",
  );

  const sb2 = Sandbox.create("boo", { scenarioId: "empty_above" });
  const r2 = Sandbox.step(sb2);
  assert.deepEqual(
    plain(r2.after.find((g) => g.id === 4).inventory.map((x) => x.key)),
    ["mushroom"],
    "empty above grants fallback mushroom",
  );
});

test("feather grants 1 automatic dodge (attacks and lightning) with +2 shortcut bonus then allows subsequent attack through", () => {
  const sb = Sandbox.create("feather");
  const r1 = Sandbox.step(sb);
  assert.equal(r1.after.find((g) => g.id === 3).itemEffect.featherDodge, 1);

  const dodged = Sandbox.simulateIncomingAttack(sb);
  assert.equal(
    dodged.after.find((g) => g.id === 3).score,
    74,
    "feather dodge grants +2 (72 -> 74)",
  );
  assert.equal(dodged.after.find((g) => g.id === 3).itemEffect, null);

  const secondHit = Sandbox.simulateIncomingAttack(sb);
  assert.equal(
    secondHit.after.find((g) => g.id === 3).score,
    49,
    "second incoming attack lands once feather is spent (74 - round(74/3)=25 -> 49)",
  );

  const sbLight = Sandbox.create("feather");
  Sandbox.step(sbLight);
  const lightDodge = Sandbox.runFollowUp(sbLight, "incoming_lightning");
  assert.equal(
    lightDodge.after.find((g) => g.id === 3).score,
    74,
    "feather dodges lightning and grants +2",
  );
  assert.equal(lightDodge.after.find((g) => g.id === 3).itemEffect, null);
});

test("star (2 rounds, frees slot 0, +4+15% cap+12 / All In x2 / wrong-protect) and mega (2 rounds, locks slot 0, blocks lightning, fixed +4, no All In protect)", () => {
  // 1. Star full lifecycle
  const starSb = Sandbox.create("star");
  assert.equal(
    env.CompetitionEffects.has(
      starSb.groups.find((g) => g.id === 4),
      "burn",
    ),
    true,
  );
  const starAct = Sandbox.step(starSb);
  const starCaster = starAct.after.find((g) => g.id === 4);
  assert.deepEqual(
    plain(starCaster.competitionEffects),
    {},
    "star cleanses burn",
  );
  assert.deepEqual(
    plain(starCaster.inventory.map((x) => x.key)),
    ["red"],
    "star immediately frees slot 0 and promotes red",
  );
  assert.equal(starCaster.slotLocked, false);
  assert.equal(starCaster.itemEffect.roundsLeft, 2);

  // Immune to regular attack and lightning
  assert.equal(
    Sandbox.simulateIncomingAttack(starSb).after.find((g) => g.id === 4).score,
    64,
  );
  assert.equal(
    Sandbox.runFollowUp(starSb, "incoming_lightning").after.find(
      (g) => g.id === 4,
    ).score,
    64,
  );

  // Round 1: normal correct -> +max(4, 4+min(12, round(64*0.15))) = +14 (64 -> 78) + overtakes #3 (66 -> 49, destroys green)
  const sr1 = Sandbox.simulateAnswer(starSb, { correct: true, allIn: false });
  assert.equal(sr1.after.find((g) => g.id === 4).score, 78);
  assert.equal(sr1.after.find((g) => g.id === 3).score, 49);
  assert.deepEqual(plain(sr1.after.find((g) => g.id === 3).inventory), []);
  assert.equal(sr1.after.find((g) => g.id === 4).itemEffect.roundsLeft, 1);

  // Round 2: All In correct -> x2 (78 -> 156) + overtakes #2 (96 -> 72) and #1 (120 -> 90), then expires!
  const sr2 = Sandbox.simulateAnswer(starSb, { correct: true, allIn: true });
  assert.equal(sr2.after.find((g) => g.id === 4).score, 156);
  assert.equal(sr2.after.find((g) => g.id === 2).score, 72);
  assert.equal(sr2.after.find((g) => g.id === 1).score, 90);
  assert.equal(sr2.after.find((g) => g.id === 4).itemEffect, null);

  // Star All In wrong -> preserves score!
  const starWrong = Sandbox.create("star");
  Sandbox.step(starWrong);
  const swr = Sandbox.runFollowUp(starWrong, "answer_wrong");
  assert.equal(
    swr.after.find((g) => g.id === 4).score,
    64,
    "star preserves score on All In wrong",
  );

  // 2. Mega full lifecycle
  const megaSb = Sandbox.create("mega");
  const megaAct = Sandbox.step(megaSb);
  const megaCaster = megaAct.after.find((g) => g.id === 4);
  assert.deepEqual(
    plain(megaCaster.competitionEffects),
    {},
    "mega cleanses burn",
  );
  assert.deepEqual(
    plain(megaCaster.inventory.map((x) => x.key)),
    ["mega", "red"],
    "mega retains slot 0 lock",
  );
  assert.equal(megaCaster.slotLocked, true);
  assert.equal(megaCaster.itemEffect.roundsLeft, 2);

  // Mega blocks regular attack AND keeps MKW Lightning immunity!
  assert.equal(
    Sandbox.simulateIncomingAttack(megaSb).after.find((g) => g.id === 4).score,
    64,
  );
  assert.equal(
    Sandbox.runFollowUp(megaSb, "incoming_lightning").after.find(
      (g) => g.id === 4,
    ).score,
    64,
    "mega retains MKW Lightning immunity",
  );
  assert.equal(
    megaSb.groups.find((g) => g.id === 4).itemEffect.roundsLeft,
    2,
    "blocking lightning does not consume mega rounds",
  );

  // Round 1: normal correct -> fixed +4 (64 -> 68) + overtakes #3 (66 -> 49, destroys green)
  const mr1 = Sandbox.simulateAnswer(megaSb, { correct: true, allIn: false });
  assert.equal(mr1.after.find((g) => g.id === 4).score, 68);
  assert.equal(mr1.after.find((g) => g.id === 3).score, 49);
  assert.equal(mr1.after.find((g) => g.id === 4).itemEffect.roundsLeft, 1);

  // Round 2: normal correct -> fixed +4 (68 -> 72), expires and releases slot 0!
  const mr2 = Sandbox.simulateAnswer(megaSb, { correct: true, allIn: false });
  assert.equal(mr2.after.find((g) => g.id === 4).score, 72);
  assert.equal(mr2.after.find((g) => g.id === 4).itemEffect, null);
  assert.deepEqual(
    plain(mr2.after.find((g) => g.id === 4).inventory.map((x) => x.key)),
    ["red"],
    "mega releases slot 0 upon expiry and promotes red",
  );

  // Mega does NOT grant All In zero-risk protection
  const megaAllInWrong = Sandbox.create("mega");
  Sandbox.step(megaAllInWrong);
  const maw = Sandbox.simulateAnswer(megaAllInWrong, {
    correct: false,
    allIn: true,
  });
  assert.equal(
    maw.after.find((g) => g.id === 4).score,
    0,
    "mega does not protect All In wrong",
  );
});

test("bullet steps forward max(1, floor(total/4)) and preserves existing feather dodge", () => {
  const sb = Sandbox.create("bullet", { scenarioId: "active" });
  const res = Sandbox.step(sb);
  const caster = res.after.find((g) => g.id === 5);
  // 6 groups -> floor(6/4) = 1 -> jumps to #4 (60) + 1 = 61
  assert.equal(caster.score, 61);
  assert.equal(
    caster.itemEffect?.featherDodge,
    1,
    "bullet preserves existing feather dodge",
  );

  const sbTop = Sandbox.create("bullet", { scenarioId: "near_top" });
  const resTop = Sandbox.step(sbTop);
  assert.equal(resTop.after.find((g) => g.id === 2).score, 121);
});

test("power locks slot 0 for 3 rounds, jumps to upper regular+1 on correct, ticks on wrong, and skips trigger when frozen", () => {
  const sb = Sandbox.create("power");
  const init = Sandbox.step(sb);
  assert.equal(init.after.find((g) => g.id === 4).slotLocked, true);
  assert.equal(init.after.find((g) => g.id === 4).itemEffect.roundsLeft, 3);

  const r1 = Sandbox.simulateAnswer(sb, { correct: true });
  // #3 moved 72 -> 74, so #4 jumps to 74 + 1 = 75!
  assert.equal(r1.after.find((g) => g.id === 4).score, 75);
  assert.equal(r1.after.find((g) => g.id === 4).itemEffect.roundsLeft, 2);

  const r2 = Sandbox.simulateAnswer(sb, { correct: false });
  assert.equal(r2.after.find((g) => g.id === 4).score, 75);
  assert.equal(r2.after.find((g) => g.id === 4).itemEffect.roundsLeft, 1);

  // When frozen, power must NOT trigger catch-up overtake on round 3, and expires freeing slot 0!
  sb.groups.find((g) => g.id === 4).competitionEffects = {
    freeze: { remaining: 1 },
  };
  const r3 = Sandbox.simulateAnswer(sb, { correct: true });
  assert.equal(
    r3.after.find((g) => g.id === 4).score,
    77,
    "frozen power only gets regular +2, no overtake jump",
  );
  assert.equal(r3.after.find((g) => g.id === 4).itemEffect, null);
  assert.deepEqual(
    plain(r3.after.find((g) => g.id === 4).inventory.map((x) => x.key)),
    ["coin"],
    "power frees slot 0 after 3 rounds",
  );
});

test("item_box skips negative-score and full 3/3 groups while distributing items to open slots", () => {
  const sb = Sandbox.create("item_box");
  const res = Sandbox.step(sb);
  const byId = new Map(res.after.map((g) => [g.id, g]));
  assert.equal(byId.get(1).inventory.length, 3, "#1 full 3/3 skipped");
  assert.equal(byId.get(6).inventory.length, 0, "#6 negative score skipped");
  assert.equal(byId.get(2).inventory.length, 2, "#2 drew 1 item");
  assert.equal(byId.get(3).inventory.length, 1, "#3 drew 1 item");
  assert.equal(
    byId.get(4).inventory.length,
    2,
    "#4 consumed item_box (2->1) then drew 1 (1->2)",
  );
  assert.equal(byId.get(5).inventory.length, 1, "#5 drew 1 item");
});

test("boomerang_flower deals -1/8 without pre-destroying basic defense and status follow-ups honor all rebalanced rules", () => {
  // fire_flower burn tick + 0-floor check
  const fire = Sandbox.create("fire_flower");
  const fireHit = Sandbox.step(fire);
  const burned = fireHit.after.find((g) =>
    Object.hasOwn(g.competitionEffects, "burn"),
  );
  assert.ok(burned, "fire_flower inflicts burn");
  fire.groups.find((g) => g.id === burned.id).score = 0;
  const burnTick = Sandbox.simulateAnswer(fire);
  const burnedAfter = burnTick.after.find((g) => g.id === burned.id);
  assert.equal(burnedAfter.competitionEffects.burn.remaining, 1);
  assert.ok(
    burnedAfter.score >= 0,
    "burn respects 0-floor for non-negative groups",
  );

  // ice_flower freeze: preserves eventFlatBonus, thaw sets itemUsedThisRound without consuming item
  const ice = Sandbox.create("ice_flower");
  const iceHit = Sandbox.step(ice);
  const frozen = iceHit.after.find((g) =>
    Object.hasOwn(g.competitionEffects, "freeze"),
  );
  assert.ok(frozen, "ice_flower inflicts freeze");
  const scoreBeforeIceRound = frozen.score;
  const iceEventTick = Sandbox.simulateAnswer(ice, { eventFlatBonus: 3 });
  assert.equal(
    iceEventTick.after.find((g) => g.id === frozen.id).score,
    scoreBeforeIceRound + 4,
    "freeze caps base gain to +1 while preserving +3 event bonus",
  );
  const invLenBefore = iceEventTick.after.find((g) => g.id === frozen.id)
    .inventory.length;
  const thawed = Sandbox.simulateFrozenUse(ice, { targetId: frozen.id });
  const frozenAfter = thawed.after.find((g) => g.id === frozen.id);
  assert.equal(Object.hasOwn(frozenAfter.competitionEffects, "freeze"), false);
  assert.equal(
    frozenAfter.itemUsedThisRound,
    true,
    "thawing counts as round item use",
  );
  assert.equal(
    frozenAfter.inventory.length,
    invLenBefore,
    "frozen cancel does not consume item",
  );

  // boomerang_flower: #2's green blocks shot 1 cleanly (no pre-destroy!), #4 takes -1/8 (60 -> 52) + dizziness
  const boom = Sandbox.create("boomerang_flower");
  const boomHit = Sandbox.step(boom);
  const g2AfterBoom = boomHit.after.find((g) => g.id === 2);
  const g4AfterBoom = boomHit.after.find((g) => g.id === 4);
  assert.equal(
    g2AfterBoom.score,
    96,
    "#2 basic green defense blocks boomerang_flower",
  );
  assert.deepEqual(plain(g2AfterBoom.inventory.map((x) => x.key)), ["coin"]);
  assert.equal(g4AfterBoom.score, 52, "#4 takes -1/8 (60 - 8 = 52)");
  assert.equal(g4AfterBoom.competitionEffects.dizziness.remaining, 2);
  assert.equal(g4AfterBoom.competitionEffects.dizziness.roundsLeft, 3);

  // Dizziness redirect self-hit at 33% & natural expiry after 3 answer rounds
  const redirected = Sandbox.simulateDizzyUse(boom, {
    targetId: 4,
    forceRedirect: true,
  });
  const dizzyAfter = redirected.after.find((g) => g.id === 4);
  assert.ok(
    dizzyAfter.score < g4AfterBoom.score,
    "redirected attack damages dizzy group itself",
  );
  assert.equal(dizzyAfter.competitionEffects.dizziness.remaining, 1);

  // 3 answer rounds naturally expire dizziness even without using more attack items
  Sandbox.simulateAnswer(boom);
  Sandbox.simulateAnswer(boom);
  const expRes = Sandbox.simulateAnswer(boom);
  assert.equal(
    Object.hasOwn(
      expRes.after.find((g) => g.id === 4).competitionEffects,
      "dizziness",
    ),
    false,
    "dizziness naturally expires after 3 answer rounds",
  );

  // Paralysis halves positive base gain (min +1, never zeroed out)
  const paraSb = Sandbox.create("kamek");
  paraSb.groups.find((g) => g.id === 1).competitionEffects = {
    paralysis: { remaining: 2 },
  };
  const paraRes = Sandbox.simulateAnswer(paraSb, { forceParalyze: true });
  assert.equal(
    paraRes.after.find((g) => g.id === 1).score,
    121,
    "paralysis halves +2 base gain to +1 (never 0)",
  );

  // kamek multi-target curse + defense + answer tick
  const kamek = Sandbox.create("kamek");
  const kRes = Sandbox.step(kamek);
  assert.ok(kRes.outcomes.some((o) => o.role === "status"));
  assert.ok(kRes.outcomes.some((o) => o.role === "defend"));
  const kTick = Sandbox.simulateAnswer(kamek);
  assert.ok(kTick.logEntries.length >= 1);
});
