import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function loadScripts(paths, globals = {}, exportsList = []) {
  const ctx = vm.createContext({
    console,
    Date,
    Math,
    JSON,
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Promise,
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    ...globals,
  });
  ctx.globalThis = ctx;
  ctx.window = ctx;
  for (const path of paths) {
    vm.runInContext(readFileSync(path, "utf8"), ctx, { filename: path });
  }
  if (exportsList.length) {
    const exported = vm.runInContext(`({ ${exportsList.join(", ")} })`, ctx);
    Object.assign(ctx, exported);
  }
  return ctx;
}

function createSampleGroups() {
  return [
    {
      id: 1,
      groupUid: "grp-alpha",
      groupNo: 1,
      name: "青藤组",
      color: "#19c8b9",
      score: 40,
    },
    {
      id: 2,
      groupUid: "grp-beta",
      groupNo: 2,
      name: "金穗组",
      color: "#f5c31c",
      score: 30,
    },
    {
      id: 3,
      groupUid: "grp-gamma",
      groupNo: 3,
      name: "珊瑚组",
      color: "#e59266",
      score: 30,
    },
    {
      id: 4,
      groupUid: "grp-delta",
      groupNo: 4,
      name: "晨露组",
      color: "#6fba2c",
      score: 10,
    },
  ];
}

test("LessonSession.computeRankMap assigns canonical 1-based competition ranks with ties", () => {
  const ctx = loadScripts(["src/domain/competition/lesson-session.js"]);
  const ranks = ctx.LessonSession.computeRankMap(createSampleGroups());
  assert.equal(ranks.get(1), 1);
  assert.equal(ranks.get(2), 2);
  assert.equal(ranks.get(3), 2);
  assert.equal(ranks.get(4), 4);

  const negativeRanks = ctx.LessonSession.computeRankMap([
    { id: 10, score: -5 },
    { id: 11, score: 0 },
    { id: 12, score: -5 },
  ]);
  assert.equal(negativeRanks.get(11), 1);
  assert.equal(negativeRanks.get(10), 2);
  assert.equal(negativeRanks.get(12), 2);
});

