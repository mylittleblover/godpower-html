import { readFileSync } from "node:fs";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

const load = () => {
  const c = vm.createContext({});
  vm.runInContext(
    readFileSync("src/domain/items/round-use.js", "utf8") +
      "\n" +
      readFileSync("src/domain/competition/effects.js", "utf8") +
      ";globalThis.api=CompetitionEffects;globalThis.roundUse=ItemRoundUse;",
    c,
  );
  return { e: c.api, roundUse: c.roundUse };
};

test("only one status is active at a time; the same one refreshes", () => {
  const { e } = load(),
    g = {};
  assert.equal(e.apply(g, "burn"), true, "the first status applies");
  assert.equal(e.apply(g, "poison"), false, "a second status is refused");
  assert.deepEqual(Object.keys(g.competitionEffects), ["burn"]);
  // Re-applying the same status keeps it and refreshes to the longer duration.
  assert.equal(e.apply(g, "burn", 1), true);
  assert.equal(g.competitionEffects.burn.remaining, 2);
  e.cleanse(g);
  assert.deepEqual(Object.keys(g.competitionEffects), []);

  // Invincible and mega force-replace ordinary statuses: while either is active
  // a new negative status is refused outright.
  const guarded = { itemEffect: { type: "star", roundsLeft: 2 } };
  assert.equal(e.apply(guarded, "burn"), false);
  assert.equal(e.has(guarded, "burn"), false);
  assert.equal(guarded.itemEffect.type, "star", "the defensive state survives");
  const mega = { itemEffect: { type: "mega", roundsLeft: 2 } };
  assert.equal(e.apply(mega, "freeze"), false);
  assert.equal(e.has(mega, "freeze"), false);

  assert.equal(e.has(guarded, "invincible"), true);
  assert.equal(e.has({}, "burn"), false);
  assert.equal(e.apply(g, "unknown"), false);
});

test("freeze caps base answer gain at +1 while preserving eventFlatBonus from random events", () => {
  const { e } = load(),
    g = { score: 10 };
  e.apply(g, "freeze");
  const result = e.answer(g, 10, 15, () => 0, {
    correct: true,
    allIn: false,
    eventFlatBonus: 3,
  });
  assert.equal(
    result.answerDelta,
    4,
    "freeze caps base +2 to +1 while preserving +3 eventFlatBonus",
  );
  assert.equal(result.postDelta, 0);
  assert.equal(result.score, 14);
  assert.equal(g.competitionEffects.freeze.remaining, 1);

  const second = e.answer(g, 14, 24, () => 0, { correct: true, allIn: false });
  assert.equal(second.answerDelta, 1, "without event bonus, cap is +1");
  assert.equal(second.score, 15);
  assert.equal(e.has(g, "freeze"), false, "freeze expires after two answers");
});

test("paralysis disables All In and halves positive answer gain on 50% trigger instead of zeroing", () => {
  const { e } = load(),
    g = { allIn: true };
  e.apply(g, "paralysis");
  assert.equal(g.allIn, false, "paralysis cancels All In on apply");
  assert.equal(e.blockedAllIn(g), true);
  assert.equal(e.apply(g, "poison"), false);

  // Triggered (< 0.5): +2 halves to +1 (min +1)
  const halvedSmall = e.answer(g, 10, 12, () => 0.1, {
    correct: true,
    allIn: false,
  });
  assert.equal(halvedSmall.answerDelta, 1);
  assert.equal(halvedSmall.score, 11);

  // Triggered on +5 -> floor(5/2) = +2
  const g2 = {};
  e.apply(g2, "paralysis");
  const halvedLarger = e.answer(g2, 10, 15, () => 0.49, {
    correct: true,
    allIn: false,
  });
  assert.equal(halvedLarger.answerDelta, 2);
  assert.equal(halvedLarger.score, 12);

  // Not triggered (>= 0.5): full +2 preserved
  const unhalved = e.answer(g2, 12, 14, () => 0.5, {
    correct: true,
    allIn: false,
  });
  assert.equal(unhalved.answerDelta, 2);
  assert.equal(unhalved.score, 14);
  assert.equal(e.has(g2, "paralysis"), false);
});

test("star lasts 2 rounds with +4 + 15% (cap +12) normal gain, 2x risk-free All In, and wrong-answer protection", () => {
  const { e } = load();
  assert.equal(e.DEFENSIVE_ROUNDS, 2);
  assert.equal(e.definitions.invincible.duration, 2);

  // Normal correct at 0 score -> at least +4
  const g0 = {};
  e.arm(g0, "star");
  assert.equal(g0.itemEffect.roundsLeft, 2);
  const r0 = e.answer(g0, 0, 2, () => 0, { correct: true, allIn: false });
  assert.equal(r0.score, 4);
  assert.equal(r0.wasOvertakeActive, true);
  assert.equal(g0.itemEffect.roundsLeft, 1);

  // Normal correct at 100 score -> +4 + min(12, 15) = +16 (+3 eventFlatBonus = 119)
  const r100 = e.answer(g0, 100, 105, () => 0, {
    correct: true,
    allIn: false,
    eventFlatBonus: 3,
  });
  assert.equal(r100.score, 119);
  assert.equal(r100.wasOvertakeActive, true);
  assert.equal(g0.itemEffect, null, "star expires after 2 answered rounds");

  // Normal correct at 20 score -> +4 + round(3) = +7 -> 27
  const g20 = {};
  e.arm(g20, "star");
  const r20 = e.answer(g20, 20, 22, () => 0, { correct: true, allIn: false });
  assert.equal(r20.score, 27);

  // All In correct -> 2x (NOT 3x), with +4 floor and eventFlatBonus
  const gAllIn = {};
  e.arm(gAllIn, "star");
  assert.equal(
    e.answer(gAllIn, 20, 40, () => 0, {
      correct: true,
      allIn: true,
      eventFlatBonus: 2,
    }).score,
    42,
  );
  // All In wrong -> preserves before
  assert.equal(
    e.answer(gAllIn, 42, 0, () => 0, { correct: false, allIn: true }).score,
    42,
  );
  assert.equal(gAllIn.itemEffect, null);
});

