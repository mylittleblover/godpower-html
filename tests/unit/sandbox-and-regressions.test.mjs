import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import crypto from "node:crypto";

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
    crypto: crypto.webcrypto,
    TextEncoder,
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

test("SaveMigration.toLegacy preserves randomEventConfig and randomEvents even when rootOrder predates them", async () => {
  const ctx = loadScripts([
    "src/domain/identity.js",
    "src/domain/save-document.js",
    "src/application/save-migration.js",
  ]);
  const legacy = {
    groups: [
      { id: 1, groupNo: 1, name: "第一组", score: 10, members: ["1 张三"] },
    ],
    roundActive: false,
    evaluated: false,
    correctAns: "",
    saveAllIn: false,
    resizerEnabled: false,
    columnMode: "single",
    masterVolume: 0.8,
  };
  const preview = await ctx.SaveMigration.preview({
    rawText: JSON.stringify(legacy),
    name: "测试班",
  });
  const doc = preview.documents[0];
  doc.match.extensions.randomEventConfig = {
    enabled: true,
    minInterval: 2,
    maxInterval: 5,
    weights: { bonus: 3, chaos: 1 },
  };
  doc.match.extensions.randomEvents = {
    roundsUntilNext: 4,
    activeEvent: null,
    history: [],
  };
  const roundTripped = JSON.parse(JSON.stringify(ctx.SaveMigration.toLegacy(doc)));
  assert.deepEqual(roundTripped.randomEventConfig, {
    enabled: true,
    minInterval: 2,
    maxInterval: 5,
    weights: { bonus: 3, chaos: 1 },
  });
  assert.deepEqual(roundTripped.randomEvents, {
    roundsUntilNext: 4,
    activeEvent: null,
    history: [],
  });
});

test("ClassroomWriteBarrier allows transfer-owned import while blocking unrelated writes during active transfer", () => {
  const toasts = [];
  const ctx = loadScripts(
    ["src/application/write-barrier.js"],
    {
      SaveTransferProgress: { isActive: () => true },
      showToast: (msg) => toasts.push(msg),
    },
    ["ClassroomWriteBarrier"],
  );
  assert.equal(ctx.ClassroomWriteBarrier.allow(), false);
  assert.equal(
    ctx.ClassroomWriteBarrier.allow({ allowActiveTransfer: true }),
    true,
  );
  assert.equal(toasts.length, 1);
});

