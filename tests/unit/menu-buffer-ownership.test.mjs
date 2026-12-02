import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const TRANSPORT_SOURCE = readFileSync(
  "src/runtime/audio/menu-transport.js",
  "utf8",
);

function makeUploadedDb(store = new Map(), onRead = () => {}) {
  return {
    transaction: () => ({
      objectStore: () => ({
        get: (storageKey) => {
          onRead(storageKey);
          const req = {};
          queueMicrotask(() => {
            const ab = store.get(storageKey) || null;
            req.result = ab ? { arrayBuffer: ab } : null;
            req.onsuccess();
          });
          return req;
        },
      }),
    }),
  };
}

test("menuLoadBuffer returns null and stays silent when no uploaded audio exists in IndexedDB", async () => {
  const ctxNoDb = {
    menuCfg: { bpm: 120, loopStartBeat: 1, loopEndBeat: 33, gainTrims: {} },
    audioCtx: { sampleRate: 44100 },
    menuBgm: {
      buffers: { welcome_1: { duration: 4 } },
      uploadedKeys: new Set(["welcome_1"]),
    },
    db: null,
    console,
  };
  ctxNoDb.globalThis = ctxNoDb;
  vm.runInNewContext(TRANSPORT_SOURCE, ctxNoDb);
  assert.equal(await ctxNoDb.menuLoadBuffer("welcome_1"), null);
  assert.equal(ctxNoDb.menuBgm.buffers.welcome_1, undefined);
  assert.equal(ctxNoDb.menuBgm.uploadedKeys.has("welcome_1"), false);

  let reads = 0;
  let decodes = 0;
  const ctxEmptyDb = {
    menuCfg: { bpm: 120, loopStartBeat: 1, loopEndBeat: 33, gainTrims: {} },
    audioCtx: {
      sampleRate: 44100,
      decodeAudioData: async () => {
        decodes++;
        return { duration: 8 };
      },
    },
    menuBgm: { buffers: {}, uploadedKeys: new Set() },
    normalizeWelcomeLoopBuffer: (_, buf) => buf,
    db: makeUploadedDb(new Map(), () => reads++),
    console,
  };
  ctxEmptyDb.globalThis = ctxEmptyDb;
  vm.runInNewContext(TRANSPORT_SOURCE, ctxEmptyDb);
  assert.equal(await ctxEmptyDb.menuLoadBuffer("welcome_1"), null);
  assert.equal(reads, 1);
  assert.equal(decodes, 0);
  assert.equal(ctxEmptyDb.menuBgm.uploadedKeys.has("welcome_1"), false);
});