test("mega lasts 2 rounds with steady +4 (baseGain+2) normal gain, standard All In risk, and removes mega from slot 0 on expiry", () => {
  const { e } = load();
  assert.equal(e.definitions.mega.duration, 2);

  // Normal correct: steady baseGain + 2 (4 without EV01, 6 with EV01 baseGain=4) + eventFlatBonus
  const g = { inventory: [{ key: "mega", charges: 1 }, { key: "coin", charges: 1 }] };
  e.arm(g, "mega");
  assert.equal(g.itemEffect.roundsLeft, 2);
  const r1 = e.answer(g, 20, 22, () => 0, {
    correct: true,
    allIn: false,
    baseGain: 2,
    eventFlatBonus: 3,
  });
  assert.equal(r1.score, 27, "20 + 4 + 3 = 27");
  assert.equal(r1.wasOvertakeActive, true);
  assert.equal(g.itemEffect.roundsLeft, 1);
  assert.equal(g.inventory[0].key, "mega");

  const r2 = e.answer(g, 27, 31, () => 0, {
    correct: true,
    allIn: false,
    baseGain: 4,
  });
  assert.equal(r2.score, 33, "27 + (4+2) = 33");
  assert.equal(r2.wasOvertakeActive, true);
  assert.equal(g.itemEffect, null, "mega expires after 2 rounds");
  assert.deepEqual(
    g.inventory.map((it) => it.key),
    ["coin"],
    "mega is removed from slot 0 upon expiry",
  );

  // All In with Mega falls through to standard All In (2x on correct, 0 on wrong)
  const gAllIn = { inventory: [{ key: "mega", charges: 1 }] };
  e.arm(gAllIn, "mega");
  assert.equal(
    e.answer(gAllIn, 20, 40, () => 0, { correct: true, allIn: true }).score,
    40,
  );
  assert.equal(
    e.answer(gAllIn, 40, 0, () => 0, { correct: false, allIn: true }).score,
    0,
    "mega does NOT grant zero-risk All In protection",
  );
  assert.equal(gAllIn.itemEffect, null);
});

test("burn and poison clamp post-DoT score at 0 for non-negative scores without healing already-negative scores", () => {
  const { e } = load();
  const weakPoison = {};
  e.apply(weakPoison, "poison");
  const r1 = e.answer(weakPoison, 1, 1, () => 0);
  assert.equal(r1.score, 0, "poison never burns non-negative group below 0");
  assert.equal(r1.postDelta, -1);

  const zeroBurn = {};
  e.apply(zeroBurn, "burn");
  const r2 = e.answer(zeroBurn, 0, 0, () => 0.99);
  assert.equal(r2.score, 0, "burn clamps at 0");
  assert.equal(r2.postDelta, 0);

  const negPoison = {};
  e.apply(negPoison, "poison");
  const r3 = e.answer(negPoison, -3, -3, () => 0);
  assert.equal(r3.score, -5, "already negative score still takes DoT");
});

test("freeze thaw consumes round item lock when thawing during active round, and dizziness expires after 3 rounds or 2 uses with 1/3 backfire", () => {
  const { e, roundUse } = load();
  const g = {
    inventory: [{ key: "green", itemInstanceId: "inst-1", charges: 1 }],
  };
  e.apply(g, "freeze");
  assert.equal(e.cancelUse(g, { roundActive: true, evaluated: false }), true);
  assert.equal(e.cancelUse(g), false);
  assert.equal(g.inventory.length, 1, "inventory item is not consumed");
  assert.equal(g.itemUsedThisRound, true, "thawing counts as round item use");
  assert.equal(
    roundUse.canContinue(g, g.inventory[0]),
    false,
    "cannot immediately reuse item after thawing in same round",
  );

  // Dizziness 1/3 backfire probability & 2-use limit
  e.apply(g, "dizziness");
  assert.equal(g.competitionEffects.dizziness.remaining, 2);
  assert.equal(g.competitionEffects.dizziness.roundsRemaining, 3);
  assert.equal(
    e.redirect(g, false, () => 0),
    false,
  );
  assert.equal(g.competitionEffects.dizziness.remaining, 2);
  assert.equal(
    e.redirect(g, true, () => 0.34),
    false,
    "0.34 >= 1/3 does not backfire",
  );
  assert.equal(g.competitionEffects.dizziness.remaining, 1);
  assert.equal(
    e.redirect(g, true, () => 0.33),
    true,
    "0.33 < 1/3 backfires",
  );
  assert.equal(e.has(g, "dizziness"), false);

  // Dizziness natural expiry after 3 answered rounds even with 0 targeted item uses
  const gRounds = {};
  e.apply(gRounds, "dizziness");
  e.answer(gRounds, 10, 12, () => 0.5);
  assert.equal(gRounds.competitionEffects.dizziness.roundsRemaining, 2);
  e.answer(gRounds, 12, 14, () => 0.5);
  assert.equal(gRounds.competitionEffects.dizziness.roundsRemaining, 1);
  e.answer(gRounds, 14, 16, () => 0.5);
  assert.equal(
    e.has(gRounds, "dizziness"),
    false,
    "dizziness naturally expires after 3 answered rounds",
  );
});
