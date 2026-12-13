import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function loadHonors() {
  const ctx = vm.createContext({ globalThis: {} });
  ctx.globalThis = ctx;
  vm.runInContext(
    readFileSync("src/domain/competition/settlement-honors.js", "utf8"),
    ctx,
  );
  return ctx.SettlementHonors;
}

test("SettlementHonors exposes 26 distinct curated honor titles across 6 categories", () => {
  const api = loadHonors();
  assert.equal(api.CATALOG.length, 26);
  assert.equal(new Set(api.CATALOG.map((c) => c.id)).size, 26);
  assert.equal(new Set(api.CATALOG.map((c) => c.title)).size, 26);
  assert.equal(new Set(api.CATALOG.map((c) => c.category)).size, 6);
});

test("assign gives all 16 groups unique non-repeating honor titles backed by real season metrics", () => {
  const api = loadHonors();
  const sortedGroups = Array.from({ length: 16 }, (_, idx) => ({
    id: idx + 1,
    groupUid: `grp_${idx + 1}`,
    groupNo: idx + 1,
    name: `第 ${idx + 1} 组`,
    color: "#19c8b9",
    members: ["甲", "乙"],
    score: 100 - idx * 5,
    inventory: idx === 7 ? [{ key: "star" }, { key: "coin" }, { key: "red" }] : [],
    itemStats: {
      correct: idx === 3 ? 10 : Math.max(0, 8 - Math.floor(idx / 2)),
      wrong: idx === 9 ? 7 : idx % 3,
      used: idx === 5 ? 9 : idx % 4,
    },
  }));
  const ledger = {
    groups: {
      grp_4: { seasonProgress: { answered: 10, correct: 10, correctStreak: 6, answeredStreak: 10 } },
      grp_6: { seasonCounters: { ITEM_USED: 9, ITEM_HIT: 5 }, itemDiscovery: ["red", "star", "coin", "boo", "bomb"] },
      grp_7: { seasonCounters: { DEFENSE_RESOLVED: 4 } },
      grp_11: { competitionStats: { wasLastInSeason: true, allInStreakSeason: 3, positiveGainSeason: 24 } },
    },
  };
  const itemGlobal = {
    handRaiseHistory: [{ groupId: 12 }, { groupId: 12 }, { groupId: 12 }],
    pickerHistory: [{ groupId: 13 }, { groupId: 13 }, { groupId: 13 }],
  };

  const result = api.assign({ sortedGroups, ledger, itemGlobal, historyStack: [] });
  assert.equal(result.assignments.length, 16);
  assert.equal(result.uniqueTitleCount, 16, "All 16 groups must receive distinct honor titles");
  assert.equal(result.assignments[0].category, "peak");
  assert.equal(result.assignments[0].title, "封神至尊");
  assert.ok(result.assignments.every((a) => a.title && a.reason && a.subtitle));
});

test("champion gets clutch or repeat title when matching real conditions", () => {
  const api = loadHonors();
  const close = api.assign({
    sortedGroups: [
      { id: 1, groupUid: "g1", name: "一鸣惊人", score: 52, itemStats: {} },
      { id: 2, groupUid: "g2", name: "紧追不舍", score: 50, itemStats: {} },
    ],
  });
  assert.equal(close.assignments[0].title, "绝杀冠王");
  assert.equal(close.assignments[1].title, "巅峰亚圣");

  const repeat = api.assign({
    sortedGroups: [
      { id: 1, groupUid: "g1", name: "卫冕队", score: 80, itemStats: {} },
      { id: 2, groupUid: "g2", name: "挑战队", score: 60, itemStats: {} },
    ],
    ledger: {
      groups: { g1: { honorStats: { championCount: 2 } } },
    },
  });
  assert.equal(repeat.assignments[0].title, "无双卫冕");
});
