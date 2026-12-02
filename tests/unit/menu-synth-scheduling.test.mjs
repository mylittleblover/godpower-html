import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

test("menu-synthesis.js and menu-patterns.js contain no built-in placeholder BGM synthesis", () => {
  const synthesisSrc = readFileSync(
    "src/runtime/audio/menu-synthesis.js",
    "utf8",
  );
  const patternsSrc = readFileSync(
    "src/runtime/audio/menu-patterns.js",
    "utf8",
  );

  for (const forbidden of [
    "makeSynthMenuBuffer",
    "OfflineAudioContext",
    "buildMenuPattern",
    "midiToFreq",
    "getNoiseBuffer",
  ]) {
    assert.equal(
      synthesisSrc.includes(forbidden),
      false,
      `menu-synthesis.js must not reference ${forbidden}`,
    );
    assert.equal(
      patternsSrc.includes(forbidden),
      false,
      `menu-patterns.js must not reference ${forbidden}`,
    );
  }
});

test("menuLoadBuffer returns null when no uploaded track exists in IndexedDB", async () => {
  const ctx = {
    menuCfg: {
      enabled: true,
      bpm: 130,
      loopStartBeat: 1,
      loopEndBeat: 33,
      gainTrims: { welcome_1: 1 },
    },
    audioCtx: { sampleRate: 44100 },
    menuBgm: { buffers: {}, uploadedKeys: new Set() },
    db: {
      transaction: () => ({
        objectStore: () => ({
          get: () => {
            const req = {};
            queueMicrotask(() => {
              req.result = null;
              req.onsuccess();
            });
            return req;
          },
        }),
      }),
    },
    console,
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(
    readFileSync("src/runtime/audio/menu-transport.js", "utf8"),
    ctx,
  );

  assert.equal(await ctx.menuLoadBuffer("welcome_1"), null);
  assert.equal(ctx.menuBgm.uploadedKeys.size, 0);
  assert.equal(Object.keys(ctx.menuBgm.buffers).length, 0);
});

test("menuStartOrSwitch is blocked while intro is active and plays uploaded track after unlock", async () => {
  let unlockCalls = 0;
  let startedCount = 0;
  const introClasses = new Set(["active"]);
  const bodyClasses = new Set(["gp-intro-active"]);
  const introEl = {
    hidden: false,
    classList: {
      contains: (c) => introClasses.has(c),
      add: (c) => introClasses.add(c),
      remove: (c) => introClasses.delete(c),
    },
  };
  const uploadedBuf = { duration: 12, sampleRate: 44100 };

  const makeAudioParam = () => ({
    cancelScheduledValues() {},
    setValueAtTime() {},
    linearRampToValueAtTime() {},
  });

  const ctx = {
    window: { __gpIntroUnlocked: false },
    document: {
      body: {
        classList: {
          contains: (c) => bodyClasses.has(c),
          add: (c) => bodyClasses.add(c),
          remove: (c) => bodyClasses.delete(c),
        },
      },
      getElementById: (id) => (id === "gpIntro" ? introEl : null),
    },
    currentView: "welcome",
    bgmEngine: { state: "IDLE" },
    MENU_FADE_SEC: 0.5,
    menuCfg: {
      enabled: true,
      bpm: 130,
      loopStartBeat: 1,
      loopEndBeat: 33,
      gainTrims: { welcome_1: 1 },
    },
    menuBgm: {
      active: false,
      currentKey: null,
      pendingKey: null,
      buffers: {},
      uploadedKeys: new Set(),
      outGain: {},
      voices: [],
      origin: 0,
      pausedPos: null,
      pausedAt: 0,
      opToken: 0,
    },
    audioCtx: {
      sampleRate: 44100,
      currentTime: 2,
      decodeAudioData: async () => uploadedBuf,
      createBufferSource: () => ({
        connect() {},
        disconnect() {},
        start() {
          startedCount++;
        },
        stop() {},
      }),
      createGain: () => ({
        gain: makeAudioParam(),
        connect() {},
        disconnect() {},
      }),
    },
    db: {
      transaction: () => ({
        objectStore: () => ({
          get: () => {
            const req = {};
            queueMicrotask(() => {
              req.result = { arrayBuffer: new ArrayBuffer(16) };
              req.onsuccess();
            });
            return req;
          },
        }),
      }),
    },
    ensureAudioUnlocked: async () => {
      unlockCalls++;
    },
    menuEnsureGraph: () => true,
    normalizeWelcomeLoopBuffer: (_, buf) => buf,
    menuLoopSpan: () => ({ startSec: 0, endSec: 12 }),
    console,
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(
    readFileSync("src/runtime/audio/menu-transport.js", "utf8"),
    ctx,
  );

  // Blocked while intro is active and __gpIntroUnlocked === false
  assert.equal(ctx.isIntroBlockingBgm(), true);
  assert.equal(ctx.isMenuPlaybackSuppressed(), true);
  ctx.menuStartOrSwitch("welcome_1");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(unlockCalls, 0);
  assert.equal(startedCount, 0);
  assert.equal(ctx.menuBgm.active, false);

  // Still blocked if __gpIntroUnlocked is true while #gpIntro is visible and not departing
  ctx.window.__gpIntroUnlocked = true;
  bodyClasses.delete("gp-intro-active");
  assert.equal(ctx.isIntroBlockingBgm(), true);
  ctx.menuStartOrSwitch("welcome_1");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(unlockCalls, 0);
  assert.equal(startedCount, 0);

  // Unblocked once __gpIntroUnlocked === true and #gpIntro is hidden
  introEl.hidden = true;
  assert.equal(ctx.isIntroBlockingBgm(), false);
  assert.equal(ctx.isMenuPlaybackSuppressed(), false);
  ctx.menuStartOrSwitch("welcome_1");
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(unlockCalls, 1);
  assert.equal(startedCount, 1);
  assert.equal(ctx.menuBgm.active, true);
  assert.equal(ctx.menuBgm.currentKey, "welcome_1");
});
