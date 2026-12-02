/* Single-lesson session lifecycle and 4-quad honor aggregation. Pure domain logic: no DOM or storage. */
(function installLessonSession(root) {
  "use strict";

  function nonNegInt(value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.round(n);
  }

  function safeNumber(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function groupKeyFor(group, fallbackIndex = 0) {
    if (group?.groupUid != null && String(group.groupUid).trim() !== "") {
      return String(group.groupUid);
    }
    if (group?.id != null && String(group.id).trim() !== "") {
      return String(group.id);
    }
    return `group-${fallbackIndex + 1}`;
  }

  function computeRankMap(groups) {
    const list = Array.isArray(groups) ? groups : [];
    const sorted = list
      .filter((g) => g && typeof g === "object")
      .map((g) => ({
        id: g.id,
        score: safeNumber(g.score, 0),
      }))
      .sort((a, b) => b.score - a.score);
    const map = new Map();
    let rank = 0;
    let prevScore = null;
    for (let i = 0; i < sorted.length; i++) {
      const sc = sorted[i].score;
      if (prevScore === null || sc < prevScore) {
        rank = i + 1;
        prevScore = sc;
      }
      if (sorted[i].id !== undefined) map.set(sorted[i].id, rank);
    }
    return map;
  }

  function findEntry(session, group) {
    const map = session?.groups;
    if (!map || typeof map !== "object" || !group) return null;
    if (group.groupUid != null) {
      const uidKey = String(group.groupUid);
      if (Object.hasOwn(map, uidKey) && map[uidKey]) {
        return { key: uidKey, entry: map[uidKey] };
      }
    }
    if (group.id != null) {
      const idKey = String(group.id);
      if (Object.hasOwn(map, idKey) && map[idKey]) {
        return { key: idKey, entry: map[idKey] };
      }
    }
    for (const [key, entry] of Object.entries(map)) {
      if (!entry || typeof entry !== "object") continue;
      if (
        group.groupUid != null &&
        String(entry.groupUid) === String(group.groupUid)
      ) {
        return { key, entry };
      }
      if (group.id != null && entry.groupId === group.id) {
        return { key, entry };
      }
    }
    return null;
  }

  function buildFreshEntry(group, idx, rankMap, existingCount = 0) {
    const startRank =
      rankMap.get(group.id) || (idx >= 0 ? idx + 1 : existingCount + 1);
    return {
      groupId: group.id,
      groupUid:
        group.groupUid != null && String(group.groupUid).trim() !== ""
          ? String(group.groupUid)
          : String(group.id),
      groupNo:
        Number(group.groupNo) || (idx >= 0 ? idx + 1 : existingCount + 1),
      name: String(group.name || ""),
      color: String(group.color || "#19c8b9"),
      startScore: safeNumber(group.score, 0),
      startRank,
      positiveScoreGained: 0,
      itemsUsed: 0,
      itemScoreImpact: 0,
      itemScoreGain: 0,
      itemScoreLoss: 0,
      itemCounts: {},
    };
  }

  function sanitizeItemCounts(rawCounts) {
    const out = {};
    if (!rawCounts || typeof rawCounts !== "object" || Array.isArray(rawCounts))
      return out;
    for (const [k, v] of Object.entries(rawCounts)) {
      const count = nonNegInt(v);
      if (k && count > 0) out[String(k)] = count;
    }
    return out;
  }

  function sanitizeEntry(raw, fallbackKey) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const groupId = raw.groupId !== undefined ? raw.groupId : fallbackKey;
    const groupUid =
      raw.groupUid != null && String(raw.groupUid).trim() !== ""
        ? String(raw.groupUid)
        : String(groupId);
    const startRank = Math.max(1, nonNegInt(raw.startRank) || 1);
    const itemScoreGain = nonNegInt(raw.itemScoreGain);
    const itemScoreLoss = nonNegInt(raw.itemScoreLoss);
    const itemScoreImpact = Math.max(
      nonNegInt(raw.itemScoreImpact),
      itemScoreGain + itemScoreLoss,
    );
    return {
      groupId,
      groupUid,
      groupNo: Math.max(1, nonNegInt(raw.groupNo) || 1),
      name: String(raw.name || ""),
      color: String(raw.color || "#19c8b9"),
      startScore: safeNumber(raw.startScore, 0),
      startRank,
      positiveScoreGained: nonNegInt(raw.positiveScoreGained),
      itemsUsed: nonNegInt(raw.itemsUsed),
      itemScoreImpact,
      itemScoreGain,
      itemScoreLoss,
      itemCounts: sanitizeItemCounts(raw.itemCounts),
    };
  }

  function start(state, { now = Date.now() } = {}) {
    const timestamp = safeNumber(now, Date.now());
    const groups = Array.isArray(state?.groups) ? state.groups : [];
    const rankMap = computeRankMap(groups);
    const entries = {};
    groups.forEach((g, idx) => {
      if (!g || typeof g !== "object") return;
      const key = groupKeyFor(g, idx);
      entries[key] = buildFreshEntry(g, idx, rankMap, idx);
    });
    return {
      active: true,
      lessonId:
        "lesson-" +
        Math.round(timestamp) +
        "-" +
        Math.floor(Math.random() * 100000),
      startedAt: Math.round(timestamp),
      roundsPlayed: 0,
      groups: entries,
    };
  }

  function isActive(state) {
    return Boolean(state?.lessonSession?.active === true);
  }

  function ensureGroup(session, group, allGroups = []) {
    if (!session || typeof session !== "object" || !group) return null;
    if (!session.groups || typeof session.groups !== "object") {
      session.groups = {};
    }
    const found = findEntry(session, group);
    if (found) {
      const entry = found.entry;
      entry.groupId = group.id;
      if (group.groupUid != null && String(group.groupUid).trim() !== "") {
        entry.groupUid = String(group.groupUid);
      }
      if (Number(group.groupNo) > 0) entry.groupNo = Number(group.groupNo);
      if (group.name != null) entry.name = String(group.name);
      if (group.color != null && String(group.color).trim() !== "") {
        entry.color = String(group.color);
      }
      if (!entry.itemCounts || typeof entry.itemCounts !== "object") {
        entry.itemCounts = {};
      }
      return entry;
    }
    const list =
      Array.isArray(allGroups) && allGroups.length ? allGroups : [group];
    const rankMap = computeRankMap(list);
    const idx = list.findIndex(
      (candidate) =>
        candidate === group ||
        (group.groupUid != null && candidate?.groupUid === group.groupUid) ||
        (group.id != null && candidate?.id === group.id),
    );
    const existingCount = Object.keys(session.groups).length;
    const key = groupKeyFor(group, idx >= 0 ? idx : existingCount);
    const created = buildFreshEntry(group, idx, rankMap, existingCount);
    session.groups[key] = created;
    return created;
  }

  function normalize(raw, groups = []) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    if (raw.active !== true) return null;
    const startedAt =
      Number.isFinite(Number(raw.startedAt)) && Number(raw.startedAt) > 0
        ? Math.round(Number(raw.startedAt))
        : Date.now();
    const lessonId =
      typeof raw.lessonId === "string" && raw.lessonId.trim()
        ? raw.lessonId.trim()
        : "lesson-" + startedAt;
    const sanitizedGroups = {};
    if (
      raw.groups &&
      typeof raw.groups === "object" &&
      !Array.isArray(raw.groups)
    ) {
      for (const [key, value] of Object.entries(raw.groups)) {
        const entry = sanitizeEntry(value, key);
        if (entry) sanitizedGroups[key] = entry;
      }
    }
    const session = {
      active: true,
      lessonId,
      startedAt,
      roundsPlayed: nonNegInt(raw.roundsPlayed),
      groups: sanitizedGroups,
    };
    const liveGroups = Array.isArray(groups) ? groups : [];
    for (const g of liveGroups) {
      if (g && typeof g === "object") ensureGroup(session, g, liveGroups);
    }
    return session;
  }

  function recordScoreChanges(state, beforeScoreById) {
    if (!isActive(state) || !beforeScoreById) return;
    const groups = Array.isArray(state.groups) ? state.groups : [];
    const isMap = beforeScoreById instanceof Map;
    for (const g of groups) {
      if (!g || typeof g !== "object") continue;
      const entry = ensureGroup(state.lessonSession, g, groups);
      if (!entry) continue;
      const prev = isMap ? beforeScoreById.get(g.id) : beforeScoreById[g.id];
      if (prev !== undefined && Number.isFinite(Number(prev))) {
        const delta = safeNumber(g.score, 0) - Number(prev);
        if (delta > 0) {
          entry.positiveScoreGained =
            nonNegInt(entry.positiveScoreGained) + Math.round(delta);
        }
      }
    }
  }

  function recordItemUse(state, group, itemKey) {
    if (!isActive(state) || !group) return;
    const entry = ensureGroup(state.lessonSession, group, state.groups);
    if (!entry) return;
    entry.itemsUsed = nonNegInt(entry.itemsUsed) + 1;
    if (itemKey) {
      const key = String(itemKey);
      entry.itemCounts = entry.itemCounts || {};
      entry.itemCounts[key] = nonNegInt(entry.itemCounts[key]) + 1;
    }
  }

  function recordItemScoreDelta(state, group, delta) {
    const numeric = Number(delta);
    if (
      !isActive(state) ||
      !group ||
      !Number.isFinite(numeric) ||
      numeric === 0
    )
      return;
    const abs = Math.abs(Math.round(numeric));
    if (abs <= 0) return;
    const entry = ensureGroup(state.lessonSession, group, state.groups);
    if (!entry) return;
    entry.itemScoreImpact = nonNegInt(entry.itemScoreImpact) + abs;
    if (numeric > 0) {
      entry.itemScoreGain = nonNegInt(entry.itemScoreGain) + abs;
    } else {
      entry.itemScoreLoss = nonNegInt(entry.itemScoreLoss) + abs;
    }
  }

  function recordRoundCompleted(state) {
    if (!isActive(state)) return;
    state.lessonSession.roundsPlayed =
      nonNegInt(state.lessonSession.roundsPlayed) + 1;
  }

  function resolveTopItemName(itemCounts, itemNames) {
    if (!itemCounts || typeof itemCounts !== "object") return "";
    let bestKey = "";
    let bestCount = 0;
    for (const [key, count] of Object.entries(itemCounts)) {
      const c = nonNegInt(count);
      if (c > bestCount || (c === bestCount && c > 0 && key < bestKey)) {
        bestCount = c;
        bestKey = key;
      }
    }
    if (!bestKey) return "";
    return String(itemNames?.[bestKey] || bestKey);
  }

  function formatSigned(value) {
    const n = Math.round(safeNumber(value, 0));
    return n >= 0 ? `+${n}` : String(n);
  }

  function pickAwardWinners(rows, metricFn) {
    let maxValue = 0;
    for (const row of rows) {
      const value = safeNumber(metricFn(row), 0);
      if (value > maxValue) maxValue = value;
    }
    if (maxValue <= 0) return { value: 0, winners: [], hasWinner: false };
    const winners = rows.filter(
      (row) => safeNumber(metricFn(row), 0) === maxValue,
    );
    return { value: maxValue, winners, hasWinner: winners.length > 0 };
  }

  function summarize(state, { now = Date.now(), itemNames = {} } = {}) {
    const endedAt = Math.round(safeNumber(now, Date.now()));
    const session = state?.lessonSession || null;
    const groups = Array.isArray(state?.groups) ? state.groups : [];
    const currentRankMap = computeRankMap(groups);
    const rows = [];

    groups.forEach((g, idx) => {
      if (!g || typeof g !== "object") return;
      const found = session ? findEntry(session, g) : null;
      const entry = found?.entry || null;
      const currentScore = safeNumber(g.score, 0);
      const currentRank = currentRankMap.get(g.id) || idx + 1;
      const startScore = entry ? safeNumber(entry.startScore, 0) : currentScore;
      const startRank = entry
        ? Math.max(1, nonNegInt(entry.startRank) || idx + 1)
        : currentRank;
      const netDelta = currentScore - startScore;
      const rankGain = startRank - currentRank;
      const positiveScoreGained = Math.max(
        nonNegInt(entry?.positiveScoreGained),
        Math.max(0, netDelta),
      );
      const itemsUsed = nonNegInt(entry?.itemsUsed);
      const itemScoreGain = nonNegInt(entry?.itemScoreGain);
      const itemScoreLoss = nonNegInt(entry?.itemScoreLoss);
      const itemScoreImpact = Math.max(
        nonNegInt(entry?.itemScoreImpact),
        itemScoreGain + itemScoreLoss,
      );
      const topItemName = resolveTopItemName(entry?.itemCounts, itemNames);

      rows.push({
        groupId: g.id,
        groupUid: String(g.groupUid || entry?.groupUid || g.id),
        groupNo: Number(g.groupNo) || entry?.groupNo || idx + 1,
        name: String(g.name || entry?.name || ""),
        color: String(g.color || entry?.color || "#19c8b9"),
        startScore,
        currentScore,
        netDelta,
        startRank,
        currentRank,
        rankGain,
        positiveScoreGained,
        itemsUsed,
        itemScoreImpact,
        itemScoreGain,
        itemScoreLoss,
        topItemName,
      });
    });

    const totalItemsUsed = rows.reduce((sum, r) => sum + r.itemsUsed, 0);
    const totalPositiveGained = rows.reduce(
      (sum, r) => sum + r.positiveScoreGained,
      0,
    );
    const startedAt =
      session && Number.isFinite(Number(session.startedAt))
        ? Math.round(Number(session.startedAt))
        : endedAt;
    const durationMinutes = Math.max(
      1,
      Math.round(Math.max(0, endedAt - startedAt) / 60000),
    );
    const roundsPlayed = nonNegInt(session?.roundsPlayed);

    const scorePick = pickAwardWinners(rows, (r) => r.positiveScoreGained);
    const mostScoreGained = {
      key: "mostScoreGained",
      tone: "gold",
      title: "加分最多",
      badge: "得分之王",
      value: scorePick.value,
      display: scorePick.hasWinner ? `+${scorePick.value} 分` : "0 分",
      winners: scorePick.winners,
      hasWinner: scorePick.hasWinner,
      detail: !scorePick.hasWinner
        ? ""
        : scorePick.winners.length === 1
          ? `净变化 ${formatSigned(scorePick.winners[0].netDelta)} 分 · 当前 ${scorePick.winners[0].currentScore} 分`
          : `共 ${scorePick.winners.length} 组并列领跑 · 最高当前 ${Math.max(...scorePick.winners.map((w) => w.currentScore))} 分`,
      emptyText: "本节课暂未产生正向加分",
    };

    const itemPick = pickAwardWinners(rows, (r) => r.itemsUsed);
    const topItemList = [
      ...new Set(itemPick.winners.map((w) => w.topItemName).filter(Boolean)),
    ];
    const mostItemsUsed = {
      key: "mostItemsUsed",
      tone: "mint",
      title: "道具使用最多",
      badge: "战术大师",
      value: itemPick.value,
      display: itemPick.hasWinner ? `${itemPick.value} 次` : "0 次",
      winners: itemPick.winners,
      hasWinner: itemPick.hasWinner,
      detail: !itemPick.hasWinner
        ? ""
        : itemPick.winners.length === 1
          ? itemPick.winners[0].topItemName
            ? `最常用：${itemPick.winners[0].topItemName}`
            : "活跃发动道具"
          : topItemList.length
            ? `共 ${itemPick.winners.length} 组并列 · 最常用：${topItemList.slice(0, 2).join(" / ")}`
            : `共 ${itemPick.winners.length} 组并列 · 活跃发动道具`,
      emptyText: "本节课风平浪静 · 暂无人动用道具",
    };

    const impactPick = pickAwardWinners(rows, (r) => r.itemScoreImpact);
    const mostItemScoreImpact = {
      key: "mostItemScoreImpact",
      tone: "coral",
      title: "分数受道具影响最多",
      badge: "命运焦点",
      value: impactPick.value,
      display: impactPick.hasWinner ? `±${impactPick.value} 分` : "0 分",
      winners: impactPick.winners,
      hasWinner: impactPick.hasWinner,
      detail: !impactPick.hasWinner
        ? ""
        : impactPick.winners.length === 1
          ? `道具增益 +${impactPick.winners[0].itemScoreGain} / 扣减 -${impactPick.winners[0].itemScoreLoss}`
          : `共 ${impactPick.winners.length} 组并列 · 道具波动最剧烈`,
      emptyText: "本节课暂未因道具产生分数波动",
    };

    const rankPick = pickAwardWinners(rows, (r) => r.rankGain);
    const mostRankImproved = {
      key: "mostRankImproved",
      tone: "emerald",
      title: "排名提升最多",
      badge: "逆袭黑马",
      value: rankPick.value,
      display: rankPick.hasWinner ? `↑${rankPick.value} 名` : "0 名",
      winners: rankPick.winners,
      hasWinner: rankPick.hasWinner,
      detail: !rankPick.hasWinner
        ? ""
        : rankPick.winners.length === 1
          ? `第 ${rankPick.winners[0].startRank} 名 → 第 ${rankPick.winners[0].currentRank} 名`
          : `共 ${rankPick.winners.length} 组并列逆袭 · 最高升至第 ${Math.min(...rankPick.winners.map((w) => w.currentRank))} 名`,
      emptyText: "本节课各组名次保持稳定",
    };

    return {
      lessonId: session?.lessonId || "",
      startedAt,
      endedAt,
      durationMinutes,
      roundsPlayed,
      totalItemsUsed,
      totalPositiveGained,
      groupCount: groups.length,
      rows,
      awards: [
        mostScoreGained,
        mostItemsUsed,
        mostItemScoreImpact,
        mostRankImproved,
      ],
    };
  }

  root.LessonSession = Object.freeze({
    computeRankMap,
    start,
    normalize,
    isActive,
    ensureGroup,
    recordScoreChanges,
    recordItemUse,
    recordItemScoreDelta,
    recordRoundCompleted,
    summarize,
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