test("LessonSession tracks score gains, item uses, item score deltas, rounds, and summarizes all 4 awards", () => {
  const ctx = loadScripts(["src/domain/competition/lesson-session.js"]);
  const { LessonSession } = ctx;
  const startTime = 1764000000000;
  const state = {
    groups: createSampleGroups(),
    lessonSession: null,
  };

  assert.equal(LessonSession.isActive(state), false);

  // Recorders are safe no-ops before class starts
  LessonSession.recordScoreChanges(state, new Map([[1, 30]]));
  LessonSession.recordItemUse(state, state.groups[0], "mushroom");
  LessonSession.recordItemScoreDelta(state, state.groups[0], 10);
  LessonSession.recordRoundCompleted(state);
  assert.equal(state.lessonSession, null);

  state.lessonSession = LessonSession.start(state, { now: startTime });
  assert.equal(LessonSession.isActive(state), true);
  assert.equal(state.lessonSession.groups["grp-delta"].startRank, 4);
  assert.equal(state.lessonSession.groups["grp-gamma"].startRank, 2);

  // Round 1: Delta rallies from 10 -> 48 (+38 positive), Gamma takes item hit -10 then +6
  const beforeR1 = new Map(state.groups.map((g) => [g.id, g.score]));
  state.groups[3].score = 48; // +38, climbs rank 4 -> 1 (+3 ranks!)
  state.groups[0].score = 42; // +2
  state.groups[1].score = 26; // -4 (negative change must NOT add to positiveScoreGained)
  LessonSession.recordScoreChanges(state, beforeR1);
  LessonSession.recordRoundCompleted(state);

  // Beta uses 3 items (2 green, 1 mushroom)
  LessonSession.recordItemUse(state, state.groups[1], "green");
  LessonSession.recordItemUse(state, state.groups[1], "green");
  LessonSession.recordItemUse(state, state.groups[1], "mushroom");
  LessonSession.recordItemUse(state, state.groups[0], "coin");

  // Gamma gets hit by -12 and boosted by +7 -> total item impact 19
  LessonSession.recordItemScoreDelta(state, state.groups[2], -12);
  LessonSession.recordItemScoreDelta(state, state.groups[2], 7);
  LessonSession.recordItemScoreDelta(state, state.groups[1], 4);

  // Round 2 completed
  LessonSession.recordRoundCompleted(state);

  const summary = LessonSession.summarize(state, {
    now: startTime + 42 * 60000,
    itemNames: {
      green: "绿龟壳",
      mushroom: "冲刺蘑菇",
      coin: "金币",
    },
  });

  assert.equal(summary.durationMinutes, 42);
  assert.equal(summary.roundsPlayed, 2);
  assert.equal(summary.totalItemsUsed, 4);
  assert.equal(summary.totalPositiveGained, 40);
  assert.equal(summary.groupCount, 4);
  assert.equal(summary.awards.length, 4);

  const byKey = Object.fromEntries(summary.awards.map((a) => [a.key, a]));

  // Award 1: mostScoreGained -> Delta (+38)
  assert.equal(byKey.mostScoreGained.hasWinner, true);
  assert.equal(byKey.mostScoreGained.value, 38);
  assert.equal(byKey.mostScoreGained.display, "+38 分");
  assert.deepEqual(
    Array.from(byKey.mostScoreGained.winners, (w) => w.name),
    ["晨露组"],
  );
  assert.match(byKey.mostScoreGained.detail, /净变化 \+38 分 · 当前 48 分/);

  // Award 2: mostItemsUsed -> Beta (3 times, top green -> 绿龟壳)
  assert.equal(byKey.mostItemsUsed.hasWinner, true);
  assert.equal(byKey.mostItemsUsed.value, 3);
  assert.equal(byKey.mostItemsUsed.display, "3 次");
  assert.deepEqual(
    Array.from(byKey.mostItemsUsed.winners, (w) => w.name),
    ["金穗组"],
  );
  assert.equal(byKey.mostItemsUsed.detail, "最常用：绿龟壳");

  // Award 3: mostItemScoreImpact -> Gamma (±19, +7 / -12)
  assert.equal(byKey.mostItemScoreImpact.hasWinner, true);
  assert.equal(byKey.mostItemScoreImpact.value, 19);
  assert.equal(byKey.mostItemScoreImpact.display, "±19 分");
  assert.deepEqual(
    Array.from(byKey.mostItemScoreImpact.winners, (w) => w.name),
    ["珊瑚组"],
  );
  assert.equal(byKey.mostItemScoreImpact.detail, "道具增益 +7 / 扣减 -12");

  // Award 4: mostRankImproved -> Delta (4 -> 1 = ↑3)
  assert.equal(byKey.mostRankImproved.hasWinner, true);
  assert.equal(byKey.mostRankImproved.value, 3);
  assert.equal(byKey.mostRankImproved.display, "↑3 名");
  assert.deepEqual(
    Array.from(byKey.mostRankImproved.winners, (w) => w.name),
    ["晨露组"],
  );
  assert.equal(byKey.mostRankImproved.detail, "第 4 名 → 第 1 名");
});

