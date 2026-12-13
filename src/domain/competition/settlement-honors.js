/* Pure seasonal Hall of Fame honor catalog (26 unique titles) and best-fit non-repeating assignment.
   Zero DOM, zero storage, deterministic given identical season inputs. */
(function installSettlementHonors(root) {
  "use strict";

  const CATALOG = Object.freeze([
    // 1. Peak Rank Titles
    {
      id: "unrivaled_repeat",
      title: "无双卫冕",
      subtitle: "蝉联传奇",
      category: "peak",
      categoryLabel: "巅峰排位",
      tone: "gold",
      icon: "crown",
    },
    {
      id: "clutch_champion",
      title: "绝杀冠王",
      subtitle: "毫厘登顶",
      category: "peak",
      categoryLabel: "巅峰排位",
      tone: "gold",
      icon: "bolt",
    },
    {
      id: "supreme_champion",
      title: "封神至尊",
      subtitle: "登顶封王",
      category: "peak",
      categoryLabel: "巅峰排位",
      tone: "gold",
      icon: "trophy",
    },
    {
      id: "silver_sage",
      title: "巅峰亚圣",
      subtitle: "紧咬榜首",
      category: "peak",
      categoryLabel: "巅峰排位",
      tone: "blue",
      icon: "medal",
    },
    {
      id: "bronze_pillar",
      title: "鼎立探花",
      subtitle: "稳占三甲",
      category: "peak",
      categoryLabel: "巅峰排位",
      tone: "orange",
      icon: "medal",
    },

    // 2. Academic Mastery Titles
    {
      id: "sharpshooter_acc",
      title: "百发百中",
      subtitle: "零失误神话",
      category: "academic",
      categoryLabel: "答题实力",
      tone: "teal",
      icon: "target",
    },
    {
      id: "streak_warlord",
      title: "连胜战神",
      subtitle: "势不可挡",
      category: "academic",
      categoryLabel: "答题实力",
      tone: "orange",
      icon: "flame",
    },
    {
      id: "knowledge_beacon",
      title: "学海灯塔",
      subtitle: "答题标杆",
      category: "academic",
      categoryLabel: "答题实力",
      tone: "teal",
      icon: "book",
    },
    {
      id: "iron_attendance",
      title: "全勤铁军",
      subtitle: "从不缺席",
      category: "academic",
      categoryLabel: "答题实力",
      tone: "green",
      icon: "shield",
    },

    // 3. Comeback & Courage Titles
    {
      id: "comeback_king",
      title: "逆风翻盘王",
      subtitle: "绝地反击",
      category: "comeback",
      categoryLabel: "逆袭胆识",
      tone: "pink",
      icon: "trend",
    },
    {
      id: "bold_allin",
      title: "孤勇豪杰",
      subtitle: "敢押 All-In",
      category: "comeback",
      categoryLabel: "逆袭胆识",
      tone: "orange",
      icon: "flame",
    },
    {
      id: "steady_mountain",
      title: "不动如山",
      subtitle: "稳健定盘",
      category: "comeback",
      categoryLabel: "逆袭胆识",
      tone: "green",
      icon: "mountain",
    },
    {
      id: "unyielding_spirit",
      title: "百折不挠",
      subtitle: "越挫越勇",
      category: "comeback",
      categoryLabel: "逆袭胆识",
      tone: "purple",
      icon: "heart",
    },

    // 4. Item & Tactics Titles
    {
      id: "item_tycoon",
      title: "道具大亨",
      subtitle: "手握奇兵",
      category: "tactic",
      categoryLabel: "道具战术",
      tone: "gold",
      icon: "gift",
    },
    {
      id: "tactical_genius",
      title: "战术鬼才",
      subtitle: "运筹帷幄",
      category: "tactic",
      categoryLabel: "道具战术",
      tone: "purple",
      icon: "spark",
    },
    {
      id: "precision_sniper",
      title: "精准狙击手",
      subtitle: "指哪打哪",
      category: "tactic",
      categoryLabel: "道具战术",
      tone: "pink",
      icon: "target",
    },
    {
      id: "iron_defense",
      title: "铜墙铁壁",
      subtitle: "无懈可击",
      category: "tactic",
      categoryLabel: "道具战术",
      tone: "teal",
      icon: "shield",
    },
    {
      id: "item_connoisseur",
      title: "图鉴鉴赏家",
      subtitle: "见多识广",
      category: "tactic",
      categoryLabel: "道具战术",
      tone: "blue",
      icon: "star",
    },
    {
      id: "secret_hoarder",
      title: "神秘囤货商",
      subtitle: "深藏不露",
      category: "tactic",
      categoryLabel: "道具战术",
      tone: "purple",
      icon: "gift",
    },

    // 5. Classroom Interaction Titles
    {
      id: "hand_raise_vanguard",
      title: "抢答先锋",
      subtitle: "眼疾手快",
      category: "interactive",
      categoryLabel: "课堂互动",
      tone: "teal",
      icon: "bolt",
    },
    {
      id: "lucky_koi",
      title: "天选锦鲤",
      subtitle: "镜头焦点",
      category: "interactive",
      categoryLabel: "课堂互动",
      tone: "pink",
      icon: "star",
    },

    // 6. Warm Encouraging Unique Fallback Pool
    {
      id: "rising_wave",
      title: "破浪新星",
      subtitle: "锋芒初露",
      category: "warm",
      categoryLabel: "荣誉嘉奖",
      tone: "teal",
      icon: "trend",
    },
    {
      id: "harmony_team",
      title: "默契同行者",
      subtitle: "齐心协力",
      category: "warm",
      categoryLabel: "荣誉嘉奖",
      tone: "green",
      icon: "heart",
    },
    {
      id: "dark_horse",
      title: "蓄势黑马",
      subtitle: "未来可期",
      category: "warm",
      categoryLabel: "荣誉嘉奖",
      tone: "blue",
      icon: "spark",
    },
    {
      id: "warm_guardian",
      title: "微笑守望者",
      subtitle: "氛围满分",
      category: "warm",
      categoryLabel: "荣誉嘉奖",
      tone: "gold",
      icon: "star",
    },
    {
      id: "spark_torch",
      title: "星火传承队",
      subtitle: "积蓄能量",
      category: "warm",
      categoryLabel: "荣誉嘉奖",
      tone: "orange",
      icon: "flame",
    },
  ]);

  const BY_ID = new Map(CATALOG.map((item) => [item.id, item]));
  const WARM_IDS = CATALOG.filter((item) => item.category === "warm").map(
    (item) => item.id,
  );

  function num(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function groupKey(g, idx = 0) {
    if (g?.groupUid != null && String(g.groupUid).trim() !== "")
      return String(g.groupUid);
    if (g?.id != null && String(g.id).trim() !== "") return String(g.id);
    return `group-${idx + 1}`;
  }

  function countHistoryMentions(entries, g) {
    if (!Array.isArray(entries) || !entries.length || !g) return 0;
    let total = 0;
    const gName = String(g.name || "").trim();
    const gId = g.id;
    const gUid = g.groupUid;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (!e) continue;
      if (typeof e === "object") {
        if (
          (gUid && e.groupUid && String(e.groupUid) === String(gUid)) ||
          (gId != null && e.groupId != null && String(e.groupId) === String(gId)) ||
          (gName && typeof e.groupName === "string" && e.groupName.trim() === gName) ||
          (gName && typeof e.text === "string" && e.text.includes(gName))
        ) {
          total++;
        }
      } else if (typeof e === "string" && gName && e.includes(gName)) {
        total++;
      }
    }
    return total;
  }

  function computeHistoryTrajectory(historyStack, groups) {
    const map = new Map();
    groups.forEach((g, idx) => {
      map.set(groupKey(g, idx), {
        ranks: [],
        worstRank: 0,
        bestRank: 999,
      });
    });
    if (!Array.isArray(historyStack) || !historyStack.length) return map;
    for (let s = 0; s < historyStack.length; s++) {
      const snapGroups = historyStack[s]?.groups;
      if (!Array.isArray(snapGroups) || !snapGroups.length) continue;
      const ordered = [...snapGroups].sort(
        (a, b) => num(b?.score, 0) - num(a?.score, 0),
      );
      let rank = 0;
      let prev = null;
      for (let i = 0; i < ordered.length; i++) {
        const sg = ordered[i];
        const sc = num(sg?.score, 0);
        if (prev === null || sc < prev) {
          rank = i + 1;
          prev = sc;
        }
        const matched = groups.find(
          (g) =>
            (sg?.groupUid && g.groupUid && String(g.groupUid) === String(sg.groupUid)) ||
            (sg?.id != null && String(g.id) === String(sg.id)),
        );
        if (!matched) continue;
        const entry = map.get(groupKey(matched));
        if (!entry) continue;
        entry.ranks.push(rank);
        if (rank > entry.worstRank) entry.worstRank = rank;
        if (rank < entry.bestRank) entry.bestRank = rank;
      }
    }
    return map;
  }

  function buildMetrics({
    sortedGroups,
    ledger,
    itemGlobal,
    historyStack,
  }) {
    const groups = Array.isArray(sortedGroups) ? sortedGroups : [];
    const totalGroups = groups.length;
    const trajectory = computeHistoryTrajectory(historyStack, groups);
    const ledgerGroups = ledger?.groups || {};
    const handHistory = itemGlobal?.handRaiseHistory || [];
    const pickHistory = itemGlobal?.pickerHistory || [];

    const topScore = num(groups[0]?.score, 0);
    const secondScore =
      totalGroups >= 2 ? num(groups[1]?.score, 0) : topScore;

    let currentRank = 0;
    let prevScore = null;

    return groups.map((g, idx) => {
      const score = num(g?.score, 0);
      if (prevScore === null || score < prevScore) {
        currentRank = idx + 1;
        prevScore = score;
      }
      const key = groupKey(g, idx);
      const progress =
        (g?.groupUid && ledgerGroups[g.groupUid]) || ledgerGroups[key] || null;
      const st = g?.itemStats || {};
      const correct = Math.max(
        num(st.correct, 0),
        num(progress?.seasonProgress?.correct, 0),
      );
      const wrong = Math.max(0, num(st.wrong, 0));
      const answered = Math.max(
        correct + wrong,
        num(progress?.seasonProgress?.answered, 0),
      );
      const accuracy = answered > 0 ? correct / answered : 0;
      const correctStreak = num(progress?.seasonProgress?.correctStreak, 0);
      const answeredStreak = num(progress?.seasonProgress?.answeredStreak, 0);
      const sc = progress?.seasonCounters || {};
      const itemsUsed = Math.max(num(st.used, 0), num(sc.ITEM_USED, 0));
      const formalAcquires = Math.max(
        num(progress?.itemProgress?.formalAcquires, 0),
        num(sc.ITEM_ACQUIRED, 0),
      );
      const itemHits = num(sc.ITEM_HIT, 0);
      const defenses = Math.max(
        num(sc.DEFENSE_RESOLVED, 0),
        Object.keys(progress?.itemProgress?.defensesByActivation || {}).length,
      );
      const itemDiscoveryCount = Array.isArray(progress?.itemDiscovery)
        ? progress.itemDiscovery.length
        : 0;
      const remainingInventory = Array.isArray(g?.inventory)
        ? g.inventory.length
        : 0;
      const allInStreak = num(progress?.competitionStats?.allInStreakSeason, 0);
      const positiveGainSeason = num(
        progress?.competitionStats?.positiveGainSeason,
        0,
      );
      const wasLastInSeason = Boolean(
        progress?.competitionStats?.wasLastInSeason,
      );
      const championCount = num(progress?.honorStats?.championCount, 0);
      const handRaiseCount = countHistoryMentions(handHistory, g);
      const pickerCount = countHistoryMentions(pickHistory, g);

      const traj = trajectory.get(key) || {
        ranks: [],
        worstRank: currentRank,
        bestRank: currentRank,
      };
      const rankRise =
        traj.worstRank > currentRank ? traj.worstRank - currentRank : 0;
      let rankVariance = 999;
      if (traj.ranks.length >= 2) {
        const mean =
          traj.ranks.reduce((a, b) => a + b, 0) / traj.ranks.length;
        rankVariance =
          traj.ranks.reduce((sum, r) => sum + (r - mean) * (r - mean), 0) /
          traj.ranks.length;
      }

      return {
        index: idx,
        key,
        group: g,
        groupId: g?.id ?? idx + 1,
        groupUid: g?.groupUid || "",
        groupNo: num(g?.groupNo, idx + 1),
        name: String(g?.name || `第 ${idx + 1} 组`),
        color: String(g?.color || "#19c8b9"),
        membersCount: Array.isArray(g?.members) ? g.members.length : 0,
        rank: currentRank,
        orderRank: idx + 1,
        totalGroups,
        score,
        topScore,
        marginOverSecond: idx === 0 ? topScore - secondScore : 0,
        gapToLeader: topScore - score,
        correct,
        wrong,
        answered,
        accuracy,
        correctStreak,
        answeredStreak,
        itemsUsed,
        formalAcquires,
        itemHits,
        defenses,
        itemDiscoveryCount,
        remainingInventory,
        allInStreak,
        positiveGainSeason,
        wasLastInSeason,
        championCount,
        handRaiseCount,
        pickerCount,
        rankRise,
        rankVariance,
      };
    });
  }

  function maxOf(metrics, field) {
    let best = 0;
    for (let i = 0; i < metrics.length; i++) {
      const v = num(metrics[i][field], 0);
      if (v > best) best = v;
    }
    return best;
  }

  function makeResult(m, titleId, reason, suffix = "") {
    const def = BY_ID.get(titleId) || CATALOG[CATALOG.length - 1];
    return {
      groupId: m.groupId,
      groupUid: m.groupUid,
      groupNo: m.groupNo,
      name: m.name,
      color: m.color,
      rank: m.rank,
      score: m.score,
      titleId: def.id,
      title: suffix ? `${def.title}${suffix}` : def.title,
      subtitle: def.subtitle,
      category: def.category,
      categoryLabel: def.categoryLabel,
      tone: def.tone,
      icon: def.icon,
      reason,
    };
  }

  function evaluateChampion(m) {
    if (m.championCount >= 2) {
      return makeResult(
        m,
        "unrivaled_repeat",
        `第 ${m.championCount} 次登顶封神榜，以 ${m.score} 分续写冠军传奇`,
      );
    }
    if (
      m.totalGroups >= 2 &&
      ((m.marginOverSecond >= 0 && m.marginOverSecond <= 3) ||
        m.wasLastInSeason ||
        m.rankRise >= 3)
    ) {
      const note =
        m.wasLastInSeason || m.rankRise >= 3
          ? `一路强势突围登顶，终局 ${m.score} 分锁定冠军`
          : m.marginOverSecond === 0
            ? `与次名同分激战登顶，终局 ${m.score} 分惊艳封王`
            : `仅以 ${m.marginOverSecond} 分险胜登顶，终局 ${m.score} 分决胜心跳`;
      return makeResult(m, "clutch_champion", note);
    }
    const leadText =
      m.marginOverSecond > 0
        ? `领先次名 ${m.marginOverSecond} 分，终局 ${m.score} 分稳居榜首`
        : `终局积分 ${m.score} 分，实力加冕全场总冠军`;
    return makeResult(m, "supreme_champion", leadText);
  }

  function candidateEdges(metrics) {
    const maxCorrect = maxOf(metrics, "correct");
    const maxAnswered = maxOf(metrics, "answered");
    const maxStreak = maxOf(metrics, "correctStreak");
    const maxUsed = maxOf(metrics, "itemsUsed");
    const maxAcquires = maxOf(metrics, "formalAcquires");
    const maxHits = maxOf(metrics, "itemHits");
    const maxDefenses = maxOf(metrics, "defenses");
    const maxDiscovery = maxOf(metrics, "itemDiscoveryCount");
    const maxInv = maxOf(metrics, "remainingInventory");
    const maxHand = maxOf(metrics, "handRaiseCount");
    const maxPick = maxOf(metrics, "pickerCount");
    const maxRise = maxOf(metrics, "rankRise");
    const maxAllIn = maxOf(metrics, "allInStreak");
    const maxGain = maxOf(metrics, "positiveGainSeason");
    const maxWrong = maxOf(metrics, "wrong");

    const edges = [];
    const push = (m, titleId, weight, reason) => {
      if (weight <= 0) return;
      edges.push({ groupIndex: m.index, m, titleId, weight, reason });
    };

    for (let i = 1; i < metrics.length; i++) {
      const m = metrics[i];

      // Peak podium slots for rank 2 and 3
      if (m.orderRank === 2) {
        push(
          m,
          "silver_sage",
          86,
          m.gapToLeader > 0
            ? `终局 ${m.score} 分荣获亚军，距榜首仅差 ${m.gapToLeader} 分`
            : `终局 ${m.score} 分并列高光，稳居亚军领奖台`,
        );
      }
      if (m.orderRank === 3) {
        push(
          m,
          "bronze_pillar",
          84,
          `终局 ${m.score} 分稳占三甲席位，全程表现亮眼`,
        );
      }

      // Academic mastery
      if (m.answered >= 2 && m.accuracy >= 0.75) {
        const pct = Math.round(m.accuracy * 100);
        push(
          m,
          "sharpshooter_acc",
          65 + m.accuracy * 30 + Math.min(12, m.correct),
          `本季答题正确率高达 ${pct}%（答对 ${m.correct}/${m.answered} 题）`,
        );
      }
      if (m.correctStreak >= 2) {
        push(
          m,
          "streak_warlord",
          60 +
            m.correctStreak * 7 +
            (m.correctStreak === maxStreak ? 18 : 0),
          `创下连续答对 ${m.correctStreak} 题的炽热连胜纪录`,
        );
      }
      if (m.correct >= 2) {
        push(
          m,
          "knowledge_beacon",
          52 + m.correct * 4 + (m.correct === maxCorrect ? 22 : 0),
          `累计答对 ${m.correct} 题，用扎实知识照亮全场`,
        );
      }
      if (m.answered >= 2) {
        const streakNote =
          m.answeredStreak >= 2 ? `连续 ${m.answeredStreak} 题` : `累计 ${m.answered} 题`;
        push(
          m,
          "iron_attendance",
          48 +
            m.answered * 3 +
            m.answeredStreak * 3 +
            (m.answered === maxAnswered ? 18 : 0),
          `${streakNote}积极作答，全勤坚守每一回合`,
        );
      }

      // Comeback & courage
      if (m.wasLastInSeason || m.rankRise >= 2) {
        const riseNote =
          m.rankRise >= 2
            ? `较季中低谷狂升 ${m.rankRise} 名，书写逆风翻盘剧本`
            : `曾处末尾仍绝地追分至第 ${m.rank} 名，逆袭气势拉满`;
        push(
          m,
          "comeback_king",
          68 +
            m.rankRise * 8 +
            (m.wasLastInSeason ? 14 : 0) +
            (m.rankRise > 0 && m.rankRise === maxRise ? 14 : 0),
          riseNote,
        );
      }
      if (m.allInStreak >= 1 || m.positiveGainSeason >= 6) {
        const allInNote =
          m.allInStreak >= 1
            ? `All-In 豪赌连胜 ${m.allInStreak} 次，胆识过人`
            : `本季累计正增长 ${m.positiveGainSeason} 分，敢拼敢赢`;
        push(
          m,
          "bold_allin",
          56 +
            m.allInStreak * 15 +
            Math.min(18, m.positiveGainSeason) +
            (m.allInStreak > 0 && m.allInStreak === maxAllIn ? 14 : 0) +
            (m.positiveGainSeason > 0 && m.positiveGainSeason === maxGain ? 8 : 0),
          allInNote,
        );
      }
      if (
        (m.rankVariance < 4 && m.rank <= Math.ceil(m.totalGroups * 0.65)) ||
        (m.score > 0 && m.wrong === 0 && m.answered >= 1)
      ) {
        push(
          m,
          "steady_mountain",
          54 + Math.max(0, 14 - m.rankVariance * 3),
          `全程节奏平稳沉着，以 ${m.score} 分稳健收官`,
        );
      }
      if (m.wrong >= 2) {
        push(
          m,
          "unyielding_spirit",
          46 + m.wrong * 4 + (m.wrong === maxWrong ? 16 : 0),
          `历经 ${m.wrong} 次波折仍坚守赛场，越挫越勇韧性十足`,
        );
      }

      // Items & tactics
      if (m.formalAcquires >= 1) {
        push(
          m,
          "item_tycoon",
          52 + m.formalAcquires * 5 + (m.formalAcquires === maxAcquires ? 20 : 0),
          `本季共收获 ${m.formalAcquires} 枚道具，欧气与实力兼备`,
        );
      }
      if (m.itemsUsed >= 1) {
        push(
          m,
          "tactical_genius",
          54 + m.itemsUsed * 5 + (m.itemsUsed === maxUsed ? 22 : 0),
          `累计发动道具 ${m.itemsUsed} 次，精妙战术牵动全场`,
        );
      }
      if (m.itemHits >= 1) {
        push(
          m,
          "precision_sniper",
          58 + m.itemHits * 7 + (m.itemHits === maxHits ? 18 : 0),
          `道具精准命中对手 ${m.itemHits} 次，关键时刻一锤定音`,
        );
      }
      if (m.defenses >= 1) {
        push(
          m,
          "iron_defense",
          62 + m.defenses * 9 + (m.defenses === maxDefenses ? 18 : 0),
          `成功化解对手道具攻势 ${m.defenses} 次，固若金汤`,
        );
      }
      if (m.itemDiscoveryCount >= 2) {
        push(
          m,
          "item_connoisseur",
          50 +
            m.itemDiscoveryCount * 5 +
            (m.itemDiscoveryCount === maxDiscovery ? 18 : 0),
          `点亮 ${m.itemDiscoveryCount} 种不同道具图鉴，见识广博`,
        );
      }
      if (m.remainingInventory >= 1) {
        push(
          m,
          "secret_hoarder",
          44 +
            m.remainingInventory * 8 +
            (m.remainingInventory === maxInv ? 16 : 0),
          `结赛瞬间仍手握 ${m.remainingInventory} 枚底牌道具，深藏不露`,
        );
      }

      // Classroom interaction
      if (m.handRaiseCount >= 1) {
        push(
          m,
          "hand_raise_vanguard",
          56 +
            m.handRaiseCount * 7 +
            (m.handRaiseCount === maxHand ? 18 : 0),
          `举手抢答活跃亮相 ${m.handRaiseCount} 次，课堂反应最迅捷`,
        );
      }
      if (m.pickerCount >= 1) {
        push(
          m,
          "lucky_koi",
          52 +
            m.pickerCount * 7 +
            (m.pickerCount === maxPick ? 18 : 0),
          `随机点名荣登焦点 ${m.pickerCount} 次，自带幸运聚光灯`,
        );
      }
    }

    edges.sort((a, b) => {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return a.groupIndex - b.groupIndex;
    });
    return edges;
  }

  function warmFallbackReason(m, titleId) {
    switch (titleId) {
      case "rising_wave":
        return m.score > 0
          ? `收获 ${m.score} 分亮眼成果，锋芒正在持续绽放`
          : `完成本季全部考验，下届赛场势必破浪前行`;
      case "harmony_team":
        return m.membersCount > 0
          ? `全组 ${m.membersCount} 位成员默契协作，凝心聚力完成赛季`
          : `全组同心协作坚持到底，团队风采值得点赞`;
      case "dark_horse":
        return `终局位列第 ${m.rank} 名，蓄力已久静待下届惊艳爆发`;
      case "warm_guardian":
        return `全程陪伴课堂竞赛每一刻，用热情点亮班级氛围`;
      case "spark_torch":
      default:
        return `每一轮参与都在积蓄力量，期待新赛季续写高光`;
    }
  }

  function assign({
    sortedGroups = [],
    ledger = null,
    itemGlobal = null,
    historyStack = [],
  } = {}) {
    const metrics = buildMetrics({
      sortedGroups,
      ledger,
      itemGlobal,
      historyStack,
    });
    if (!metrics.length) {
      return {
        assignments: [],
        byGroupKey: {},
        uniqueTitleCount: 0,
      };
    }

    const assigned = new Array(metrics.length).fill(null);
    const usedTitles = new Set();

    // 1. Champion gets the most fitting peak throne title.
    const champ = evaluateChampion(metrics[0]);
    assigned[0] = champ;
    usedTitles.add(champ.titleId);

    // 2. Global greedy best-fit matching for all remaining groups (zero duplicates).
    const edges = candidateEdges(metrics);
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (assigned[e.groupIndex] !== null) continue;
      if (usedTitles.has(e.titleId)) continue;
      assigned[e.groupIndex] = makeResult(e.m, e.titleId, e.reason);
      usedTitles.add(e.titleId);
    }

    // 3. Fill any remaining groups from unused warm titles first, then unused general titles.
    const remainingPool = [
      ...WARM_IDS,
      ...CATALOG.filter(
        (c) =>
          c.category !== "peak" &&
          c.category !== "warm" &&
          !WARM_IDS.includes(c.id),
      ).map((c) => c.id),
    ];

    let overflowCycle = 0;
    for (let i = 0; i < metrics.length; i++) {
      if (assigned[i] !== null) continue;
      const m = metrics[i];
      let pickedId = remainingPool.find((id) => !usedTitles.has(id));
      let suffix = "";
      if (!pickedId) {
        pickedId = WARM_IDS[overflowCycle % WARM_IDS.length];
        overflowCycle++;
        suffix = ` · 徽章${overflowCycle}`;
      } else {
        usedTitles.add(pickedId);
      }
      const reason = WARM_IDS.includes(pickedId)
        ? warmFallbackReason(m, pickedId)
        : `终局积分 ${m.score} 分，本季倾情参与荣获专属荣誉`;
      assigned[i] = makeResult(m, pickedId, reason, suffix);
    }

    const byGroupKey = {};
    for (let i = 0; i < assigned.length; i++) {
      const a = assigned[i];
      const m = metrics[i];
      byGroupKey[m.key] = a;
      if (m.groupId != null) byGroupKey[String(m.groupId)] = a;
    }

    return {
      assignments: assigned,
      byGroupKey,
      uniqueTitleCount: new Set(assigned.map((a) => a.title)).size,
    };
  }

  root.SettlementHonors = Object.freeze({
    CATALOG,
    assign,
  });
})(globalThis);