test("same-config menu requests share one IndexedDB read and decode and cache the uploaded buffer", async () => {
  let reads = 0;
  let decodes = 0;
  const uploaded = { duration: 8, sampleRate: 44100 };
  const store = new Map([["bgm_menu_welcome_1", new ArrayBuffer(8)]]);
  const ctx = {
    menuCfg: { bpm: 120, loopStartBeat: 1, loopEndBeat: 33, gainTrims: {} },
    audioCtx: {
      sampleRate: 44100,
      decodeAudioData: async () => {
        decodes++;
        return uploaded;
      },
    },
    menuBgm: { buffers: {}, uploadedKeys: new Set() },
    normalizeWelcomeLoopBuffer: (_, buf) => buf,
    db: makeUploadedDb(store, () => reads++),
    console,
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(TRANSPORT_SOURCE, ctx);
  const [a, b] = await Promise.all([
    ctx.menuLoadBuffer("welcome_1"),
    ctx.menuLoadBuffer("welcome_1"),
  ]);
  assert.equal(a, uploaded);
  assert.equal(b, uploaded);
  assert.equal(reads, 1);
  assert.equal(decodes, 1);
  assert.ok(ctx.menuBgm.uploadedKeys.has("welcome_1"));
  assert.equal(await ctx.menuLoadBuffer("welcome_1"), uploaded);
  assert.equal(reads, 1);
  assert.equal(decodes, 1);
});

test("uploaded menu decode superseded by a tempo change cannot replace the newer buffer", async () => {
  const jobs = [];
  const store = new Map([["bgm_menu_welcome_1", new ArrayBuffer(8)]]);
  const ctx = {
    menuCfg: { bpm: 120, loopStartBeat: 1, loopEndBeat: 33, gainTrims: {} },
    audioCtx: {
      sampleRate: 44100,
      decodeAudioData: () => new Promise((resolve) => jobs.push(resolve)),
    },
    menuBgm: { buffers: {}, uploadedKeys: new Set() },
    normalizeWelcomeLoopBuffer: (_, buf) => buf,
    db: makeUploadedDb(store),
    console,
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(TRANSPORT_SOURCE, ctx);
  const a = ctx.menuLoadBuffer("welcome_1");
  await new Promise((resolve) => setImmediate(resolve));
  ctx.menuCfg.bpm = 140;
  const b = ctx.menuLoadBuffer("welcome_1");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(jobs.length, 2, "new timing needs its own uploaded decode job");
  const freshBuf = { duration: 10, tag: "new" };
  const staleBuf = { duration: 10, tag: "old" };
  jobs[1](freshBuf);
  assert.equal(await b, freshBuf);
  jobs[0](staleBuf);
  assert.equal(await a, null);
  assert.equal(ctx.menuBgm.buffers.welcome_1, freshBuf);
});

test("live menu volume trims do not re-decode an already loaded uploaded buffer", async () => {
  let decodes = 0;
  const buffer = { duration: 8, sampleRate: 44100 };
  const store = new Map([["bgm_menu_welcome_1", new ArrayBuffer(8)]]);
  const ctx = {
    menuCfg: {
      bpm: 120,
      loopStartBeat: 1,
      loopEndBeat: 33,
      gainTrims: { welcome_1: 1 },
    },
    audioCtx: {
      sampleRate: 44100,
      decodeAudioData: async () => {
        decodes++;
        return buffer;
      },
    },
    menuBgm: { buffers: {}, uploadedKeys: new Set() },
    normalizeWelcomeLoopBuffer: (_, buf) => buf,
    db: makeUploadedDb(store),
    console,
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(TRANSPORT_SOURCE, ctx);
  assert.equal(await ctx.menuLoadBuffer("welcome_1"), buffer);
  ctx.menuCfg.gainTrims.welcome_1 = 0.5;
  assert.equal(await ctx.menuLoadBuffer("welcome_1"), buffer);
  assert.equal(decodes, 1);
});

test("a sole pending uploaded menu request restarts with the latest tempo instead of going silent", async () => {
  const jobs = [];
  const store = new Map([["bgm_menu_welcome_1", new ArrayBuffer(8)]]);
  const ctx = {
    menuCfg: { bpm: 120, loopStartBeat: 1, loopEndBeat: 33, gainTrims: {} },
    audioCtx: {
      sampleRate: 44100,
      decodeAudioData: () => new Promise((resolve) => jobs.push(resolve)),
    },
    menuBgm: { buffers: {}, uploadedKeys: new Set() },
    normalizeWelcomeLoopBuffer: (_, buf) => buf,
    db: makeUploadedDb(store),
    console,
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(TRANSPORT_SOURCE, ctx);
  const result = ctx.menuLoadBuffer("welcome_1");
  await new Promise((resolve) => setImmediate(resolve));
  ctx.menuCfg.bpm = 130;
  jobs[0]({ duration: 8, tag: "obsolete" });
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(jobs.length, 2);
  const latest = { duration: 8, tag: "latest" };
  jobs[1](latest);
  assert.equal(await result, latest);
  assert.equal(ctx.menuBgm.buffers.welcome_1, latest);
});

test("debounced tempo restart reuses the latest already prepared uploaded buffer", async () => {
  let decodes = 0;
  let scheduled;
  const store = new Map([["bgm_menu_welcome_1", new ArrayBuffer(8)]]);
  const ctx = {
    menuCfg: { bpm: 120, loopStartBeat: 1, loopEndBeat: 33, gainTrims: {} },
    audioCtx: {
      sampleRate: 44100,
      currentTime: 1,
      decodeAudioData: async () => ({ duration: ++decodes }),
    },
    menuBgm: {
      buffers: {},
      uploadedKeys: new Set(),
      active: true,
      currentKey: "welcome_1",
      voices: [],
    },
    normalizeWelcomeLoopBuffer: (_, buf) => buf,
    db: makeUploadedDb(store),
    setTimeout: (fn) => {
      scheduled = fn;
      return 1;
    },
    clearTimeout() {},
    console,
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(TRANSPORT_SOURCE, ctx);
  ctx.menuSpawnVoice = () => ({});
  ctx.menuVoiceRamp = () => {};
  ctx.MENU_FADE_SEC = 0.1;
  await ctx.menuLoadBuffer("welcome_1");
  ctx.menuCfg.bpm = 140;
  await ctx.menuLoadBuffer("welcome_1");
  ctx.menuScheduleReload();
  await scheduled();
  assert.equal(
    decodes,
    2,
    "tempo restart must not decode the same latest uploaded buffer twice",
  );
});