test("LessonSession.summarize handles ties, zero-activity fallbacks, direct score edits, and newly added mid-lesson groups", () => {
  const ctx = loadScripts(["src/domain/competition/lesson-session.js"]);
  const { LessonSession } = ctx;
  const startTime = 1764000000000;

  // 1. Zero-activity fallback
  const idleState = {
    groups: createSampleGroups(),
  };
  idleState.lessonSession = LessonSession.start(idleState, { now: startTime });
  const idleSummary = LessonSession.summarize(idleState, {
    now: startTime + 15000,
  });
  assert.equal(idleSummary.durationMinutes, 1);
  for (const award of idleSummary.awards) {
    assert.equal(award.hasWinner, false);
    assert.deepEqual(Array.from(award.winners), []);
    assert.equal(award.value, 0);
    assert.ok(award.emptyText.length > 0);
  }

  // 2. Ties across winners + direct score edit fallback + mid-lesson new group
  const tieState = {
    groups: [
      { id: 1, groupUid: "g1", groupNo: 1, name: "一组", color: "#19c8b9", score: 20 },
      { id: 2, groupUid: "g2", groupNo: 2, name: "二组", color: "#f5c31c", score: 10 },
      { id: 3, groupUid: "g3", groupNo: 3, name: "三组", color: "#e59266", score: 10 },
    ],
  };
  tieState.lessonSession = LessonSession.start(tieState, { now: startTime });

  // Direct score edit without recordScoreChanges -> summarize floor guarantees +15 for g2 and g3
  tieState.groups[1].score = 25;
  tieState.groups[2].score = 25;

  // Both g2 and g3 use 2 items and suffer 8 item impact
  LessonSession.recordItemUse(tieState, tieState.groups[1], "star");
  LessonSession.recordItemUse(tieState, tieState.groups[1], "star");
  LessonSession.recordItemUse(tieState, tieState.groups[2], "red");
  LessonSession.recordItemUse(tieState, tieState.groups[2], "red");
  LessonSession.recordItemScoreDelta(tieState, tieState.groups[1], 8);
  LessonSession.recordItemScoreDelta(tieState, tieState.groups[2], -8);

  // Add a brand new group mid-lesson and rename group 1
  tieState.groups[0].name = "先锋一组";
  tieState.groups.push({
    id: 4,
    groupUid: "g4",
    groupNo: 4,
    name: "新加入组",
    color: "#889df0",
    score: 5,
  });

  const tieSummary = LessonSession.summarize(tieState, {
    now: startTime + 10 * 60000,
    itemNames: { star: "无敌星", red: "红龟壳" },
  });
  const byKey = Object.fromEntries(tieSummary.awards.map((a) => [a.key, a]));

  assert.equal(tieSummary.groupCount, 4);
  assert.equal(
    tieSummary.rows.find((r) => r.groupUid === "g1").name,
    "先锋一组",
  );
  assert.equal(
    tieSummary.rows.find((r) => r.groupUid === "g4").netDelta,
    0,
  );
  assert.deepEqual(
    Array.from(byKey.mostScoreGained.winners, (w) => w.groupUid),
    ["g2", "g3"],
  );
  assert.deepEqual(
    Array.from(byKey.mostItemsUsed.winners, (w) => w.groupUid),
    ["g2", "g3"],
  );
  assert.deepEqual(
    Array.from(byKey.mostItemScoreImpact.winners, (w) => w.groupUid),
    ["g2", "g3"],
  );
  // Both g2 and g3 moved from rank 2 to tied rank 1 -> rankGain = 1
  assert.deepEqual(
    Array.from(byKey.mostRankImproved.winners, (w) => w.groupUid),
    ["g2", "g3"],
  );
});

test("LessonSession.normalize round-trips persisted unfinished lessons after force-close and rejects inactive payloads", () => {
  const ctx = loadScripts(["src/domain/competition/lesson-session.js"]);
  const { LessonSession } = ctx;

  assert.equal(LessonSession.normalize(null), null);
  assert.equal(LessonSession.normalize({}), null);
  assert.equal(LessonSession.normalize({ active: false }), null);

  const state = { groups: createSampleGroups() };
  state.lessonSession = LessonSession.start(state, { now: 1764000000000 });
  LessonSession.recordItemUse(state, state.groups[0], "bomb");
  LessonSession.recordItemScoreDelta(state, state.groups[1], -6);
  LessonSession.recordRoundCompleted(state);

  const persistedJson = JSON.stringify(state.lessonSession);
  const reloadedGroups = [
    ...createSampleGroups(),
    {
      id: 5,
      groupUid: "grp-echo",
      groupNo: 5,
      name: "新芽组",
      color: "#b77dee",
      score: 15,
    },
  ];
  const rawParsed = JSON.parse(persistedJson);
  const normalized = LessonSession.normalize(rawParsed, reloadedGroups);

  assert.equal(normalized.active, true);
  assert.equal(normalized.lessonId, state.lessonSession.lessonId);
  assert.equal(normalized.roundsPlayed, 1);
  assert.equal(normalized.groups["grp-alpha"].itemsUsed, 1);
  assert.equal(normalized.groups["grp-alpha"].itemCounts.bomb, 1);
  assert.equal(normalized.groups["grp-beta"].itemScoreImpact, 6);
  assert.equal(normalized.groups["grp-beta"].itemScoreLoss, 6);
  assert.ok(normalized.groups["grp-echo"]);
  assert.equal(normalized.groups["grp-echo"].startScore, 15);

  // Mutating normalized must not mutate rawParsed
  normalized.groups["grp-alpha"].itemsUsed = 99;
  assert.equal(rawParsed.groups["grp-alpha"].itemsUsed, 1);
});