test("ClassroomSandbox isolates state, history, archives, and localStorage and restores everything verbatim on exit", async () => {
  const storageBacking = new Map([
    ["politics_state_v2", '{"saved":true}'],
    ["godpower_random_event_cfg_v1", '{"minInterval":4,"maxInterval":7}'],
  ]);
  const localStorage = {
    get length() {
      return storageBacking.size;
    },
    key: (i) => [...storageBacking.keys()][i] ?? null,
    getItem: (k) => (storageBacking.has(k) ? storageBacking.get(k) : null),
    setItem: (k, v) => storageBacking.set(k, String(v)),
    removeItem: (k) => storageBacking.delete(k),
  };
  let renderCount = 0;
  const ctx = loadScripts(["src/application/sandbox-mode.js"], {
    localStorage,
    document: { body: { dataset: {} } },
    addEventListener: () => {},
    dispatchEvent: () => {},
    showToast: () => {},
    renderAll: () => {
      renderCount++;
    },
    renderHistoryList: () => {},
    renderSettlementHistoryList: () => {},
    syncSettingsControls: () => {},
    updatePickerPoolUI: () => {},
    switchView: () => {},
    SaveManager: {
      activeName: () => "高一1班正式档",
      whenIdle: async () => {},
    },
    state: {
      isLocked: true,
      groups: [
        { id: 1, name: "第一组", score: 25, inventory: [] },
        { id: 2, name: "第二组", score: 15, inventory: [] },
      ],
      randomEventConfig: { enabled: true, minInterval: 4, maxInterval: 7 },
    },
    historyStack: [{ desc: "正式记录", time: "09:00:00" }],
    getSettlementHistory: () => [{ id: "arch-1", title: "第一届" }],
  });

  const entered = await ctx.ClassroomSandbox.enter({ switchToBattle: false });
  assert.equal(entered.ok, true);
  assert.equal(ctx.ClassroomSandbox.isActive(), true);
  assert.equal(ctx.state.isLocked, false);
  assert.equal(ctx.state.groups[0].score, 25);

  // Mutate everything freely inside sandbox
  ctx.state.groups[0].score = 999;
  ctx.state.groups[0].inventory.push({ key: "star", charges: 1 });
  ctx.historyStack.push({ desc: "沙盒记录", time: "10:00:00" });
  ctx.ClassroomSandbox.appendArchive({ id: "arch-sb", title: "沙盒归档" });
  localStorage.setItem("godpower_sandbox_pollute", "bad");
  localStorage.setItem("godpower_random_event_cfg_v1", '{"minInterval":1}');
  assert.equal(ctx.ClassroomSandbox.archivesView().length, 2);

  // Reset sandbox back to entry snapshot
  const resetOk = await ctx.ClassroomSandbox.reset();
  assert.equal(resetOk.ok, true);
  assert.equal(ctx.state.groups[0].score, 25);
  assert.equal(ctx.state.groups[0].inventory.length, 0);
  assert.equal(ctx.historyStack.length, 1);
  assert.equal(ctx.ClassroomSandbox.archivesView().length, 1);

  // Mutate again and exit sandbox -> main save must be 100% untouched
  ctx.state.groups[1].score = -500;
  localStorage.setItem("politics_state_v2", '{"corrupted":true}');
  const exited = await ctx.ClassroomSandbox.exit();
  assert.equal(exited.ok, true);
  assert.equal(ctx.ClassroomSandbox.isActive(), false);
  assert.equal(ctx.state.isLocked, true);
  assert.equal(ctx.state.groups[0].score, 25);
  assert.equal(ctx.state.groups[1].score, 15);
  assert.equal(ctx.historyStack.length, 1);
  assert.equal(ctx.historyStack[0].desc, "正式记录");
  assert.equal(localStorage.getItem("politics_state_v2"), '{"saved":true}');
  assert.equal(
    localStorage.getItem("godpower_random_event_cfg_v1"),
    '{"minInterval":4,"maxInterval":7}',
  );
  assert.equal(localStorage.getItem("godpower_sandbox_pollute"), null);
  assert.ok(renderCount >= 3);
});

test("AnswerCommands.batchToggleAllIn toggles ON and cleanly OFF even when ineligible groups exist", () => {
  const toasts = [];
  const ctx = loadScripts(
    [
      "src/domain/competition/effects.js",
      "src/application/answer-commands.js",
    ],
    {
      state: {
        roundActive: true,
        evaluated: false,
        groups: [
          {
            id: 1,
            name: "一组",
            score: 10,
            allIn: false,
            itemUsedThisRound: false,
          },
          {
            id: 2,
            name: "二组",
            score: 0,
            allIn: false,
            itemUsedThisRound: false,
          },
          {
            id: 3,
            name: "三组",
            score: 20,
            allIn: false,
            itemUsedThisRound: false,
            competitionEffects: { freeze: { remaining: 2 } },
          },
          {
            id: 4,
            name: "四组",
            score: 30,
            allIn: false,
            itemUsedThisRound: true,
          },
        ],
      },
      bgmEngine: { state: "THINKING" },
      Reliability: { onDefenseInvalidation: () => {} },
      playSound: () => {},
      showToast: (m) => toasts.push(m),
      checkAllInRatio: () => false,
      bgmTransitionThinkingToBattle: () => {},
      bgmTransitionBattleToThinking: () => {},
      runClassroomCommand: (_desc, fn) => fn(),
    },
    ["AnswerCommands"],
  );

  // First click turns ON only eligible group 1
  assert.equal(ctx.AnswerCommands.batchToggleAllIn(), true);
  assert.deepEqual(
    ctx.state.groups.map((g) => g.allIn),
    [true, false, false, false],
  );
  // Second click MUST turn OFF group 1 (previously stuck ON when groups 2/3/4 were ineligible)
  assert.equal(ctx.AnswerCommands.batchToggleAllIn(), true);
  assert.deepEqual(
    ctx.state.groups.map((g) => g.allIn),
    [false, false, false, false],
  );
  assert.equal(toasts.at(-1), "已取消");
});