test("AnswerCommands blocks answering in Pre-Class state and unlocks once LessonSession starts", async () => {
  const toasts = [];
  const ctx = loadScripts(
    [
      "src/domain/competition/lesson-session.js",
      "src/domain/competition/effects.js",
      "src/application/answer-commands.js",
    ],
    {
      state: {
        seasonId: "season-1",
        roundActive: true,
        evaluated: false,
        correctAns: "",
        lessonSession: null,
        groups: [
          {
            id: 1,
            groupUid: "g1",
            name: "一组",
            score: 20,
            selectedOpt: "",
            allIn: false,
            itemUsedThisRound: false,
          },
        ],
      },
      bgmEngine: { state: "THINKING" },
      Reliability: { onDefenseInvalidation: () => {} },
      ClassroomWriteBarrier: { allow: () => true },
      classroomCommands: { whenIdle: async () => ({ ok: true }) },
      programConfirm: async () => true,
      playSound: () => {},
      showToast: (msg) => toasts.push(msg),
      checkAllInRatio: () => false,
      bgmTransitionThinkingToBattle: () => {},
      bgmTransitionBattleToThinking: () => {},
      runClassroomCommand: (_desc, fn) => fn(),
    },
    ["AnswerCommands"],
  );

  // Pre-Class: all 5 answer operations must be blocked
  assert.equal(ctx.AnswerCommands.select(1, "A"), false);
  assert.equal(ctx.AnswerCommands.toggleAllIn(1), false);
  assert.equal(ctx.AnswerCommands.batchSelect("B"), false);
  assert.equal(ctx.AnswerCommands.batchToggleAllIn(), false);
  assert.equal(await ctx.AnswerCommands.correct("A"), false);
  assert.equal(ctx.state.groups[0].selectedOpt, "");
  assert.equal(ctx.state.groups[0].allIn, false);
  assert.equal(ctx.state.correctAns, "");
  assert.equal(toasts.length, 5);
  assert.ok(toasts.every((t) => t.includes("课前准备")));

  // Start lesson session -> operations succeed
  ctx.state.lessonSession = ctx.LessonSession.start(ctx.state);
  assert.equal(ctx.AnswerCommands.select(1, "A"), true);
  assert.equal(ctx.state.groups[0].selectedOpt, "A");
  assert.equal(ctx.AnswerCommands.batchToggleAllIn(), true);
  assert.equal(ctx.state.groups[0].allIn, true);
  assert.equal(await ctx.AnswerCommands.correct("A"), true);
  assert.equal(ctx.state.correctAns, "A");
});

test("round-actions transport handlers transition Pre-Class -> In-Class -> End-Class honor flow cleanly", async () => {
  const events = [];
  const toasts = [];
  let startRoundCalls = 0;
  let forceEndCalls = 0;
  let bgmStopped = 0;
  let modalPayload = null;
  let renderCalls = 0;

  const ctx = loadScripts(
    [
      "src/domain/competition/lesson-session.js",
      "src/runtime/competition/round-actions.js",
    ],
    {
      state: {
        roundActive: false,
        evaluated: false,
        correctAns: "",
        lessonSession: null,
        groups: createSampleGroups(),
      },
      ITEM_DEFS: { coin: { name: "金币" } },
      isStartingRound: false,
      isSwitchingRound: false,
      Reliability: { invalidateDefenseDecisions: () => {} },
      RoundSettlement: {
        captureRoundToken: () => "tok",
        isRoundTokenCurrent: () => true,
        start: async () => {
          startRoundCalls++;
          ctx.state.roundActive = true;
          ctx.state.evaluated = false;
          return true;
        },
        forceEnd: async () => {
          forceEndCalls++;
          ctx.state.evaluated = true;
          return true;
        },
      },
      getAudioContext: async () => ({}),
      dbInitPromise: Promise.resolve(),
      db: null,
      document: { getElementById: () => null },
      dispatchEvent: (ev) => events.push(ev.type),
      bgmStopAll: () => {
        bgmStopped++;
      },
      showToast: (msg) => toasts.push(msg),
      renderAll: () => {
        renderCalls++;
      },
      runClassroomCommand: (_desc, fn) => fn(),
      classroomCommands: { whenIdle: async () => ({ ok: true }) },
      LessonHonorModal: {
        show: (summary, callbacks) => {
          modalPayload = { summary, callbacks };
          return true;
        },
      },
    },
  );

  // Next round in Pre-Class is blocked
  assert.equal(await ctx.handleTransportNextRound(), false);
  assert.ok(toasts.at(-1).includes("开始上课"));

  // Play in Pre-Class starts class session + first round
  assert.equal(await ctx.handleTransportPlayStop(), true);
  assert.equal(ctx.LessonSession.isActive(ctx.state), true);
  assert.equal(startRoundCalls, 1);
  assert.equal(ctx.state.roundActive, true);
  assert.ok(events.includes("godpower:lesson-changed"));

  // Play/Stop during active round triggers forceEndRound
  assert.equal(await ctx.handleTransportPlayStop(), true);
  assert.equal(forceEndCalls, 1);
  assert.equal(ctx.state.evaluated, true);

  // Play/Stop after evaluated tells user to use Next
  assert.equal(await ctx.handleTransportPlayStop(), false);
  assert.ok(toasts.at(-1).includes("下一题"));

  // End class opens modal without ending until confirmed
  assert.equal(await ctx.endClassSession(), true);
  assert.ok(bgmStopped >= 1);
  assert.ok(modalPayload);
  assert.equal(ctx.LessonSession.isActive(ctx.state), true);

  // Cancel resume keeps session active
  modalPayload.callbacks.onCancelResume();
  assert.equal(ctx.LessonSession.isActive(ctx.state), true);

  // Confirm end resets session and returns to Pre-Class
  assert.equal(await modalPayload.callbacks.onConfirmEnd(), true);
  assert.equal(ctx.LessonSession.isActive(ctx.state), false);
  assert.equal(ctx.state.roundActive, false);
  assert.equal(ctx.state.evaluated, false);
  assert.ok(renderCalls >= 2);
});

test("RoundItemEffects.settle records star/burn item score deltas and increments roundsPlayed", () => {
  const state = {
    groups: [
      {
        id: 1,
        groupUid: "g1",
        name: "星辰组",
        color: "#19c8b9",
        score: 20, // base settled wrong: stayed 20
        itemStats: { correct: 0, wrong: 0 },
        itemEffect: { type: "star", roundsLeft: 2 },
        competitionEffects: {},
        inventory: [],
      },
      {
        id: 2,
        groupUid: "g2",
        name: "烈焰组",
        color: "#e59266",
        score: 22, // base settled correct (+2)
        itemStats: { correct: 0, wrong: 0 },
        itemEffect: null,
        competitionEffects: { burn: { remaining: 2 } },
        inventory: [],
      },
    ],
    lessonSession: null,
  };

  const ctx = loadScripts(
    [
      "src/domain/competition/lesson-session.js",
      "src/domain/competition/effects.js",
      "src/items/round-effects.js",
    ],
    {
      state,
      eligibleForItems: () => true,
      detectOvertakePunish: () => {},
      PowerRound: { calculate: () => [] },
      ItemRoundUse: { reset: () => {} },
      showToast: () => {},
    },
    ["RoundItemEffects"],
  );

  state.lessonSession = ctx.LessonSession.start(state);

  // Group 1 answered correctly (+2 base -> score 22) with star (star adds extra boost via CompetitionEffects.answer)
  state.groups[0].score = 22;
  ctx.RoundItemEffects.settle({
    rankingsBefore: [1, 2],
    groupsBefore: [
      { id: 1, score: 20 },
      { id: 2, score: 20 },
    ],
    answersBefore: [
      { id: 1, answered: true, correct: true, allIn: false, scoreBefore: 20 },
      { id: 2, answered: true, correct: true, allIn: false, scoreBefore: 20 },
    ],
  });

  assert.equal(state.lessonSession.roundsPlayed, 1);
  // Star grants extra positive delta beyond base +2 -> recorded in itemScoreGain
  assert.ok(state.lessonSession.groups["g1"].itemScoreGain > 0);
  // Burn subtracts 1..3 from g2 -> recorded in itemScoreLoss and itemScoreImpact
  const burnLoss = state.lessonSession.groups["g2"].itemScoreLoss;
  assert.ok(burnLoss >= 1 && burnLoss <= 3, `unexpected burnLoss=${burnLoss}`);
  assert.equal(state.lessonSession.groups["g2"].itemScoreImpact, burnLoss);
});
