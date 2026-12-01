/* Pure interactive 28-item effect sandbox for the gameplay guide.
   Zero DOM, storage, Audio, timers, or classroom state references. */
const ItemDemoSandbox = (() => {
  "use strict";

  const ITEM_META = Object.freeze({
    coin: { name: "金币", charges: 1, kind: "boost", sound: "item_coin" },
    mushroom: {
      name: "冲刺蘑菇",
      charges: 1,
      kind: "boost",
      sound: "item_mushroom",
    },
    triple_mushroom: {
      name: "三重冲刺蘑菇",
      charges: 3,
      kind: "boost",
      sound: "item_triple_mushroom",
    },
    coin_shell: {
      name: "黄金龟壳",
      charges: 1,
      kind: "boost",
      sound: "item_coin_shell",
    },
    question: {
      name: "？砖块",
      charges: 1,
      kind: "boost",
      sound: "item_question",
    },
    item_box: {
      name: "道具箱",
      charges: 1,
      kind: "tactic",
      sound: "item_item_box",
    },
    green: { name: "绿龟壳", charges: 1, kind: "attack", sound: "item_green" },
    triple_green: {
      name: "三重绿龟壳",
      charges: 3,
      kind: "attack",
      sound: "item_triple_green",
    },
    red: { name: "红龟壳", charges: 1, kind: "attack", sound: "item_red" },
    triple_red: {
      name: "三重红龟壳",
      charges: 3,
      kind: "attack",
      sound: "item_triple_red",
    },
    banana: {
      name: "香蕉皮",
      charges: 1,
      kind: "attack",
      sound: "item_banana",
    },
    triple_banana: {
      name: "三重香蕉皮",
      charges: 3,
      kind: "attack",
      sound: "item_triple_banana",
    },
    horn: {
      name: "超级喇叭",
      charges: 1,
      kind: "attack",
      sound: "item_horn",
    },
    bomb: { name: "炸弹兵", charges: 1, kind: "attack", sound: "item_bomb" },
    hammer: {
      name: "锤子",
      charges: 1,
      kind: "attack",
      sound: "item_hammer",
    },
    spiny: {
      name: "刺刺龟壳",
      charges: 1,
      kind: "attack",
      sound: "item_spiny",
    },
    fire_flower: {
      name: "火之花",
      charges: 3,
      kind: "attack",
      sound: "item_fire_flower",
    },
    ice_flower: {
      name: "冰之花",
      charges: 3,
      kind: "attack",
      sound: "item_ice_flower",
    },
    boomerang_flower: {
      name: "回旋镖花",
      charges: 3,
      kind: "attack",
      sound: "item_boomerang_flower",
    },
    kamek: { name: "卡美克", charges: 1, kind: "attack", sound: "item_kamek" },
    lightning: {
      name: "闪电",
      charges: 1,
      kind: "tactic",
      sound: "item_lightning",
    },
    blooper: {
      name: "鱿鱿",
      charges: 1,
      kind: "tactic",
      sound: "item_blooper",
    },
    boo: { name: "害羞幽灵", charges: 1, kind: "tactic", sound: "item_boo" },
    feather: {
      name: "羽毛",
      charges: 1,
      kind: "tactic",
      sound: "item_feather",
    },
    star: { name: "无敌星", charges: 1, kind: "status", sound: "item_star" },
    mega: { name: "巨大蘑菇", charges: 1, kind: "status", sound: "item_mega" },
    bullet: {
      name: "炮弹刺客",
      charges: 1,
      kind: "instant",
      sound: "item_bullet",
    },
    power: {
      name: "强力冲刺蘑菇",
      charges: 1,
      kind: "status",
      sound: "item_power",
    },
  });

  const ITEM_KEYS = Object.freeze(Object.keys(ITEM_META));

  const BASIC_DEFENSE_KEYS = new Set([
    "green",
    "triple_green",
    "red",
    "triple_red",
    "banana",
    "triple_banana",
    "bomb",
  ]);

  const SHELL_ATTACK_KEYS = new Set([
    "green",
    "triple_green",
    "red",
    "triple_red",
  ]);

  const DEFENSE_CAPABLE_KEYS = new Set([
    "green",
    "triple_green",
    "red",
    "triple_red",
    "banana",
    "triple_banana",
    "horn",
    "bomb",
    "mushroom",
    "triple_mushroom",
  ]);

  const RANDOM_ITEMS = new Set([
    "green",
    "triple_green",
    "bomb",
    "hammer",
    "fire_flower",
    "ice_flower",
    "kamek",
    "item_box",
  ]);

  const BASE_ROSTER = Object.freeze([
    { id: 1, no: "01", name: "星辰一队", color: "#19c8b9", score: 120 },
    { id: 2, no: "02", name: "向阳二队", color: "#e59266", score: 96 },
    { id: 3, no: "03", name: "青岚三队", color: "#889df0", score: 72 },
    { id: 4, no: "04", name: "琥珀四队", color: "#d99b1e", score: 60 },
    { id: 5, no: "05", name: "翠羽五队", color: "#6fba2c", score: 48 },
    { id: 6, no: "06", name: "绯樱六队", color: "#e05a5a", score: 32 },
  ]);

  const DEFAULT_SEEDS = Object.freeze({
    green: 1024,
    triple_green: 2048,
    bomb: 1337,
    hammer: 1777,
    fire_flower: 3031,
    ice_flower: 4049,
    kamek: 5102,
    item_box: 6197,
    boomerang_flower: 7027,
  });

  const getRankingRules = () =>
    typeof RankingRules !== "undefined"
      ? RankingRules
      : globalThis.RankingRules;
  const getItemBlueprints = () =>
    typeof ItemBlueprints !== "undefined"
      ? ItemBlueprints
      : globalThis.ItemBlueprints;
  const getItemTargets = () =>
    typeof ItemTargets !== "undefined" ? ItemTargets : globalThis.ItemTargets;
  const getDefensePolicy = () =>
    typeof DefensePolicy !== "undefined"
      ? DefensePolicy
      : globalThis.DefensePolicy;
  const getCompetitionEffects = () =>
    typeof CompetitionEffects !== "undefined"
      ? CompetitionEffects
      : globalThis.CompetitionEffects;
  const getCompetitionRules = () =>
    typeof CompetitionRules !== "undefined"
      ? CompetitionRules
      : globalThis.CompetitionRules;
  const getPowerRound = () =>
    typeof PowerRound !== "undefined" ? PowerRound : globalThis.PowerRound;
  const getItemDrawPolicy = () =>
    typeof ItemDrawPolicy !== "undefined"
      ? ItemDrawPolicy
      : globalThis.ItemDrawPolicy;

  function createPrng(seed) {
    let t = Number(seed) >>> 0 || 1;
    return function next() {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function itemName(key) {
    return ITEM_META[key]?.name || String(key || "道具");
  }

  function itemCharges(key) {
    return ITEM_META[key]?.charges || 1;
  }

  function itemSound(key) {
    return ITEM_META[key]?.sound || "item_green";
  }

  function eligible(group) {
    return !!group && Number(group.score) >= 0;
  }

  function roundFraction(score, denominator) {
    const val = Number(score) || 0;
    if (denominator === 5) return Math.round(Math.max(0, val) / 5);
    return Math.round(val / denominator);
  }

  function computeCoinGain(groups) {
    const positives = (groups || [])
      .map((g) => Number(g.score) || 0)
      .filter((s) => s > 0);
    if (!positives.length) return 2;
    const avg = positives.reduce((sum, s) => sum + s, 0) / positives.length;
    return Math.max(2, Math.round(avg * 0.08));
  }

  function selectRandomCandidates(ranking, caster, eligibleFn = eligible) {
    const eligibleRanked = ranking.filter((g) => eligibleFn(g));
    const eligibleOthers = eligibleRanked.filter((g) => g.id !== caster.id);
    if (eligibleOthers.length < 6) return eligibleOthers;
    const protectedBottom = new Set(eligibleRanked.slice(-2).map((g) => g.id));
    return eligibleOthers.filter((g) => !protectedBottom.has(g.id));
  }

  function starNormalGain(score) {
    const safe = Math.max(0, Number(score) || 0);
    return Math.max(4, 4 + Math.min(12, Math.round(safe * 0.15)));
  }

  function starAllInScore(score) {
    const safe = Number(score) || 0;
    return Math.max(safe * 2, safe + 4);
  }

  function applyNegativeStatus(target, key, fx) {
    if (!fx) return false;
    const applied = fx.apply(target, key);
    if (
      applied &&
      key === "dizziness" &&
      target.competitionEffects?.dizziness
    ) {
      if (
        !Number.isSafeInteger(target.competitionEffects.dizziness.roundsLeft)
      ) {
        target.competitionEffects.dizziness.roundsLeft = 3;
      }
    }
    return applied;
  }

  function ordered(groups) {
    const rules = getRankingRules();
    if (rules && typeof rules.ordered === "function")
      return rules.ordered(groups);
    return groups
      .map((group, index) => ({ group, index }))
      .sort(
        (a, b) =>
          (Number(b.group.score) || 0) - (Number(a.group.score) || 0) ||
          a.index - b.index,
      )
      .map((entry) => entry.group);
  }

  function makeInvItem(key, charges) {
    return {
      key,
      charges: charges ?? itemCharges(key),
      itemInstanceId: `demo-${key}-${charges ?? itemCharges(key)}`,
    };
  }

  function cloneGroup(group) {
    return {
      id: group.id,
      no: group.no,
      groupUid: group.groupUid || `demo-group-${group.id}`,
      name: group.name,
      color: group.color,
      score: Number(group.score) || 0,
      displayScore: Number(group.score) || 0,
      inventory: (group.inventory || []).map((it) => ({ ...it })),
      itemEffect: group.itemEffect ? { ...group.itemEffect } : null,
      booShield: Number(group.booShield || 0),
      booRoundsLeft: Number(group.booRoundsLeft || 0),
      competitionEffects: group.competitionEffects
        ? Object.fromEntries(
            Object.entries(group.competitionEffects).map(([k, v]) => [
              k,
              v && typeof v === "object" ? { ...v } : v,
            ]),
          )
        : {},
      itemUsedThisRound: !!group.itemUsedThisRound,
      selectedOpt: group.selectedOpt || "",
      allIn: !!group.allIn,
      resultText: group.resultText || "",
      note: group.note || "",
    };
  }

  function makeBaseGroups(overrides = {}) {
    return BASE_ROSTER.map((base) => {
      const patch = overrides[base.id] || {};
      return cloneGroup({
        ...base,
        ...patch,
        inventory: (patch.inventory || []).map((entry) =>
          typeof entry === "string"
            ? makeInvItem(entry)
            : makeInvItem(entry.key, entry.charges),
        ),
      });
    });
  }

  function snapshotGroups(groups, beforeSnap = null) {
    const ranked = ordered(groups);
    const prevById = beforeSnap
      ? new Map(beforeSnap.map((g) => [g.id, g]))
      : null;
    const fx = getCompetitionEffects();
    return ranked.map((g, idx) => {
      const rankAfter = idx + 1;
      const prev = prevById ? prevById.get(g.id) : null;
      const rankBefore = prev ? prev.rank : rankAfter;
      const scoreBefore = prev ? prev.score : g.score;
      const statusLabels = fx ? fx.labels(g) : [];
      const activeAuras = [];
      if (g.itemEffect?.type === "star" || fx?.has(g, "invincible"))
        activeAuras.push("invincible");
      if (g.itemEffect?.type === "mega" || fx?.has(g, "mega"))
        activeAuras.push("mega");
      if (g.itemEffect?.type === "power") activeAuras.push("power");
      if (g.itemEffect?.iceLock) activeAuras.push("ice");
      if (fx) {
        for (const negKey of fx.negative) {
          if (fx.has(g, negKey)) activeAuras.push(negKey);
        }
      }
      const extraBadges = [];
      if (g.itemEffect?.type === "power") {
        extraBadges.push({
          key: "power",
          label: `强力冲刺 · 剩 ${g.itemEffect.roundsLeft} 轮`,
        });
      }
      if (Number(g.itemEffect?.featherDodge || 0) > 0) {
        extraBadges.push({
          key: "feather",
          label: `羽毛闪避 ×${g.itemEffect.featherDodge}`,
        });
      }
      if (Number(g.booShield || 0) > 0) {
        extraBadges.push({
          key: "boo",
          label:
            Number(g.booRoundsLeft || 0) > 0
              ? `幽灵防护 · 剩 ${g.booRoundsLeft} 轮`
              : "幽灵防护 ×1",
        });
      }
      const slotLocked =
        !!g.itemEffect?.type &&
        ["mega", "power"].includes(g.itemEffect.type) &&
        g.inventory?.[0]?.key === g.itemEffect.type;

      return {
        ...cloneGroup(g),
        rank: rankAfter,
        rankBefore,
        rankAfter,
        rankDelta: rankBefore - rankAfter,
        scoreBefore,
        scoreAfter: g.score,
        scoreDelta: g.score - scoreBefore,
        statusLabels,
        extraBadges,
        activeAuras,
        slotLocked,
      };
    });
  }

  function consumeSlot(group, index = 0, amount = 1) {
    const it = group?.inventory?.[index];
    if (!it) return null;
    it.charges = (Number(it.charges) || 1) - amount;
    if (it.charges <= 0) {
      group.inventory.splice(index, 1);
      return { key: it.key, remaining: 0, removed: true };
    }
    return { key: it.key, remaining: it.charges, removed: false };
  }

  function resolveMkwParam(position1, totalGroups, mode = "24KartRace") {
    const policy = getItemDrawPolicy();
    if (!policy || typeof policy.resolveRank !== "function") {
      return {
        rank: Math.max(0, position1 - 1),
        inkLevel: position1 <= 2 ? 3 : 2,
        killerTargetRank: Math.min(4, position1),
        thunderFrame: Math.max(45, 200 - position1 * 20),
      };
    }
    const resolved = policy.resolveRank(position1, totalGroups, {
      mode,
      elapsedFrames: 6000,
      applyRankClamp: true,
    });
    const safeRank = resolved.rank === null ? 0 : resolved.rank;
    const param = policy.paramByRank(safeRank);
    return { ...param, rawRank: resolved.rawRank, mode };
  }

  function buildScenarios(itemKey) {
    const scenarios = [];
    const meta = ITEM_META[itemKey];
    if (!meta) return scenarios;

    switch (itemKey) {
      case "coin":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "中后期动态加分（均分×8%）",
          summary:
            "琥珀四队（71分）在班级正分均值 73.2 分时使用金币，按 max(2, round(均值×8%)) 获得 +6 分反超青岚三队！",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { score: 71, inventory: ["coin"] },
            }),
        });
        scenarios.push({
          id: "early_floor",
          mode: "active",
          label: "前期低分保底 (+2)",
          summary:
            "开局低分阶段（班级正分均值 7 分），8% 不足 2 分时触发保底，稳定获得 +2 分。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              1: { score: 12 },
              2: { score: 10 },
              3: { score: 8 },
              4: { score: 6, inventory: ["coin"] },
              5: { score: 4 },
              6: { score: 2 },
            }),
        });
        break;

      case "mushroom":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "主动冲刺 (+1/3，保底+2)",
          summary:
            "琥珀四队（60分）使用冲刺蘑菇 +1/3（保底 +2，本局 +20分），一口气超越青岚三队。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: ["mushroom"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "主动闪避刺刺龟壳",
          summary:
            "榜首星辰一队主栏持有冲刺蘑菇，遭刺刺龟壳来袭时主动消耗闪避 -1/2 重击。",
          casterId: 1,
          attackerId: 5,
          incomingAttackKey: "spiny",
          setup: () =>
            makeBaseGroups({
              1: { inventory: ["mushroom", "coin"] },
              5: { inventory: ["spiny"] },
            }),
        });
        break;

      case "triple_mushroom":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "3次连续冲刺 (+1/6，保底+2)",
          summary:
            "翠羽五队（48分）连按 3 次三重冲刺蘑菇，每次 +1/6（保底 +2）稳步复利攀升，耐久 3→2→1→0。",
          casterId: 5,
          setup: () =>
            makeBaseGroups({
              5: { inventory: ["triple_mushroom"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "逐次闪避刺刺龟壳",
          summary:
            "榜首星辰一队主栏持三重冲刺蘑菇，消耗 1 次闪避刺刺龟壳后仍保留剩余次数。",
          casterId: 1,
          attackerId: 5,
          incomingAttackKey: "spiny",
          setup: () =>
            makeBaseGroups({
              1: { inventory: ["triple_mushroom"] },
              5: { inventory: ["spiny"] },
            }),
        });
        break;

      case "coin_shell":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "自身 +1/3（保底+4），上位各 +2",
          summary:
            "琥珀四队（第 4 名，60分）发动黄金龟壳：自身稳拿 +1/3（+20 → 80分，保底 +4），所有上位小组各小额 +2 分，直接缩小分差并反超！",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: ["coin_shell"] },
            }),
        });
        break;

      case "question":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "落后阵营齐加 +1/4（负分跳过）",
          summary:
            "青岚三队（第 3 名）发动 ？砖块：自身及所有合法落后组 +1/4，负分保护组自动跳过。",
          casterId: 3,
          setup: () =>
            makeBaseGroups({
              3: { inventory: ["question"] },
              5: { score: 40 },
              6: { score: -8, note: "负分保护" },
            }),
        });
        break;

      case "item_box":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "全场按 MKW 排名补货",
          summary:
            "琥珀四队先释放道具箱槽位再参与分发；满 3/3 背包的星辰一队与负分的绯樱六队自动跳过。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              1: { inventory: ["green", "coin", "banana"], note: "3/3 满背包" },
              2: { inventory: ["red"] },
              3: { inventory: [] },
              4: { inventory: ["item_box", "coin"] },
              5: { inventory: [] },
              6: { score: -6, inventory: [], note: "负分保护" },
            }),
        });
        break;

      case "green":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "主动随机发射 (-1/3)",
          summary:
            "合法他组 ≥ 6 组时排除末两名以保护落后组，不足 6 组时面向全体合法他组（本 6 组沙盒含 5 个他组，全体可选）随机命中 1 组 -1/3；可点「换随机结果」观察不同命中。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: ["green"] },
              5: { inventory: ["banana"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "主栏被动挡伤",
          summary:
            "向阳二队主栏持有绿龟壳，遭青岚三队红龟壳锁定时自动消耗绿龟壳挡下攻击。",
          casterId: 2,
          attackerId: 3,
          incomingAttackKey: "red",
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["green", "coin"] },
              3: { inventory: ["red"] },
            }),
        });
        break;

      case "triple_green":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "3发连发随机攻击",
          summary:
            "3 次绿龟壳耐久（3→2→1→0），每发按实时排名从随机目标池（合法他组 ≥ 6 排除末两名，不足 6 面向全体合法他组）锁定目标 -1/3。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: ["triple_green"] },
              3: { inventory: ["banana"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "三重逐次防御",
          summary:
            "向阳二队主栏持有三重绿龟壳，每次受击仅消耗 1 次耐久（3→2→1→0），可连续挡下 3 次攻击。",
          casterId: 2,
          attackerId: 3,
          incomingAttackKey: "red",
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["triple_green"] },
              3: { inventory: ["triple_red"] },
            }),
        });
        break;

      case "red":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "精准锁定正上方 (-1/3)",
          summary:
            "琥珀四队（60分）发射红龟壳直击正上方青岚三队（72分 -24 → 48分）并反超升至第 3 名。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: ["red"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "主栏被动挡伤",
          summary: "向阳二队主栏持有红龟壳，遭对手攻击时消耗红龟壳成功抵御。",
          casterId: 2,
          attackerId: 3,
          incomingAttackKey: "green",
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["red", "coin"] },
              3: { inventory: ["green"] },
            }),
        });
        break;

      case "triple_red":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "3发动态重算上位",
          summary:
            "连发 3 枚红龟壳：第 1 发击落青岚三队后，第 2、3 发自动改锁新正上方目标向阳二队！",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: ["triple_red"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "三重逐次防御",
          summary:
            "向阳二队主栏持有三重红龟壳，逐次消耗耐久抵御敌方来袭（3→2→1→0）。",
          casterId: 2,
          attackerId: 3,
          incomingAttackKey: "green",
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["triple_red"] },
              3: { inventory: ["triple_green"] },
            }),
        });
        break;

      case "banana":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "向后打击正下方 (-1/4)",
          summary:
            "青岚三队（第 3 名）投放香蕉皮，命中正下方琥珀四队（60分 -15 → 45分）并使其跌落第 5 名。",
          casterId: 3,
          setup: () =>
            makeBaseGroups({
              3: { inventory: ["banana"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "主栏被动挡伤",
          summary:
            "向阳二队主栏持有香蕉皮，遭青岚三队红龟壳袭击时自动挡下常规攻击。",
          casterId: 2,
          attackerId: 3,
          incomingAttackKey: "red",
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["banana", "coin"] },
              3: { inventory: ["red"] },
            }),
        });
        scenarios.push({
          id: "discard",
          mode: "active",
          label: "无目标弃置腾槽",
          summary:
            "绯樱六队已处于末位无合法下方目标：允许主动弃置香蕉皮腾出主道具栏，次要金币立刻晋升！",
          casterId: 6,
          setup: () =>
            makeBaseGroups({
              6: { inventory: ["banana", "coin"] },
            }),
        });
        break;

      case "triple_banana":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "3发向后动态重算",
          summary:
            "连续向后投放 3 枚香蕉皮：每次按实时排名锁定新的正下方小组，各扣 1/4。",
          casterId: 3,
          setup: () =>
            makeBaseGroups({
              3: { inventory: ["triple_banana"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "三重逐次防御",
          summary:
            "向阳二队主栏持有三重香蕉皮，逐次抵御敌方常规攻击（耐久 3→2→1→0）。",
          casterId: 2,
          attackerId: 3,
          incomingAttackKey: "red",
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["triple_banana"] },
              3: { inventory: ["triple_red"] },
            }),
        });
        scenarios.push({
          id: "discard",
          mode: "active",
          label: "无目标弃置腾槽",
          summary:
            "绯樱六队已处于末位无合法下方目标：允许主动弃置消耗次数腾出主道具栏，不再卡死主栏。",
          casterId: 6,
          setup: () =>
            makeBaseGroups({
              6: { inventory: ["triple_banana", "coin"] },
            }),
        });
        break;

      case "horn":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "震荡上下相邻 (-1/4)",
          summary:
            "青岚三队（第 3 名）鸣响超级喇叭，同时震伤正上方（向阳二队）与正下方（琥珀四队）各 -1/4。",
          casterId: 3,
          setup: () =>
            makeBaseGroups({
              3: { inventory: ["horn"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "反制刺刺龟壳",
          summary:
            "榜首星辰一队主栏持有超级喇叭，遭刺刺龟壳来袭时直接击碎蓝壳，保住全部积分！",
          casterId: 1,
          attackerId: 5,
          incomingAttackKey: "spiny",
          setup: () =>
            makeBaseGroups({
              1: { inventory: ["horn", "coin"] },
              5: { inventory: ["spiny"] },
            }),
        });
        break;

      case "bomb":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "范围爆炸波及相邻 (-1/4)",
          summary:
            "琥珀四队投出炸弹兵：从随机目标池（合法他组 ≥ 6 排除末两名，不足 6 面向全体合法他组）命中中心目标并连带炸伤其实际排名上下相邻组，各 -1/4。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: ["bomb"] },
            }),
        });
        scenarios.push({
          id: "defense",
          mode: "defense",
          label: "挡龟壳并连锁爆炸",
          summary:
            "青岚三队主栏炸弹兵挡下红龟壳，自身无伤但炸弹立刻引爆波及上下相邻组（#2、#4）各 -1/4！",
          casterId: 3,
          attackerId: 4,
          incomingAttackKey: "red",
          setup: () =>
            makeBaseGroups({
              3: { inventory: ["bomb"] },
              4: { inventory: ["red"] },
            }),
        });
        break;

      case "hammer":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "齐射前方最多 3 组 (-1/4)",
          summary:
            "翠羽五队（第 5 名）挥出锤子：从前方合法领先组（合法他组 ≥ 6 排除末两名，不足 6 面向全体合法他组）中随机锁定最多 3 组同时砸落 -1/4。",
          casterId: 5,
          setup: () =>
            makeBaseGroups({
              5: { inventory: ["hammer"] },
            }),
        });
        scenarios.push({
          id: "discard",
          mode: "active",
          label: "第一名无目标弃置",
          summary:
            "星辰一队已位居第 1 名无领先目标：允许主动弃置锤子腾出主道具栏，次要金币晋升！",
          casterId: 1,
          setup: () =>
            makeBaseGroups({
              1: { inventory: ["hammer", "coin"] },
            }),
        });
        break;

      case "spiny":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "破防炸弹连锁 & 榜首 -1/2",
          summary:
            "榜首星辰一队主栏持有炸弹兵：刺刺龟壳先摧毁炸弹引爆波及向阳二队，再对榜首造成 -1/2 重击！",
          casterId: 5,
          setup: () =>
            makeBaseGroups({
              1: { score: 148, inventory: ["bomb", "coin"] },
              3: { score: 76 },
              5: { inventory: ["spiny"] },
            }),
        });
        scenarios.push({
          id: "counter",
          mode: "active",
          label: "榜首超级喇叭反制",
          summary:
            "榜首星辰一队主栏持有超级喇叭（非基础防御）：刺刺龟壳无法摧毁它，反被喇叭正面击碎。",
          casterId: 5,
          setup: () =>
            makeBaseGroups({
              1: { inventory: ["horn", "coin"] },
              5: { inventory: ["spiny"] },
            }),
        });
        scenarios.push({
          id: "discard",
          mode: "active",
          label: "第一名无目标弃置",
          summary:
            "星辰一队已位居第 1 名无合法目标：允许主动弃置刺刺龟壳腾出主道具栏，不再卡死主栏！",
          casterId: 1,
          setup: () =>
            makeBaseGroups({
              1: { inventory: ["spiny", "coin"] },
            }),
        });
        break;

      case "fire_flower":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "3发火球 + 灼烧（0分保底）",
          summary:
            "3 发火球从随机目标池（合法他组 ≥ 6 排除末两名，不足 6 面向全体合法他组）命中 -1/4 并附加「灼烧」（2 轮每轮 -1～3 分，非负小组 0 分保底）。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: ["fire_flower"] },
            }),
        });
        break;

      case "ice_flower":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "3发冰球 + 冰冻限制",
          summary:
            "从未冻结的合法他组（≥ 6 组排除末两名，不足 6 组全体可选）随机攻击 -1/5 并施加「冰冻」：禁 All In、仅压低基础答题正收益至 +1（不吞随机事件奖励），尝试用道具解冻（不耗原道具但计本轮已用道具）。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              1: { inventory: ["coin"] },
              2: { inventory: ["mushroom"] },
              3: { inventory: ["coin_shell"] },
              4: { inventory: ["ice_flower"] },
              5: { inventory: ["feather"] },
              6: { inventory: ["coin"] },
            }),
        });
        break;

      case "boomerang_flower":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "上下相邻 -1/8 + 眩晕（可被基础防御抵挡）",
          summary:
            "青岚三队掷出回旋镖：不再命中前摧毁整组基础防御（向阳二队主栏绿龟壳可正常挡下第 1 发），命中目标各扣 -1/8 并施加眩晕（33% 反打自身，2 次定向攻击或 3 轮答题解除）。",
          casterId: 3,
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["green", "coin"] },
              3: { inventory: ["boomerang_flower"] },
              4: { inventory: ["coin"] },
            }),
        });
        break;

      case "kamek":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "随机 1~3 组负面状态",
          summary:
            "卡美克从随机目标池（合法他组 ≥ 6 排除末两名，不足 6 面向全体合法他组）点名 1~3 组施加随机负面状态；向阳二队主栏绿龟壳可尝试抵挡。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              1: { inventory: ["coin"] },
              2: { inventory: ["green"] },
              3: { inventory: ["mushroom"] },
              4: { inventory: ["kamek"] },
              5: { inventory: ["coin"] },
            }),
        });
        break;

      case "lightning":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "全领先雷击 + MKW 缩小帧",
          summary:
            "翠羽五队发动闪电：#1无敌星挡下、#2破绿壳并清空强力蘑菇且减半、#3幽灵防护挡下、#4减半清包，#6不受影响。",
          casterId: 5,
          setup: () =>
            makeBaseGroups({
              1: {
                inventory: ["coin"],
                itemEffect: { type: "star", roundsLeft: 2 },
              },
              2: {
                inventory: ["green", "power"],
                itemEffect: {
                  type: "power",
                  roundsLeft: 2,
                  totalAnswered: 1,
                  totalCorrect: 1,
                },
              },
              3: {
                inventory: ["banana"],
                booShield: 1,
                booRoundsLeft: 3,
              },
              4: { inventory: ["red", "coin"] },
              5: { inventory: ["lightning"] },
              6: { inventory: ["mushroom"] },
            }),
        });
        scenarios.push({
          id: "special_defenses",
          mode: "active",
          label: "巨大蘑菇 & 羽毛抗闪电",
          summary:
            "验证特殊防御抗闪电：#1巨大蘑菇保留 MKW 防闪电能力（剩余2轮不变）、#2羽毛自动闪避闪电并额外 +2 分、#3普通香蕉皮遭雷击减半清包！",
          casterId: 5,
          setup: () =>
            makeBaseGroups({
              1: {
                inventory: ["mega", "coin"],
                itemEffect: { type: "mega", roundsLeft: 2 },
              },
              2: {
                inventory: ["coin"],
                itemEffect: { featherDodge: 1 },
              },
              3: { inventory: ["banana"] },
              4: { inventory: ["red"] },
              5: { inventory: ["lightning"] },
              6: { inventory: ["mushroom"] },
            }),
        });
        break;

      case "blooper":
        scenarios.push({
          id: "front_rank",
          mode: "active",
          label: "前排施放 (InkLevel 3 · 120s)",
          summary:
            "向阳二队（第 2 名）施放鱿鱿：MKW InkLevel 3（1.0×），全场 6 组分数遮蔽为 ???，持续 120 秒。",
          casterId: 2,
          mkwTotal: 6,
          mkwMode: "24KartRace",
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["blooper"] },
            }),
        });
        scenarios.push({
          id: "mid_rank",
          mode: "active",
          label: "中后排施放 (InkLevel 2 · 90s)",
          summary:
            "翠羽五队（第 5 名）施放鱿鱿：MKW InkLevel 2（0.75×），全场分数遮蔽为 ???，持续 90 秒。",
          casterId: 5,
          mkwTotal: 6,
          mkwMode: "24KartRace",
          setup: () =>
            makeBaseGroups({
              5: { inventory: ["blooper"] },
            }),
        });
        scenarios.push({
          id: "back_rank",
          mode: "active",
          label: "大班后排 (InkLevel 1 · 60s)",
          summary:
            "模拟 12 组动态赛后排（第 11 名）施放鱿鱿：MKW InkLevel 1（0.5×），全场遮蔽持续 60 秒。",
          casterId: 6,
          mkwPosition: 11,
          mkwTotal: 12,
          mkwMode: "Dynamic",
          setup: () =>
            makeBaseGroups({
              6: { inventory: ["blooper"] },
            }),
        });
        break;

      case "boo":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "偷取上位最新道具 + 3轮防护",
          summary:
            "琥珀四队发动害羞幽灵：偷走青岚三队最新获得的无敌星，并获 3 轮幽灵防护（可测试来袭挡伤）。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              3: { inventory: ["green", "star"] },
              4: { inventory: ["boo"] },
            }),
        });
        scenarios.push({
          id: "empty_above",
          mode: "active",
          label: "上位无道具 → 改获冲刺蘑菇",
          summary:
            "正上方青岚三队库存为空时，害羞幽灵改为发放 1 枚冲刺蘑菇 + 3 轮幽灵防护。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              3: { inventory: [] },
              4: { inventory: ["boo"] },
            }),
        });
        break;

      case "feather":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "蓄力羽毛 + 闪避攻击/闪电并 +2",
          summary:
            "青岚三队启用羽毛获得 1 次外部攻击自动闪避（含闪电），成功闪避时额外获得 +2 分起跳抄近道奖励！",
          casterId: 3,
          setup: () =>
            makeBaseGroups({
              3: { inventory: ["feather"] },
            }),
        });
        break;

      case "star":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "净化灼烧 · 腾出主栏 · 2轮无敌",
          summary:
            "琥珀四队（64分）带「灼烧」与次要红龟壳发动无敌星：立刻净化灼烧并释放主栏，持续 2 轮全免疫（含闪电）；常规答对 +4+15%总分（封顶+12，保底+4），All In 免风险×2（保底+4），答错保分，超车压制 -1/4！",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["banana"] },
              3: { score: 66, inventory: ["green"] },
              4: {
                score: 64,
                inventory: ["star", "red"],
                competitionEffects: { burn: { remaining: 2 } },
              },
            }),
        });
        break;

      case "mega":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "净化灼烧 · 锁定主栏 · 2轮巨大化（防闪电）",
          summary:
            "琥珀四队（64分）带「灼烧」与次要红龟壳发动巨大蘑菇：净化灼烧并锁定主栏 2 轮，保留防常规攻击、刺刺龟壳与闪电能力，超车压制 -1/4；常规答对固定 +4（不提供 All In 零风险保分或总分翻倍）。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["banana"] },
              3: { score: 66, inventory: ["green"] },
              4: {
                score: 64,
                inventory: ["mega", "red"],
                competitionEffects: { burn: { remaining: 2 } },
              },
            }),
        });
        break;

      case "bullet":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "自适应追赶（6组冲1名 + 保留羽毛）",
          summary:
            "翠羽五队（48分，带羽毛闪避）发射炮弹刺客：按 max(1, floor(总组数/4)) 在 6 组中向前冲 1 名至琥珀四队 +1（61分，12组冲3名），且完整保留羽毛闪避！",
          casterId: 5,
          setup: () =>
            makeBaseGroups({
              5: {
                inventory: ["bullet"],
                itemEffect: { featherDodge: 1 },
              },
            }),
        });
        scenarios.push({
          id: "near_top",
          mode: "active",
          label: "第2名冲顶（直超第1名 +1）",
          summary:
            "向阳二队（96分）向前冲 1 名直接越过第 1 名星辰一队（120分 → 121分）登顶！",
          casterId: 2,
          setup: () =>
            makeBaseGroups({
              2: { inventory: ["bullet"] },
            }),
        });
        break;

      case "power":
        scenarios.push({
          id: "active",
          mode: "active",
          label: "锁定主栏 3 轮 · 答对追至上位常规+1",
          summary:
            "琥珀四队激活强力冲刺蘑菇并锁定主栏 3 轮；常规答对追至紧邻上位常规结算后分数 +1（不蹭对方 All In / 无敌星翻倍，被冰冻或麻痹时不触发），答错照扣 1 轮。",
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: ["power", "coin"] },
            }),
        });
        break;

      default:
        scenarios.push({
          id: "active",
          mode: "active",
          label: "主动发动演示",
          summary: `演练 ${meta.name} 的真实道具效果。`,
          casterId: 4,
          setup: () =>
            makeBaseGroups({
              4: { inventory: [itemKey] },
            }),
        });
        break;
    }

    return scenarios;
  }

  function listScenarios(itemKey) {
    return buildScenarios(itemKey).map(({ id, label, summary, mode }) =>
      Object.freeze({ id, label, summary, mode }),
    );
  }

  function isRandomItem(itemKey) {
    return RANDOM_ITEMS.has(itemKey);
  }

  function create(itemKey, options = {}) {
    if (!ITEM_META[itemKey]) {
      throw new Error("未知道具：" + itemKey);
    }
    const scenarios = buildScenarios(itemKey);
    const scenario =
      scenarios.find((s) => s.id === options.scenarioId) || scenarios[0];
    const seed =
      Number.isInteger(options.seed) && options.seed > 0
        ? options.seed >>> 0
        : DEFAULT_SEEDS[itemKey] || 4242;
    const groups = scenario.setup();
    return {
      itemKey,
      scenarioId: scenario.id,
      scenario: Object.freeze({
        id: scenario.id,
        mode: scenario.mode,
        label: scenario.label,
        summary: scenario.summary,
        casterId: scenario.casterId,
        attackerId: scenario.attackerId || null,
        incomingAttackKey: scenario.incomingAttackKey || null,
        mkwPosition: scenario.mkwPosition || null,
        mkwTotal: scenario.mkwTotal || null,
        mkwMode: scenario.mkwMode || "24KartRace",
      }),
      seed,
      rng: createPrng(seed),
      stepCount: 0,
      casterId: scenario.casterId,
      groups,
      blooperMasked: false,
      blooperInfo: null,
      lastResult: null,
    };
  }

  function reset(sandbox, options = {}) {
    const nextScenarioId = options.scenarioId || sandbox.scenarioId;
    const nextSeed =
      Number.isInteger(options.seed) && options.seed > 0
        ? options.seed >>> 0
        : sandbox.seed;
    const fresh = create(sandbox.itemKey, {
      scenarioId: nextScenarioId,
      seed: nextSeed,
    });
    Object.assign(sandbox, fresh);
    return snapshot(sandbox);
  }

  function reroll(sandbox) {
    const nextSeed = (Math.imul(sandbox.seed, 1664525) + 1013904223) >>> 0 || 1;
    return reset(sandbox, { seed: nextSeed });
  }

  function findGroup(sandbox, id) {
    return sandbox.groups.find((g) => g.id === id) || null;
  }

  function primaryItemCharges(sandbox) {
    const caster = findGroup(sandbox, sandbox.casterId);
    const main = caster?.inventory?.[0];
    if (!main || main.key !== sandbox.itemKey) return 0;
    return Math.max(0, Number(main.charges) || 0);
  }

  function canStep(sandbox) {
    const caster = findGroup(sandbox, sandbox.casterId);
    if (!caster) return false;
    if (sandbox.scenario.mode === "defense") {
      return primaryItemCharges(sandbox) > 0;
    }
    const main = caster.inventory?.[0];
    if (!main || main.key !== sandbox.itemKey) return false;
    if (
      (sandbox.itemKey === "mega" || sandbox.itemKey === "power") &&
      caster.itemEffect?.type === sandbox.itemKey
    ) {
      return false;
    }
    return Number(main.charges) > 0;
  }

  function getAvailableActions(sandbox) {
    const actions = [];
    const caster = findGroup(sandbox, sandbox.casterId);
    const fx = getCompetitionEffects();

    if (sandbox.blooperMasked) {
      actions.push({
        id: "lift_blooper",
        label: "解除墨汁遮蔽",
        tone: "primary",
        hint: "提前模拟遮蔽结束，恢复 6 组真实比分显示",
        enabled: true,
      });
    }

    if (sandbox.itemKey === "power" && caster?.itemEffect?.type === "power") {
      actions.push({
        id: "answer_correct",
        label: `模拟一轮答对（追至上位常规+1 · 剩${caster.itemEffect.roundsLeft}轮）`,
        tone: "positive",
        hint: "常规答对追至紧邻上位常规结算后 +1（不蹭对方 All In / 无敌星翻倍，冰冻/麻痹时不触发）",
        enabled: true,
      });
      actions.push({
        id: "answer_wrong",
        label: "模拟一轮答错（照扣1轮）",
        tone: "neutral",
        hint: "答错不触发追赶，但仍消耗 1 轮有效次数（共 3 轮）",
        enabled: true,
      });
    }

    if (sandbox.itemKey === "star" && caster?.itemEffect?.type === "star") {
      actions.push({
        id: "incoming_attack",
        label: "模拟敌方来袭（免疫）",
        tone: "defense",
        hint: "无敌星有效期内免疫一切常规与刺刺龟壳攻击，且不减少剩余轮次",
        enabled: true,
      });
      actions.push({
        id: "incoming_lightning",
        label: "模拟闪电来袭（免疫）",
        tone: "defense",
        hint: "无敌星有效期内免疫闪电，积分与背包完好无损",
        enabled: true,
      });
      actions.push({
        id: "answer_correct",
        label: "模拟常规答对（+4+15%封顶+12）",
        tone: "positive",
        hint: "常规答对获得基础 +4 + 15% 总分（封顶 +12，保底 +4），超车压制 -1/4",
        enabled: true,
      });
      actions.push({
        id: "answer_allin",
        label: "模拟 All In 答对（免风险×2）",
        tone: "positive",
        hint: "无敌状态下 All In 答对免风险且总分 ×2（保底 +4）",
        enabled: true,
      });
      actions.push({
        id: "answer_wrong",
        label: "模拟 All In 答错（全额保分）",
        tone: "neutral",
        hint: "无敌状态下即便 All In 答错也全额保分不清零",
        enabled: true,
      });
    }

    if (sandbox.itemKey === "mega" && caster?.itemEffect?.type === "mega") {
      actions.push({
        id: "incoming_attack",
        label: "模拟敌方来袭（免疫）",
        tone: "defense",
        hint: "巨大蘑菇有效期内免疫常规攻击与刺刺龟壳且不减轮次",
        enabled: true,
      });
      actions.push({
        id: "incoming_lightning",
        label: "模拟闪电来袭（MKW 免疫）",
        tone: "defense",
        hint: "巨大蘑菇保留 MKW 原版防闪电能力，剩余轮次不变",
        enabled: true,
      });
      actions.push({
        id: "answer_correct",
        label: "模拟常规答对（固定+4 + 超车压制）",
        tone: "positive",
        hint: "常规答对固定 +4 分，超车时破除被超组基础防御并压制 -1/4",
        enabled: true,
      });
      actions.push({
        id: "answer_wrong",
        label: "模拟常规答错（消耗1轮）",
        tone: "neutral",
        hint: "巨大蘑菇不提供 All In 零风险保分；常规答错 +0 并推进 1 轮",
        enabled: true,
      });
    }

    if (sandbox.itemKey === "boo" && Number(caster?.booShield || 0) > 0) {
      actions.push({
        id: "incoming_attack",
        label: "模拟敌方来袭（幽灵挡伤）",
        tone: "defense",
        hint: "害羞幽灵 3 轮防护自动挡下攻击，且不减少剩余轮次",
        enabled: true,
      });
      actions.push({
        id: "answer_round",
        label: `模拟一轮答题（防护剩${caster.booRoundsLeft || 1}轮）`,
        tone: "neutral",
        hint: "每次正式答题倒计时 -1 轮，归零后防护解除",
        enabled: true,
      });
    }

    if (sandbox.itemKey === "feather" && sandbox.stepCount > 0) {
      const hasDodge = Number(caster?.itemEffect?.featherDodge || 0) > 0;
      actions.push({
        id: "incoming_attack",
        label: hasDodge
          ? "模拟敌方来袭（闪避并 +2）"
          : "再次敌方来袭（验证仅限1次）",
        tone: hasDodge ? "defense" : "danger",
        hint: hasDodge
          ? "羽毛自动跃起闪避本次攻击并额外获得 +2 分起跳抄近道奖励"
          : "羽毛已耗尽，再次受击将正常扣分",
        enabled: true,
      });
      if (hasDodge) {
        actions.push({
          id: "incoming_lightning",
          label: "模拟闪电来袭（闪避闪电 +2）",
          tone: "defense",
          hint: "羽毛同样可自动闪避闪电，并额外获得 +2 分奖励",
          enabled: true,
        });
      }
    }

    const frozenGroup = fx
      ? sandbox.groups.find((g) => fx.has(g, "freeze"))
      : null;
    const dizzyGroup = fx
      ? sandbox.groups.find((g) => fx.has(g, "dizziness"))
      : null;
    const answerTickGroup = fx
      ? sandbox.groups.find(
          (g) =>
            fx.has(g, "burn") ||
            fx.has(g, "poison") ||
            fx.has(g, "paralysis") ||
            fx.has(g, "freeze") ||
            fx.has(g, "dizziness"),
        )
      : null;

    if (
      ["fire_flower", "ice_flower", "boomerang_flower", "kamek"].includes(
        sandbox.itemKey,
      ) &&
      answerTickGroup
    ) {
      const label =
        sandbox.itemKey === "fire_flower"
          ? "模拟一轮答题（触发灼烧）"
          : sandbox.itemKey === "ice_flower"
            ? "模拟一轮答题（冰冻限+1）"
            : sandbox.itemKey === "boomerang_flower"
              ? "模拟一轮答题（眩晕倒计时）"
              : "模拟一轮答题（结算负面状态）";
      actions.push({
        id: "answer_round",
        label,
        tone: "status",
        hint: "推进 1 轮答题，查看持续状态的扣分/限益（0分保底）与剩余轮次",
        enabled: true,
      });
    }

    if (frozenGroup && ["ice_flower", "kamek"].includes(sandbox.itemKey)) {
      actions.push({
        id: "frozen_use",
        label: `模拟 ${frozenGroup.name} 用道具（解冻·计本轮已用）`,
        tone: "defense",
        hint: "冰冻状态尝试主动用道具会取消本次使用并立即解冻，原道具不消耗但计为本轮已用道具",
        enabled: true,
      });
    }

    if (dizzyGroup && ["boomerang_flower", "kamek"].includes(sandbox.itemKey)) {
      actions.push({
        id: "dizzy_use",
        label: `模拟 ${dizzyGroup.name} 用攻击道具（33%反打）`,
        tone: "status",
        hint: "眩晕下定向攻击有 33% 概率反打自己，持续 2 次定向攻击或 3 轮答题后自然解除",
        enabled: true,
      });
    }

    return actions;
  }

  function snapshot(sandbox) {
    return {
      itemKey: sandbox.itemKey,
      itemName: itemName(sandbox.itemKey),
      scenarioId: sandbox.scenarioId,
      scenario: sandbox.scenario,
      seed: sandbox.seed,
      stepCount: sandbox.stepCount,
      casterId: sandbox.casterId,
      canStep: canStep(sandbox),
      remainingCharges: primaryItemCharges(sandbox),
      blooperMasked: sandbox.blooperMasked,
      blooperInfo: sandbox.blooperInfo,
      groups: snapshotGroups(sandbox.groups),
      actions: getAvailableActions(sandbox),
      lastResult: sandbox.lastResult,
    };
  }

  function pushOutcome(outcomes, entry) {
    const existing = outcomes.findIndex((o) => o.groupId === entry.groupId);
    if (existing >= 0) {
      // Prefer concrete hit/defend/explode outcomes over passive caster tag when the caster itself is splashed.
      if (outcomes[existing].role === "caster" && entry.role !== "caster") {
        outcomes[existing] = {
          ...outcomes[existing],
          ...entry,
          detail: `${outcomes[existing].detail}；${entry.detail}`,
        };
        return;
      }
      outcomes[existing] = {
        ...outcomes[existing],
        ...entry,
        scoreDelta:
          (Number(outcomes[existing].scoreDelta) || 0) +
          (Number(entry.scoreDelta) || 0),
        detail: `${outcomes[existing].detail}；${entry.detail}`,
      };
      return;
    }
    outcomes.push(entry);
  }

  function detonateBomb(sandbox, holder, sourceGroup, reason, trace) {
    const ranked = ordered(sandbox.groups);
    const idx = ranked.findIndex((g) => g.id === holder.id);
    if (idx < 0) return [];
    const neighbors = [ranked[idx - 1], ranked[idx + 1]].filter(
      (t) => t && t.id !== holder.id && eligible(t),
    );
    trace.soundSlots.push("item_bomb");
    if (!neighbors.length) {
      trace.logEntries.push(
        `连锁爆炸：${holder.name} 的炸弹兵因${reason}引爆，但附近无合法波及目标。`,
      );
      return [];
    }
    trace.logEntries.push(
      `连锁爆炸：${holder.name} 的炸弹兵因${reason}立刻引爆，波及相邻组 ${neighbors.map((n) => n.name).join("、")}（持有者自身无伤）。`,
    );
    for (const neighbor of neighbors) {
      resolveAttackOnTarget(
        sandbox,
        sourceGroup || holder,
        neighbor,
        "bomb",
        4,
        trace,
        { isExplosionChain: true },
      );
    }
    return neighbors;
  }

  function destroyPrimaryBasicDefense(
    sandbox,
    target,
    attacker,
    reason,
    trace,
  ) {
    const main = target?.inventory?.[0];
    if (!main || !BASIC_DEFENSE_KEYS.has(main.key)) return null;
    const destroyedKey = main.key;
    target.inventory.splice(0, 1);
    trace.logEntries.push(
      `破防摧毁：${target.name} 主栏「${itemName(destroyedKey)}」被${reason}整组摧毁！`,
    );
    if (destroyedKey === "bomb") {
      detonateBomb(sandbox, target, attacker, `${reason}摧毁炸弹兵`, trace);
    }
    return destroyedKey;
  }

  function resolveAttackOnTarget(
    sandbox,
    attacker,
    target,
    attackKey,
    denominator,
    trace,
    options = {},
  ) {
    if (!eligible(target)) {
      trace.logEntries.push(
        `跳过目标：${target.name} 当前为负分保护状态，免疫道具攻击。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "skip",
        motionKind: "defend",
        motionKey: attackKey,
        motionLabel: "负分保护",
        badgeText: "负分保护",
        badgeTone: "neutral",
        scoreDelta: 0,
        detail: "负分保护免疫攻击",
      });
      return { blocked: true, reason: "ineligible", loss: 0 };
    }

    const policy = getDefensePolicy();
    const fx = getCompetitionEffects();
    const isSpinyHorn =
      attackKey === "spiny" && target.inventory?.[0]?.key === "horn";

    if (!isSpinyHorn && attackKey === "spiny") {
      destroyPrimaryBasicDefense(
        sandbox,
        target,
        attacker,
        itemName(attackKey),
        trace,
      );
    }

    const decision = policy.choose(target, attackKey, {
      eligible: true,
      shellAttack:
        target.inventory?.[0]?.key === "bomb" &&
        SHELL_ATTACK_KEYS.has(attackKey),
      ignorePrimary: !!options.ignorePrimary,
    });

    if (decision === "timed-ghost") {
      trace.soundSlots.push("item_defend");
      trace.logEntries.push(
        `防御成功：${target.name} 的害羞幽灵防护挡下${itemName(attackKey)}（剩余 ${target.booRoundsLeft} 轮不扣减）。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: attackKey,
        motionLabel: "幽灵防护挡伤",
        badgeText: "幽灵挡伤",
        badgeTone: "defense",
        scoreDelta: 0,
        detail: `害羞幽灵挡下 ${itemName(attackKey)}`,
      });
      return { blocked: true, reason: decision, loss: 0 };
    }

    if (decision === "feather") {
      target.itemEffect.featherDodge = Math.max(
        0,
        Number(target.itemEffect.featherDodge || 0) - 1,
      );
      if (target.itemEffect.featherDodge <= 0)
        delete target.itemEffect.featherDodge;
      if (!Object.keys(target.itemEffect).length) target.itemEffect = null;
      const prevScore = target.score;
      target.score = prevScore + 2;
      target.displayScore = target.score;
      trace.soundSlots.push("item_defend");
      trace.logEntries.push(
        `自动闪避：${target.name} 触发羽毛高高跃起，完美闪避${itemName(attackKey)}并抄近道额外 +2 分（${prevScore}分 → ${target.score}分，羽毛次数耗尽）。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: "feather",
        motionLabel: "羽毛自动闪避 +2",
        badgeText: "羽毛闪避 +2",
        badgeTone: "defense",
        scoreDelta: 2,
        detail: `羽毛闪避 ${itemName(attackKey)} 并 +2 (${prevScore} → ${target.score})`,
      });
      return { blocked: true, reason: decision, loss: 0, bonus: 2 };
    }

    if (decision === "persistent") {
      const pType = target.itemEffect.type;
      const pName = itemName(pType);
      trace.soundSlots.push("item_defend");
      trace.logEntries.push(
        `状态免疫：${target.name} 处于「${pName}」状态，完全抵挡${itemName(attackKey)}（剩余 ${target.itemEffect.roundsLeft} 轮不扣减）。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: pType,
        motionLabel: `${pName}免疫`,
        badgeText: `${pName}免疫`,
        badgeTone: "defense",
        scoreDelta: 0,
        detail: `${pName}免疫 ${itemName(attackKey)}`,
      });
      return { blocked: true, reason: decision, loss: 0 };
    }

    if (decision === "ghost") {
      target.booShield = Math.max(0, Number(target.booShield || 0) - 1);
      trace.soundSlots.push("item_defend");
      trace.logEntries.push(
        `防御成功：${target.name} 消耗害羞幽灵保护挡下${itemName(attackKey)}。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: attackKey,
        motionLabel: "幽灵保护挡伤",
        badgeText: "幽灵挡伤",
        badgeTone: "defense",
        scoreDelta: 0,
        detail: `幽灵保护挡下 ${itemName(attackKey)}`,
      });
      return { blocked: true, reason: decision, loss: 0 };
    }

    if (decision === "bomb") {
      target.inventory.splice(0, 1);
      trace.soundSlots.push("item_defend");
      trace.logEntries.push(
        `炸弹防御：${target.name} 以主栏「炸弹兵」挡下${itemName(attackKey)}，自身无伤并触发爆炸！`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: "bomb",
        motionLabel: "炸弹挡伤并引爆",
        badgeText: "挡伤引爆",
        badgeTone: "defense",
        scoreDelta: 0,
        detail: `主栏炸弹挡下 ${itemName(attackKey)}`,
      });
      detonateBomb(sandbox, target, attacker, "防御龟壳", trace);
      return { blocked: true, reason: decision, loss: 0 };
    }

    if (decision === "inventory") {
      const defKey = target.inventory[0].key;
      const consumed = consumeSlot(target, 0, 1);
      trace.soundSlots.push("item_defend");
      const remainNote =
        consumed && !consumed.removed
          ? `（剩 ${consumed.remaining} 次）`
          : "（已耗尽）";
      trace.logEntries.push(
        `防御成功：${target.name} 消耗主栏「${itemName(defKey)}」挡下${itemName(attackKey)}${remainNote}。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: defKey,
        motionLabel: `已防御 · ${itemName(defKey)}`,
        badgeText: "已防御",
        badgeTone: "defense",
        scoreDelta: 0,
        detail: `${itemName(defKey)} 挡下 ${itemName(attackKey)}${remainNote}`,
      });
      return { blocked: true, reason: decision, loss: 0 };
    }

    if (decision === "pending-mushroom") {
      const defKey = target.inventory[0].key;
      const consumed = consumeSlot(target, 0, 1);
      trace.soundSlots.push("item_defend");
      const remainNote =
        consumed && !consumed.removed
          ? `（剩 ${consumed.remaining} 次）`
          : "（已耗尽）";
      trace.logEntries.push(
        `主动闪避：${target.name} 主动消耗主栏「${itemName(defKey)}」成功闪避刺刺龟壳${remainNote}！`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: defKey,
        motionLabel: `蘑菇闪避刺龟壳`,
        badgeText: "蘑菇闪避",
        badgeTone: "defense",
        scoreDelta: 0,
        detail: `${itemName(defKey)} 闪避刺刺龟壳${remainNote}`,
      });
      return { blocked: true, reason: decision, loss: 0 };
    }

    // Attack lands!
    if (!denominator) {
      return { blocked: false, reason: "hit", loss: 0 };
    }
    const beforeScore = target.score;
    const loss = roundFraction(beforeScore, denominator);
    target.score = beforeScore - loss;
    target.displayScore = target.score;

    let statusNote = "";
    if (attackKey === "fire_flower" && fx) {
      const applied = applyNegativeStatus(target, "burn", fx);
      if (applied) statusNote = " + 灼烧(2轮)";
    } else if (attackKey === "ice_flower" && fx) {
      const applied = applyNegativeStatus(target, "freeze", fx);
      if (applied) statusNote = " + 冰冻(2轮)";
    } else if (attackKey === "boomerang_flower" && fx) {
      const applied = applyNegativeStatus(target, "dizziness", fx);
      if (applied) statusNote = " + 眩晕(2次/3轮)";
    }

    const hitPrefix = options.isExplosionChain ? "爆炸波及" : "命中目标";
    trace.logEntries.push(
      `${hitPrefix}：${target.name} ${beforeScore}分 → ${target.score}分（-${loss}，-1/${denominator}）${statusNote}。`,
    );
    const hitTitle = options.motionTitleOverride || itemName(attackKey);
    const hitMotionKey =
      options.motionKeyOverride ||
      (attackKey === "normal" ? "star" : attackKey);
    pushOutcome(trace.outcomes, {
      groupId: target.id,
      groupName: target.name,
      role: options.isExplosionChain ? "explode" : "hit",
      motionKind: "hit",
      motionKey: hitMotionKey,
      motionLabel: options.isExplosionChain
        ? `炸弹波及 -${loss}`
        : `${hitTitle} -${loss}${statusNote}`,
      badgeText: loss > 0 ? `-${loss}${statusNote}` : statusNote || "命中",
      badgeTone: "negative",
      scoreDelta: -loss,
      detail: `${beforeScore} → ${target.score}${statusNote}`,
    });
    return { blocked: false, reason: "hit", loss };
  }

  function resolveLightningOnTarget(
    sandbox,
    target,
    rankedNow,
    trace,
    thunderFrames = null,
  ) {
    const pos1 = Math.max(
      1,
      rankedNow.findIndex((g) => g.id === target.id) + 1,
    );
    const rp = resolveMkwParam(pos1, rankedNow.length);
    if (Array.isArray(thunderFrames)) {
      thunderFrames.push({
        groupId: target.id,
        name: target.name,
        rank: rp.rank + 1,
        thunderFrame: rp.thunderFrame,
      });
    }
    if (
      Number(target.booRoundsLeft || 0) > 0 &&
      Number(target.booShield || 0) > 0
    ) {
      trace.soundSlots.push("item_defend");
      trace.logEntries.push(
        `闪电受阻：${target.name} 的害羞幽灵防护挡下闪电（剩余 ${target.booRoundsLeft} 轮不变，MKW 缩小帧 ${rp.thunderFrame}f 未生效）！`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: "lightning",
        motionLabel: "幽灵挡下闪电",
        badgeText: "幽灵挡闪电",
        badgeTone: "defense",
        scoreDelta: 0,
        detail: "害羞幽灵挡下闪电",
      });
      return { blocked: true, reason: "timed-ghost" };
    }
    if (Number(target.itemEffect?.featherDodge || 0) > 0) {
      target.itemEffect.featherDodge = Math.max(
        0,
        Number(target.itemEffect.featherDodge || 0) - 1,
      );
      if (target.itemEffect.featherDodge <= 0)
        delete target.itemEffect.featherDodge;
      if (!Object.keys(target.itemEffect).length) target.itemEffect = null;
      const prevScore = target.score;
      target.score = prevScore + 2;
      target.displayScore = target.score;
      trace.soundSlots.push("item_defend");
      trace.logEntries.push(
        `闪避闪电：${target.name} 触发羽毛高高跃起避开闪电，保住积分与背包并额外 +2 分（${prevScore}分 → ${target.score}分，MKW 缩小帧 ${rp.thunderFrame}f 未生效）！`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: "feather",
        motionLabel: "羽毛闪避闪电 +2",
        badgeText: "羽毛闪闪电 +2",
        badgeTone: "defense",
        scoreDelta: 2,
        detail: `羽毛闪避闪电并 +2 (${prevScore} → ${target.score})`,
      });
      return { blocked: true, reason: "feather", bonus: 2 };
    }
    if (["star", "mega"].includes(target.itemEffect?.type)) {
      const pName = itemName(target.itemEffect.type);
      trace.soundSlots.push("item_defend");
      trace.logEntries.push(
        `闪电受阻：${target.name} 的「${pName}」免疫闪电攻击（剩余 ${target.itemEffect.roundsLeft} 轮不变）！`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: "lightning",
        motionLabel: `${pName}挡下闪电`,
        badgeText: `${pName}挡闪电`,
        badgeTone: "defense",
        scoreDelta: 0,
        detail: `${pName}挡下闪电`,
      });
      return { blocked: true, reason: "persistent" };
    }
    if (Number(target.booShield || 0) > 0) {
      target.booShield = Math.max(0, target.booShield - 1);
      if (target.booShield === 0) target.booRoundsLeft = 0;
      trace.soundSlots.push("item_defend");
      trace.logEntries.push(
        `闪电受阻：${target.name} 消耗害羞幽灵保护挡下闪电！（MKW 缩小帧 ${rp.thunderFrame}f 未生效）`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: "lightning",
        motionLabel: "幽灵挡下闪电",
        badgeText: "幽灵挡闪电",
        badgeTone: "defense",
        scoreDelta: 0,
        detail: "害羞幽灵挡下闪电",
      });
      return { blocked: true, reason: "ghost" };
    }
    const prevScore = target.score;
    const loss = roundFraction(prevScore, 2);
    const hadItems = target.inventory.map((it) => itemName(it.key));
    const hadPower = target.itemEffect?.type === "power";
    target.score = prevScore - loss;
    target.displayScore = target.score;
    target.inventory = [];
    if (hadPower) target.itemEffect = null;
    const extras = [];
    if (hadItems.length) extras.push(`清空道具[${hadItems.join("、")}]`);
    if (hadPower) extras.push("强制解除强力冲刺蘑菇");
    trace.logEntries.push(
      `雷击命中：${target.name} ${prevScore}分 → ${target.score}分（-1/2，普通龟壳无效），${extras.join("、") || "背包已空"}；MKW 缩小帧 ${rp.thunderFrame}f。`,
    );
    pushOutcome(trace.outcomes, {
      groupId: target.id,
      groupName: target.name,
      role: "hit",
      motionKind: "hit",
      motionKey: "lightning",
      motionLabel: `闪电 -${loss} · 清包`,
      badgeText: `-${loss} · 清包`,
      badgeTone: "negative",
      scoreDelta: -loss,
      detail: `${prevScore} → ${target.score}，${extras.join("、")}`,
    });
    return { blocked: false, reason: "hit", loss };
  }

  function detectOvertakePunish(sandbox, actor, beforeOrderIds, trace) {
    if (!actor?.itemEffect || !["star", "mega"].includes(actor.itemEffect.type))
      return;
    const afterOrderIds = ordered(sandbox.groups).map((g) => g.id);
    const beforeIdx = beforeOrderIds.indexOf(actor.id);
    const afterIdx = afterOrderIds.indexOf(actor.id);
    if (afterIdx < 0 || beforeIdx < 0 || afterIdx >= beforeIdx) return;
    const passedIds = beforeOrderIds
      .slice(afterIdx, beforeIdx)
      .filter((id) => id !== actor.id);
    const reason =
      actor.itemEffect.type === "star" ? "无敌星超车" : "巨大蘑菇超车";
    for (const id of passedIds) {
      const target = findGroup(sandbox, id);
      if (!target || !eligible(target)) continue;
      destroyPrimaryBasicDefense(sandbox, target, actor, reason, trace);
      resolveAttackOnTarget(sandbox, actor, target, "normal", 4, trace, {
        motionKeyOverride: actor.itemEffect.type,
        motionTitleOverride: "超车压制",
      });
    }
  }

  function runDefenseScenario(sandbox) {
    const before = snapshotGroups(sandbox.groups);
    const defender = findGroup(sandbox, sandbox.casterId);
    const attacker =
      findGroup(sandbox, sandbox.scenario.attackerId) ||
      sandbox.groups.find((g) => g.id !== defender.id);
    const attackKey = sandbox.scenario.incomingAttackKey || "red";
    const bp = getItemBlueprints()?.[attackKey] || { denominator: 3 };
    const trace = {
      outcomes: [],
      logEntries: [],
      soundSlots: [],
    };
    const defenderRank = before.find((g) => g.id === defender.id)?.rank || 1;
    if (attacker?.inventory?.[0]?.key === attackKey) {
      consumeSlot(attacker, 0, 1);
    } else if (
      attacker?.inventory?.[0]?.key &&
      attacker.inventory[0].key.endsWith(`_${attackKey}`)
    ) {
      consumeSlot(attacker, 0, 1);
    }
    trace.logEntries.push(
      `敌方来袭：${attacker.name} 朝第 ${defenderRank} 名 ${defender.name} 发动「${itemName(attackKey)}」！`,
    );
    pushOutcome(trace.outcomes, {
      groupId: attacker.id,
      groupName: attacker.name,
      role: "caster",
      motionKind: "use",
      motionKey: attackKey,
      motionLabel: `${itemName(attackKey)} · 发起进攻`,
      badgeText: `发动 ${itemName(attackKey)}`,
      badgeTone: "neutral",
      scoreDelta: 0,
      detail: `发起 ${itemName(attackKey)} 攻击`,
    });
    resolveAttackOnTarget(
      sandbox,
      attacker,
      defender,
      attackKey,
      bp.denominator || 3,
      trace,
    );
    sandbox.stepCount++;
    const after = snapshotGroups(sandbox.groups, before);
    const result = {
      casterId: defender.id,
      itemKey: sandbox.itemKey,
      actionLabel: `${itemName(sandbox.itemKey)} · 防御演练`,
      before,
      after,
      outcomes: trace.outcomes.map((o) => {
        const gAfter = after.find((g) => g.id === o.groupId);
        return { ...o, rankDelta: gAfter?.rankDelta || 0 };
      }),
      logEntries: trace.logEntries,
      soundSlots: trace.soundSlots.length ? trace.soundSlots : ["item_defend"],
      mkwParam: null,
      blooperMasked: sandbox.blooperMasked,
      blooperInfo: sandbox.blooperInfo,
      remainingCharges: primaryItemCharges(sandbox),
      stepCount: sandbox.stepCount,
    };
    sandbox.lastResult = result;
    return result;
  }

  function step(sandbox, options = {}) {
    if (!canStep(sandbox)) {
      if (options.autoReset) {
        reset(sandbox);
      } else {
        return {
          skipped: true,
          reason: "already_completed",
          casterId: sandbox.casterId,
          itemKey: sandbox.itemKey,
          actionLabel: `${itemName(sandbox.itemKey)} · 演示已完成`,
          before: snapshotGroups(sandbox.groups),
          after: snapshotGroups(sandbox.groups),
          outcomes: [],
          logEntries: ["本轮演示已完成，可点击「重新演示」或「重置沙盒」。"],
          soundSlots: [],
          mkwParam: null,
          blooperMasked: sandbox.blooperMasked,
          blooperInfo: sandbox.blooperInfo,
          remainingCharges: primaryItemCharges(sandbox),
          stepCount: sandbox.stepCount,
        };
      }
    }

    if (sandbox.scenario.mode === "defense") {
      return runDefenseScenario(sandbox);
    }

    const key = sandbox.itemKey;
    const blueprints = getItemBlueprints() || {};
    const bp = blueprints[key];
    if (!bp) throw new Error("未注册的道具蓝图：" + key);

    const targetsApi = getItemTargets();
    const fx = getCompetitionEffects();
    const drawPolicy = getItemDrawPolicy();

    const before = snapshotGroups(sandbox.groups);
    const rankedNow = ordered(sandbox.groups);
    const caster = findGroup(sandbox, sandbox.casterId);
    const position = rankedNow.findIndex((g) => g.id === caster.id);
    const beforeOrderIds = rankedNow.map((g) => g.id);

    const trace = {
      outcomes: [],
      logEntries: [],
      soundSlots: [itemSound(key)],
    };
    let mkwParam = null;

    const context = {
      group: caster,
      ranking: rankedNow,
      position,
      others: sandbox.groups.filter((g) => g.id !== caster.id && eligible(g)),
    };

    const randomPool = selectRandomCandidates(rankedNow, caster, eligible);
    const eligibleOtherCount = rankedNow.filter(
      (g) => g.id !== caster.id && eligible(g),
    ).length;
    const randomPoolRule =
      eligibleOtherCount >= 6
        ? "合法他组 ≥ 6，排除末两名保护落后组"
        : "合法他组不足 6 组，面向全体合法他组";

    let selectedTargets;
    if (["green", "triple_green", "fire_flower"].includes(key)) {
      selectedTargets = randomPool.length
        ? [randomPool[Math.floor(sandbox.rng() * randomPool.length)]]
        : [];
    } else if (key === "ice_flower") {
      const unfrozen = randomPool.filter(
        (t) => !t.itemEffect?.iceLock && !fx?.has(t, "freeze"),
      );
      selectedTargets = unfrozen.length
        ? [unfrozen[Math.floor(sandbox.rng() * unfrozen.length)]]
        : [];
    } else if (key === "bomb") {
      const center = randomPool.length
        ? randomPool[Math.floor(sandbox.rng() * randomPool.length)]
        : null;
      if (center) {
        const idx = rankedNow.indexOf(center);
        selectedTargets = [
          rankedNow[idx - 1],
          center,
          rankedNow[idx + 1],
        ].filter((t) => t && t.id !== caster.id && eligible(t));
      } else {
        selectedTargets = [];
      }
    } else if (key === "hammer") {
      selectedTargets = rankedNow
        .slice(0, position)
        .filter((g) => randomPool.some((p) => p.id === g.id))
        .sort(() => sandbox.rng() - 0.5)
        .slice(0, 3);
    } else if (key === "bullet") {
      const stepAhead = Math.max(1, Math.floor(rankedNow.length / 4));
      selectedTargets =
        position > 0
          ? [rankedNow[Math.max(0, position - stepAhead)]].filter(Boolean)
          : [];
    } else {
      selectedTargets = targetsApi
        .select(bp.target, context, {
          random: sandbox.rng,
          eligible,
        })
        .filter(eligible);
    }

    const shotNum =
      itemCharges(key) > 1
        ? `（第 ${itemCharges(key) - primaryItemCharges(sandbox) + 1}/${itemCharges(key)} 次）`
        : "";
    trace.logEntries.push(
      `发动道具：第 ${position + 1} 名 ${caster.name}（${caster.score}分）发动「${itemName(key)}」${shotNum}。`,
    );

    pushOutcome(trace.outcomes, {
      groupId: caster.id,
      groupName: caster.name,
      role: "caster",
      motionKind: "use",
      motionKey: key,
      motionLabel: `${itemName(key)} · 发动`,
      badgeText: `发动 ${itemName(key)}`,
      badgeTone: "neutral",
      scoreDelta: 0,
      detail: `发动 ${itemName(key)}${shotNum}`,
    });

    let consumedAlready = false;

    if (key === "coin" || bp.effect === "flat") {
      const positives = sandbox.groups
        .map((g) => Number(g.score) || 0)
        .filter((s) => s > 0);
      const meanText = positives.length
        ? (positives.reduce((sum, s) => sum + s, 0) / positives.length).toFixed(
            1,
          )
        : "0.0";
      const add =
        key === "coin" ? computeCoinGain(sandbox.groups) : bp.amount || 2;
      const prev = caster.score;
      caster.score += add;
      caster.displayScore = caster.score;
      trace.logEntries.push(
        key === "coin"
          ? `动态金币加分：当前班级正分均值 ${meanText}，按 max(2, round(均值 × 8%)) 获得 +${add} 分，${caster.name} ${prev}分 → ${caster.score}分。`
          : `固定加分：${caster.name} ${prev}分 → ${caster.score}分（+${add}）。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: caster.id,
        groupName: caster.name,
        role: "boost",
        motionKind: "heal",
        motionKey: key,
        motionLabel: `+${add} 分`,
        badgeText: `+${add}`,
        badgeTone: "positive",
        scoreDelta: add,
        detail: `${prev} → ${caster.score} (+${add})`,
      });
    } else if (key === "coin_shell") {
      const prevCaster = caster.score;
      const selfAdd = Math.max(4, roundFraction(prevCaster, 3));
      caster.score = prevCaster + selfAdd;
      caster.displayScore = caster.score;
      trace.logEntries.push(
        `黄金龟壳主收益：${caster.name} ${prevCaster}分 → ${caster.score}分（+${selfAdd}，+1/3 保底 +4）。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: caster.id,
        groupName: caster.name,
        role: "boost",
        motionKind: "use",
        motionKey: key,
        motionLabel: `${itemName(key)} +${selfAdd}`,
        badgeText: `+${selfAdd}`,
        badgeTone: "positive",
        scoreDelta: selfAdd,
        detail: `${prevCaster} → ${caster.score} (+1/3 保底+4)`,
      });
      const aheadEligible = rankedNow.slice(0, position).filter(eligible);
      for (const t of aheadEligible) {
        const prev = t.score;
        const add = 2;
        t.score = prev + add;
        t.displayScore = t.score;
        trace.logEntries.push(
          `上位小额分享：${t.name} ${prev}分 → ${t.score}分（+${add}）。`,
        );
        pushOutcome(trace.outcomes, {
          groupId: t.id,
          groupName: t.name,
          role: "boost",
          motionKind: "heal",
          motionKey: key,
          motionLabel: `${itemName(key)} +${add}`,
          badgeText: `+${add}`,
          badgeTone: "positive",
          scoreDelta: add,
          detail: `${prev} → ${t.score} (上位 +2)`,
        });
      }
    } else if (
      key === "mushroom" ||
      key === "triple_mushroom" ||
      bp.effect === "boost"
    ) {
      const denom =
        key === "triple_mushroom"
          ? 6
          : key === "mushroom"
            ? 3
            : bp.denominator || 4;
      const minGain = key === "mushroom" || key === "triple_mushroom" ? 2 : 0;
      const skippedNeg = sandbox.groups.filter(
        (g) =>
          !eligible(g) &&
          ((bp.target === "behindInclusive" &&
            rankedNow.indexOf(g) >= position) ||
            (bp.target === "aheadInclusive" &&
              rankedNow.indexOf(g) <= position)),
      );
      for (const t of selectedTargets) {
        const prev = t.score;
        const add = Math.max(minGain, roundFraction(prev, denom));
        t.score = prev + add;
        t.displayScore = t.score;
        const floorText = minGain > 0 ? `，保底 +${minGain}` : "";
        trace.logEntries.push(
          `积分增益：${t.name} ${prev}分 → ${t.score}分（+${add}，+1/${denom}${floorText}）。`,
        );
        pushOutcome(trace.outcomes, {
          groupId: t.id,
          groupName: t.name,
          role: "boost",
          motionKind: t.id === caster.id ? "use" : "heal",
          motionKey: key,
          motionLabel: `${itemName(key)} +${add}`,
          badgeText: `+${add}`,
          badgeTone: "positive",
          scoreDelta: add,
          detail: `${prev} → ${t.score} (+1/${denom}${floorText})`,
        });
      }
      for (const neg of skippedNeg) {
        trace.logEntries.push(
          `负分跳过：${neg.name}（${neg.score}分）处于负分保护，不参与「${itemName(key)}」增益。`,
        );
        pushOutcome(trace.outcomes, {
          groupId: neg.id,
          groupName: neg.name,
          role: "skip",
          motionKind: "defend",
          motionKey: key,
          motionLabel: "负分保护跳过",
          badgeText: "负分跳过",
          badgeTone: "neutral",
          scoreDelta: 0,
          detail: "负分跳过增益",
        });
      }
    } else if (bp.effect === "fraction" || bp.effect === "freeze") {
      if (
        [
          "green",
          "triple_green",
          "bomb",
          "fire_flower",
          "ice_flower",
          "hammer",
        ].includes(key)
      ) {
        trace.logEntries.push(
          `随机目标池（${randomPoolRule}）：${randomPool.map((g) => g.name).join("、")}。`,
        );
      }
      if (!selectedTargets.length) {
        if (["spiny", "hammer", "banana", "triple_banana"].includes(key)) {
          trace.logEntries.push(
            `弃置腾槽：当前排名无合法目标，允许主动弃置「${itemName(key)}」腾出主道具栏（不再卡死主栏）。`,
          );
          pushOutcome(trace.outcomes, {
            groupId: caster.id,
            groupName: caster.name,
            role: "skip",
            motionKind: "use",
            motionKey: key,
            motionLabel: "无目标弃置腾槽",
            badgeText: "弃置腾槽",
            badgeTone: "neutral",
            scoreDelta: 0,
            detail: "无合法目标，弃置腾出主栏",
          });
        } else {
          trace.logEntries.push("当前排名无可用目标，本次未命中任何小组。");
        }
      }
      const effectiveDenom = key === "boomerang_flower" ? 8 : bp.denominator;
      for (const target of selectedTargets) {
        resolveAttackOnTarget(
          sandbox,
          caster,
          target,
          key,
          effectiveDenom,
          trace,
        );
      }
    } else if (bp.effect === "kamek") {
      const pool = [...randomPool];
      trace.logEntries.push(
        `随机目标池（${randomPoolRule}）：${pool.map((g) => g.name).join("、")}。`,
      );
      const count = 1 + Math.floor(sandbox.rng() * Math.min(3, pool.length));
      const hasStatus = (g) =>
        fx.negative.some((k) => fx.has(g, k)) ||
        fx.has(g, "invincible") ||
        fx.has(g, "mega");
      const clean = pool.filter((g) => !hasStatus(g));
      const pickFrom = (list) =>
        list.splice(Math.floor(sandbox.rng() * list.length), 1)[0];
      for (let i = 0; i < count; i++) {
        const candidates = clean.length ? clean : pool;
        if (!candidates.length) break;
        const target = pickFrom(candidates);
        const mirrored = pool.indexOf(target);
        if (mirrored >= 0) pool.splice(mirrored, 1);
        const cleanIdx = clean.indexOf(target);
        if (cleanIdx >= 0) clean.splice(cleanIdx, 1);

        const defRes = resolveAttackOnTarget(
          sandbox,
          caster,
          target,
          "kamek",
          0,
          trace,
        );
        if (defRes.blocked) continue;
        const statusKey =
          fx.negative[Math.floor(sandbox.rng() * fx.negative.length)];
        const applied = applyNegativeStatus(target, statusKey, fx);
        const statusDef = fx.definitions[statusKey];
        if (applied) {
          const durationNote =
            statusKey === "dizziness"
              ? "持续 2 次定向攻击或 3 轮答题"
              : `持续 ${statusDef.duration} 轮答题`;
          trace.logEntries.push(
            `魔法诅咒：${target.name} 陷入「${statusDef.name}」（${durationNote}）。`,
          );
          pushOutcome(trace.outcomes, {
            groupId: target.id,
            groupName: target.name,
            role: "status",
            motionKind: "hit",
            motionKey: "kamek",
            motionLabel: `施加 · ${statusDef.name}`,
            badgeText:
              statusKey === "dizziness"
                ? `${statusDef.name} · 2次/3轮`
                : `${statusDef.name} · ${statusDef.duration}轮`,
            badgeTone: "status",
            scoreDelta: 0,
            detail: `附加 ${statusDef.name}`,
          });
        } else {
          trace.logEntries.push(
            `状态互斥：${target.name} 已有其他状态，本次卡美克魔法未叠加。`,
          );
        }
      }
    } else if (bp.effect === "itemBox") {
      consumeSlot(caster, 0, 1);
      consumedAlready = true;
      trace.logEntries.push(
        `释放主栏：${caster.name} 先消耗道具箱释放 1 个栏位，随后全班按 MKW 排名分发道具。`,
      );
      const batch = new Set();
      const fieldCounts = {};
      for (const g of sandbox.groups) {
        for (const it of g.inventory)
          fieldCounts[it.key] = (fieldCounts[it.key] || 0) + 1;
      }
      for (const g of rankedNow) {
        if (!eligible(g)) {
          trace.logEntries.push(
            `跳过分发：${g.name}（${g.score}分）为负分保护组，不参与道具箱分发。`,
          );
          pushOutcome(trace.outcomes, {
            groupId: g.id,
            groupName: g.name,
            role: "skip",
            motionKind: "defend",
            motionKey: "item_box",
            motionLabel: "负分跳过",
            badgeText: "负分跳过",
            badgeTone: "neutral",
            scoreDelta: 0,
            detail: "负分跳过补货",
          });
          continue;
        }
        if (g.inventory.length >= 3) {
          trace.logEntries.push(
            `跳过分发：${g.name} 背包已满（3/3），无法再领取道具。`,
          );
          pushOutcome(trace.outcomes, {
            groupId: g.id,
            groupName: g.name,
            role: "skip",
            motionKind: "defend",
            motionKey: "item_box",
            motionLabel: "背包已满 3/3",
            badgeText: "满包跳过",
            badgeTone: "neutral",
            scoreDelta: 0,
            detail: "库存 3/3 已满",
          });
          continue;
        }
        const rankPos = rankedNow.findIndex((x) => x.id === g.id) + 1;
        let drawnKey = "coin";
        if (drawPolicy && typeof drawPolicy.evaluate === "function") {
          const evalRes = drawPolicy.evaluate({
            position: rankPos,
            total: rankedNow.length,
            score: g.score,
            eligible: true,
            held: g.inventory.map((it) => it.key),
            batch,
            field: fieldCounts,
            elapsedFrames: 6000,
            sessionNo: 10,
          });
          drawnKey =
            drawPolicy.pickWeighted(evalRes.weights, sandbox.rng) || "mushroom";
        }
        g.inventory.push(makeInvItem(drawnKey));
        batch.add(drawnKey);
        fieldCounts[drawnKey] = (fieldCounts[drawnKey] || 0) + 1;
        trace.logEntries.push(
          `补货入袋：第 ${rankPos} 名 ${g.name} 按 MKW 权重获得「${itemName(drawnKey)}」。`,
        );
        pushOutcome(trace.outcomes, {
          groupId: g.id,
          groupName: g.name,
          role: "draw",
          motionKind: g.id === caster.id ? "use" : "heal",
          motionKey: "item_box",
          motionLabel: `获得 ${itemName(drawnKey)}`,
          badgeText: `+ ${itemName(drawnKey)}`,
          badgeTone: "positive",
          scoreDelta: 0,
          detail: `获得 ${itemName(drawnKey)}`,
        });
      }
      mkwParam = { label: "MKW Product.180 排名权重分发" };
    } else if (bp.effect === "lightning") {
      const thunderFrames = [];
      for (const target of selectedTargets) {
        resolveLightningOnTarget(
          sandbox,
          target,
          rankedNow,
          trace,
          thunderFrames,
        );
      }
      if (thunderFrames.length) {
        const minF = Math.min(...thunderFrames.map((x) => x.thunderFrame));
        const maxF = Math.max(...thunderFrames.map((x) => x.thunderFrame));
        mkwParam = {
          label: `MKW 缩小帧 ThunderFrame ${minF}~${maxF}f`,
          thunderFrames,
        };
      }
    } else if (bp.effect === "mask") {
      const mkwPos = sandbox.scenario.mkwPosition || position + 1;
      const mkwTotal = sandbox.scenario.mkwTotal || rankedNow.length;
      const mkwMode = sandbox.scenario.mkwMode || "24KartRace";
      const rp = resolveMkwParam(mkwPos, mkwTotal, mkwMode);
      const inkLevel = rp.inkLevel || 3;
      const scale = inkLevel === 1 ? 0.5 : inkLevel === 2 ? 0.75 : 1;
      const durationSec = Math.round(
        ((bp.milliseconds || 120000) * scale) / 1000,
      );
      sandbox.blooperMasked = true;
      sandbox.blooperInfo = {
        rank: rp.rank + 1,
        inkLevel,
        durationSec,
        scaleLabel:
          inkLevel === 1
            ? "0.5× (60s)"
            : inkLevel === 2
              ? "0.75× (90s)"
              : "1.0× (120s)",
      };
      mkwParam = {
        label: `MKW Rank ${rp.rank + 1} · InkLevel ${inkLevel} · ${durationSec}s`,
        inkLevel,
        durationSec,
      };
      trace.logEntries.push(
        `墨汁遮蔽：按 MKW Rank ${rp.rank + 1} 查表得 InkLevel ${inkLevel}（时长 ${durationSec} 秒；三档对应 120s / 90s / 60s），沙盒 6 组分数全部隐藏为 ???！`,
      );
      for (const g of rankedNow) {
        pushOutcome(trace.outcomes, {
          groupId: g.id,
          groupName: g.name,
          role: g.id === caster.id ? "caster" : "mask",
          motionKind: g.id === caster.id ? "use" : "hit",
          motionKey: "blooper",
          motionLabel:
            g.id === caster.id ? `墨汁遮蔽 ${durationSec}s` : "比分已遮蔽 ???",
          badgeText: "??? 遮蔽",
          badgeTone: "status",
          scoreDelta: 0,
          detail: `InkLevel ${inkLevel} · ${durationSec}s`,
        });
      }
    } else if (bp.effect === "steal") {
      const above = selectedTargets[0];
      consumeSlot(caster, 0, 1);
      consumedAlready = true;
      if (!above || !above.inventory?.length) {
        if (
          !caster.inventory.some((it) => it.key === "mushroom") &&
          caster.inventory.length < 3
        ) {
          caster.inventory.push(makeInvItem("mushroom"));
        }
        caster.booShield = 1;
        caster.booRoundsLeft = 3;
        trace.logEntries.push(
          `保底补偿：正上方${above ? above.name : "无小组"}暂无可偷道具，${caster.name} 改获「冲刺蘑菇」并激活 3 轮幽灵防护！`,
        );
        pushOutcome(trace.outcomes, {
          groupId: caster.id,
          groupName: caster.name,
          role: "steal",
          motionKind: "use",
          motionKey: "boo",
          motionLabel: "获冲刺蘑菇 + 3轮防护",
          badgeText: "+冲刺蘑菇 · 3轮防护",
          badgeTone: "positive",
          scoreDelta: 0,
          detail: "上方无道具改获冲刺蘑菇 + 3轮防护",
        });
      } else {
        const stolen = above.inventory.splice(above.inventory.length - 1, 1)[0];
        caster.inventory.push(stolen);
        caster.booShield = 1;
        caster.booRoundsLeft = 3;
        trace.logEntries.push(
          `幽灵窃取：${caster.name} 偷走了 ${above.name} 最新获得的「${itemName(stolen.key)}」，同时获得 3 轮攻击防护！`,
        );
        pushOutcome(trace.outcomes, {
          groupId: caster.id,
          groupName: caster.name,
          role: "steal",
          motionKind: "use",
          motionKey: "boo",
          motionLabel: `偷得 ${itemName(stolen.key)}`,
          badgeText: `偷得 ${itemName(stolen.key)}`,
          badgeTone: "positive",
          scoreDelta: 0,
          detail: `偷走 ${above.name} 的 ${itemName(stolen.key)} + 3轮防护`,
        });
        pushOutcome(trace.outcomes, {
          groupId: above.id,
          groupName: above.name,
          role: "hit",
          motionKind: "hit",
          motionKey: "boo",
          motionLabel: `失去 ${itemName(stolen.key)}`,
          badgeText: `被偷 ${itemName(stolen.key)}`,
          badgeTone: "negative",
          scoreDelta: 0,
          detail: `最新道具 ${itemName(stolen.key)} 被偷走`,
        });
      }
    } else if (bp.effect === "dodge") {
      caster.itemEffect = { ...(caster.itemEffect || {}), featherDodge: 1 };
      trace.logEntries.push(
        `羽毛蓄力：${caster.name} 获得 1 次外部攻击自动闪避（含闪电），触发时额外获得 +2 分起跳抄近道奖励。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: caster.id,
        groupName: caster.name,
        role: "defend",
        motionKind: "use",
        motionKey: "feather",
        motionLabel: "获得 1 次闪避（含闪电+2）",
        badgeText: "闪避 ×1 就绪",
        badgeTone: "defense",
        scoreDelta: 0,
        detail: "激活 1 次自动闪避（含闪电并 +2）",
      });
    } else if (bp.effect === "status") {
      const type = bp.type;
      const defensive = type === "star" || type === "mega";
      const cleared = [];
      if (defensive && fx) {
        fx.arm(caster, type);
        caster.itemEffect.roundsLeft = 2;
        for (const negKey of fx.negative) {
          if (fx.has(caster, negKey)) cleared.push(fx.definitions[negKey].name);
        }
        fx.cleanse(caster);
      } else {
        caster.itemEffect = {
          type,
          roundsLeft: type === "power" ? 3 : bp.rounds || 3,
          totalAnswered: 0,
          totalCorrect: 0,
        };
      }
      if (!bp.retain) {
        consumeSlot(caster, 0, 1);
        consumedAlready = true;
      }
      const nextPrimary = caster.inventory[0]
        ? itemName(caster.inventory[0].key)
        : "空栏位";
      const slotNote = bp.retain
        ? `锁定主栏（次要道具排队等待）`
        : `立即释放主栏（次要道具「${nextPrimary}」晋升主栏！）`;
      const cleanseNote = cleared.length
        ? `净化负面状态[${cleared.join("、")}]，`
        : "";
      trace.logEntries.push(
        `状态开启：${caster.name} ${cleanseNote}进入「${itemName(type)}」（持续 ${caster.itemEffect.roundsLeft} 轮答题），${slotNote}。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: caster.id,
        groupName: caster.name,
        role: "status",
        motionKind: "use",
        motionKey: key,
        motionLabel: cleared.length
          ? `净化${cleared[0]} · ${itemName(type)}`
          : `${itemName(type)} · ${caster.itemEffect.roundsLeft}轮`,
        badgeText: cleared.length
          ? `净化${cleared[0]} · ${caster.itemEffect.roundsLeft}轮`
          : `${caster.itemEffect.roundsLeft}轮激活`,
        badgeTone: "positive",
        scoreDelta: 0,
        detail: `${cleanseNote}${slotNote}`,
      });
    } else if (bp.effect === "overtake") {
      const target = selectedTargets[0];
      const stepAhead = Math.max(1, Math.floor(rankedNow.length / 4));
      const rp = resolveMkwParam(position + 1, rankedNow.length);
      mkwParam = {
        label: `自适应冲刺 +${stepAhead} 名（max(1, floor(${rankedNow.length}/4))）· MKW Rank ${rp.rank + 1}`,
        killerTargetRank: rp.killerTargetRank,
        stepAhead,
      };
      const prev = caster.score;
      const nextScore = target ? Number(target.score) + 1 : prev + 1;
      const gain = nextScore - prev;
      const keptFeather = Number(caster.itemEffect?.featherDodge || 0);
      caster.score = nextScore;
      caster.displayScore = nextScore;
      caster.itemEffect =
        keptFeather > 0 ? { featherDodge: keptFeather } : null;
      const featherNote = keptFeather > 0 ? "，并完整保留已有羽毛闪避" : "";
      trace.logEntries.push(
        target
          ? `极速追赶：按 max(1, floor(${rankedNow.length}/4)) 向前冲 ${stepAhead} 名锁定 ${target.name}（${target.score}分），${caster.name} 积分直跃 ${prev}分 → ${nextScore}分（+${gain}）${featherNote}！`
          : `极速追赶：${caster.name} 已居第 1 名，积分 ${prev}分 → ${nextScore}分（+${gain}）${featherNote}！`,
      );
      pushOutcome(trace.outcomes, {
        groupId: caster.id,
        groupName: caster.name,
        role: "boost",
        motionKind: "use",
        motionKey: "bullet",
        motionLabel: `极速反超 +${gain}`,
        badgeText: `+${gain} 反超`,
        badgeTone: "positive",
        scoreDelta: gain,
        detail: target
          ? `向前冲 ${stepAhead} 名至 ${target.name} +1 (${nextScore}分)${featherNote}`
          : `第 1 名保底 +1 (${nextScore}分)${featherNote}`,
      });
    }

    if (!consumedAlready && !bp.retain) {
      consumeSlot(caster, 0, 1);
    }

    if (bp.punishOvertake !== false) {
      detectOvertakePunish(sandbox, caster, beforeOrderIds, trace);
    }

    sandbox.stepCount++;
    const after = snapshotGroups(sandbox.groups, before);
    const result = {
      casterId: caster.id,
      itemKey: key,
      actionLabel: `${itemName(key)} · 发动${shotNum}`,
      before,
      after,
      outcomes: trace.outcomes.map((o) => {
        const gAfter = after.find((g) => g.id === o.groupId);
        return { ...o, rankDelta: gAfter?.rankDelta || 0 };
      }),
      logEntries: trace.logEntries,
      soundSlots: trace.soundSlots,
      mkwParam,
      blooperMasked: sandbox.blooperMasked,
      blooperInfo: sandbox.blooperInfo,
      remainingCharges: primaryItemCharges(sandbox),
      stepCount: sandbox.stepCount,
    };
    sandbox.lastResult = result;
    return result;
  }

  function simulateIncomingAttack(sandbox, options = {}) {
    const before = snapshotGroups(sandbox.groups);
    const target = findGroup(sandbox, options.targetId || sandbox.casterId);
    const attacker = sandbox.groups.find((g) => g.id !== target.id) || target;
    const attackKey = options.attackKey || "red";
    const bp = getItemBlueprints()?.[attackKey] || { denominator: 3 };
    const trace = {
      outcomes: [],
      logEntries: [],
      soundSlots: [],
    };
    trace.logEntries.push(
      `敌方来袭：${attacker.name} 朝 ${target.name} 发动「${itemName(attackKey)}」！`,
    );
    pushOutcome(trace.outcomes, {
      groupId: attacker.id,
      groupName: attacker.name,
      role: "caster",
      motionKind: "use",
      motionKey: attackKey,
      motionLabel: `${itemName(attackKey)} · 来袭`,
      badgeText: `发起 ${itemName(attackKey)}`,
      badgeTone: "neutral",
      scoreDelta: 0,
      detail: `发起 ${itemName(attackKey)}`,
    });
    if (attackKey === "lightning") {
      resolveLightningOnTarget(sandbox, target, ordered(sandbox.groups), trace);
    } else {
      resolveAttackOnTarget(
        sandbox,
        attacker,
        target,
        attackKey,
        attackKey === "boomerang_flower" ? 8 : bp.denominator || 3,
        trace,
      );
    }
    const after = snapshotGroups(sandbox.groups, before);
    const result = {
      casterId: target.id,
      itemKey: sandbox.itemKey,
      actionLabel: attackKey === "lightning" ? "闪电来袭模拟" : "敌方来袭模拟",
      before,
      after,
      outcomes: trace.outcomes.map((o) => {
        const gAfter = after.find((g) => g.id === o.groupId);
        return { ...o, rankDelta: gAfter?.rankDelta || 0 };
      }),
      logEntries: trace.logEntries,
      soundSlots: trace.soundSlots.length
        ? trace.soundSlots
        : [itemSound(attackKey)],
      mkwParam: null,
      blooperMasked: sandbox.blooperMasked,
      blooperInfo: sandbox.blooperInfo,
      remainingCharges: primaryItemCharges(sandbox),
      stepCount: sandbox.stepCount,
    };
    sandbox.lastResult = result;
    return result;
  }

  function simulateAnswer(sandbox, options = {}) {
    const correct = options.correct !== false;
    const allIn = !!options.allIn;
    const before = snapshotGroups(sandbox.groups);
    const beforeOrderIds = before.map((g) => g.id);
    const rules = getCompetitionRules();
    const fx = getCompetitionEffects();
    const powerRound = getPowerRound();
    const caster = findGroup(sandbox, sandbox.casterId);
    const trace = {
      outcomes: [],
      logEntries: [],
      soundSlots: [correct ? "pk_correct" : "score_sub"],
    };

    const isPowerMode =
      sandbox.itemKey === "power" && caster?.itemEffect?.type === "power";
    const isDefensiveMode =
      (sandbox.itemKey === "star" || sandbox.itemKey === "mega") &&
      caster?.itemEffect?.type === sandbox.itemKey;

    if (isPowerMode) {
      const powerBlocked = !!(
        fx &&
        (fx.has(caster, "freeze") || fx.has(caster, "paralysis"))
      );
      const answerGroups = sandbox.groups.map((g) => ({
        ...g,
        selectedOpt: g.id === caster.id ? (correct ? "A" : "B") : "A",
        allIn: false,
      }));
      const baseRound = rules.calculateRound({
        groups: answerGroups,
        correctAns: "A",
      });
      const groupsBefore = sandbox.groups.map((g) => ({
        id: g.id,
        score: g.score,
      }));
      for (const row of baseRound) {
        const g = findGroup(sandbox, row.groupId);
        if (g) {
          g.score = row.scoreAfter;
          g.displayScore = g.score;
        }
      }
      const answers = baseRound.map((row) => ({
        id: row.groupId,
        answered: row.answered,
        correct: row.correct,
      }));
      const prevCasterBase = caster.score;
      if (correct && !powerBlocked) {
        const updates = powerRound.calculate({
          before: groupsBefore,
          after: sandbox.groups,
          answers,
          activeIds: [caster.id],
        });
        for (const up of updates) {
          const g = findGroup(sandbox, up.id);
          if (g) {
            g.score = up.score;
            g.displayScore = up.score;
          }
        }
      }
      caster.itemEffect.totalAnswered =
        (Number(caster.itemEffect.totalAnswered) || 0) + 1;
      if (correct)
        caster.itemEffect.totalCorrect =
          (Number(caster.itemEffect.totalCorrect) || 0) + 1;
      caster.itemEffect.roundsLeft--;
      const expired = caster.itemEffect.roundsLeft <= 0;
      if (expired) {
        const ix = caster.inventory.findIndex((it) => it.key === "power");
        if (ix >= 0) caster.inventory.splice(ix, 1);
        caster.itemEffect = null;
      }
      const beforeCasterScore = before.find((g) => g.id === caster.id).score;
      const totalGain = caster.score - beforeCasterScore;
      if (correct && powerBlocked) {
        trace.logEntries.push(
          `强力冲刺受阻：${caster.name} 当前处于冰冻/麻痹状态，强力冲刺蘑菇本轮不触发追赶（仅保留常规结算 ${beforeCasterScore}→${caster.score}分）。`,
        );
      } else if (correct) {
        trace.logEntries.push(
          `强力冲刺答对：本轮常规结算 ${caster.name} ${beforeCasterScore}→${prevCasterBase}分（上位常规 +2分），强力冲刺蘑菇触发追赶补至上位常规结算分 +1 → ${caster.score}分（总 +${totalGain}）！`,
        );
      } else {
        trace.logEntries.push(
          `强力冲刺答错：${caster.name} 本轮未得分（+0），但仍消耗 1 轮有效次数。`,
        );
      }
      if (expired) {
        trace.logEntries.push(
          `效果到期：3 轮次数全部耗尽，强力冲刺蘑菇自动释放主栏！`,
        );
      } else {
        trace.logEntries.push(
          `剩余轮次：强力冲刺蘑菇还剩 ${caster.itemEffect.roundsLeft} 轮。`,
        );
      }
      pushOutcome(trace.outcomes, {
        groupId: caster.id,
        groupName: caster.name,
        role: correct && !powerBlocked ? "boost" : "status",
        motionKind: correct && !powerBlocked ? "heal" : "use",
        motionKey: "power",
        motionLabel:
          correct && !powerBlocked
            ? `追赶反超 +${totalGain}`
            : powerBlocked
              ? "异常状态未触发"
              : "答错消耗 1 轮",
        badgeText:
          correct && !powerBlocked
            ? `+${totalGain} 追至上位+1`
            : powerBlocked
              ? "状态受阻"
              : "答错 -1轮",
        badgeTone: correct && !powerBlocked ? "positive" : "neutral",
        scoreDelta: totalGain,
        detail:
          correct && !powerBlocked
            ? `追至 ${caster.score}分`
            : powerBlocked
              ? "冰冻/麻痹不触发追赶"
              : "答错照扣1轮",
      });
    } else if (isDefensiveMode) {
      const defType = caster.itemEffect.type;
      const beforeScore = caster.score;
      const rawRound = rules.calculateRound({
        groups: [
          {
            ...caster,
            selectedOpt: correct ? "A" : "B",
            allIn,
          },
        ],
        correctAns: "A",
      })[0];
      let afterScore = rawRound.scoreAfter;
      let modeText = "";
      let badgeText = "";
      let motionLabel = "";
      let badgeTone = correct ? "positive" : "defense";

      if (defType === "star") {
        if (correct) {
          if (allIn) {
            afterScore = starAllInScore(beforeScore);
            modeText = "All In 答对（免风险总分 ×2，保底 +4）";
            badgeText = `×2 (+${afterScore - beforeScore})`;
            motionLabel = `All In ×2 (+${afterScore - beforeScore})`;
          } else {
            const gain = starNormalGain(beforeScore);
            afterScore = beforeScore + gain;
            modeText = "常规答对（+4 + 15% 总分，封顶 +12，保底 +4）";
            badgeText = `+${gain}`;
            motionLabel = `无敌答对 +${gain}`;
          }
        } else {
          afterScore = beforeScore;
          modeText = allIn
            ? "All In 答错保护（全额保分不清零）"
            : "答错保护（全额保分）";
          badgeText = "答错保分";
          motionLabel = "答错保分";
        }
      } else {
        // mega: regular correct fixed +4; no zero-risk All In protection or exponential doubling
        if (correct) {
          if (allIn) {
            afterScore = rawRound.scoreAfter;
            modeText = "All In 答对（按标准 All In 结算，无额外翻倍）";
            badgeText = `All In (+${afterScore - beforeScore})`;
            motionLabel = `All In (+${afterScore - beforeScore})`;
          } else {
            afterScore = beforeScore + 4;
            modeText = "常规答对（巨大化固定 +4）";
            badgeText = "+4";
            motionLabel = "巨大化答对 +4";
          }
        } else {
          afterScore = rawRound.scoreAfter;
          modeText = allIn
            ? "All In 答错（巨大化不提供 All In 保分，积分清零）"
            : "常规答错（+0，推进 1 轮）";
          badgeText = allIn ? "All In 清零" : "答错 -1轮";
          motionLabel = allIn ? "All In 失败清零" : "常规答错";
          badgeTone = allIn ? "negative" : "neutral";
        }
      }

      caster.score = afterScore;
      caster.displayScore = afterScore;
      const delta = caster.score - beforeScore;
      trace.logEntries.push(
        `${itemName(defType)}答题：${caster.name} ${modeText}，${beforeScore}分 → ${caster.score}分（${delta >= 0 ? "+" : ""}${delta}）。`,
      );
      pushOutcome(trace.outcomes, {
        groupId: caster.id,
        groupName: caster.name,
        role: correct ? "boost" : delta < 0 ? "hit" : "defend",
        motionKind: correct ? "heal" : delta < 0 ? "hit" : "defend",
        motionKey: defType,
        motionLabel,
        badgeText,
        badgeTone,
        scoreDelta: delta,
        detail: modeText,
      });
      if (correct) {
        detectOvertakePunish(sandbox, caster, beforeOrderIds, trace);
      }
      const nextLeft = (Number(caster.itemEffect?.roundsLeft) || 2) - 1;
      if (nextLeft <= 0) {
        if (fx?.release) fx.release(caster);
        else {
          if (defType === "mega") {
            const ix = caster.inventory.findIndex((it) => it.key === "mega");
            if (ix >= 0) caster.inventory.splice(ix, 1);
          }
          caster.itemEffect = null;
        }
        trace.logEntries.push(
          `状态结束：${itemName(defType)} 2 轮到期，${defType === "mega" ? "主栏自动释放，次要道具晋升！" : "无敌光环解除。"}`,
        );
      } else {
        caster.itemEffect.roundsLeft = nextLeft;
        trace.logEntries.push(
          `状态计时：${itemName(defType)}剩余 ${caster.itemEffect.roundsLeft} 轮答题。`,
        );
      }
    } else {
      // Negative statuses & boo timed countdown
      const eventFlatBonus = Number(options.eventFlatBonus || 0);
      let anyProcessed = false;
      for (const g of ordered(sandbox.groups)) {
        const hasBurn = fx?.has(g, "burn");
        const hasPoison = fx?.has(g, "poison");
        const hasParalysis = fx?.has(g, "paralysis");
        const hasFreeze = fx?.has(g, "freeze") || !!g.itemEffect?.iceLock;
        const hasDizziness = fx?.has(g, "dizziness");
        const hasNeg =
          hasBurn || hasPoison || hasParalysis || hasFreeze || hasDizziness;
        const hasBoo = Number(g.booRoundsLeft || 0) > 0;
        if (!hasNeg && !hasBoo) continue;
        anyProcessed = true;
        const prev = g.score;
        const activeBefore = fx ? fx.labels(g) : [];
        if (hasNeg) {
          const baseGain = 2;
          let baseDelta = baseGain;
          let paralyzedHalved = false;
          if (hasFreeze) {
            baseDelta = Math.min(1, baseGain);
          } else if (hasParalysis) {
            const roll =
              typeof options.forceParalyze === "boolean"
                ? options.forceParalyze
                  ? 0.1
                  : 0.9
                : sandbox.rng();
            if (roll < 0.5) {
              paralyzedHalved = true;
              baseDelta = Math.max(1, Math.floor(baseGain / 2));
            }
          }
          const answerDelta = baseDelta + eventFlatBonus;
          const afterAnswer = prev + answerDelta;
          let postDelta = 0;
          if (hasBurn) {
            const rawLoss = 1 + Math.floor(sandbox.rng() * 3);
            postDelta =
              afterAnswer >= 0
                ? Math.max(0, afterAnswer - rawLoss) - afterAnswer
                : -rawLoss;
          }
          if (hasPoison) {
            postDelta =
              afterAnswer >= 0
                ? Math.max(0, afterAnswer - 2) - afterAnswer
                : -2;
          }
          g.score = prev + answerDelta + postDelta;
          g.displayScore = g.score;

          for (const tickKey of ["burn", "freeze", "paralysis", "poison"]) {
            if (fx?.has(g, tickKey)) {
              g.competitionEffects[tickKey].remaining -= 1;
              if (g.competitionEffects[tickKey].remaining <= 0) {
                delete g.competitionEffects[tickKey];
              }
            }
          }
          if (hasDizziness && g.competitionEffects?.dizziness) {
            const left =
              (Number(g.competitionEffects.dizziness.roundsLeft) || 3) - 1;
            if (left <= 0) {
              delete g.competitionEffects.dizziness;
            } else {
              g.competitionEffects.dizziness.roundsLeft = left;
            }
          }

          const totalDelta = g.score - prev;
          const details = [];
          if (hasFreeze) {
            details.push(
              eventFlatBonus > 0
                ? `冰冻压低基础收益（+2 → +${baseDelta}，保留随机事件 +${eventFlatBonus}）`
                : `冰冻压低基础收益（+2 → +${baseDelta}）`,
            );
          } else if (paralyzedHalved) {
            details.push(`麻痹收益减半（+2 → +${baseDelta}，至少 +1）`);
          } else {
            details.push(
              eventFlatBonus > 0
                ? `答对 +${baseDelta} + 事件 +${eventFlatBonus}`
                : "答对 +2",
            );
          }
          if (postDelta < 0)
            details.push(`状态持续扣分 ${postDelta}（非负0分保底）`);
          else if ((hasBurn || hasPoison) && afterAnswer === 0)
            details.push("触发 0 分保底免扣负分");
          const afterLabels = fx ? fx.labels(g) : [];
          trace.logEntries.push(
            `状态结算：${g.name}（${activeBefore.join(" / ")}）${details.join("，")}，${prev}分 → ${g.score}分（${totalDelta >= 0 ? "+" : ""}${totalDelta}）${afterLabels.length ? `；剩余：${afterLabels.join(" / ")}` : "；状态已到期解除"}。`,
          );
          pushOutcome(trace.outcomes, {
            groupId: g.id,
            groupName: g.name,
            role: postDelta < 0 || baseDelta < 2 ? "hit" : "status",
            motionKind: postDelta < 0 || baseDelta < 2 ? "hit" : "use",
            motionKey: sandbox.itemKey,
            motionLabel:
              postDelta < 0
                ? `状态扣分 ${postDelta}`
                : paralyzedHalved
                  ? "麻痹减半 +1"
                  : hasFreeze
                    ? "冰冻限 +1"
                    : "状态结算",
            badgeText: `${totalDelta >= 0 ? "+" : ""}${totalDelta}`,
            badgeTone:
              totalDelta < 0
                ? "negative"
                : baseDelta < 2
                  ? "status"
                  : "positive",
            scoreDelta: totalDelta,
            detail: details.join("，"),
          });
        }
        if (hasBoo) {
          g.booRoundsLeft = Math.max(0, Number(g.booRoundsLeft) - 1);
          if (g.booRoundsLeft <= 0) {
            g.booShield = 0;
            g.booRoundsLeft = 0;
            trace.logEntries.push(
              `防护到期：${g.name} 的害羞幽灵 3 轮防护全部结束。`,
            );
          } else {
            trace.logEntries.push(
              `防护倒计时：${g.name} 的害羞幽灵防护剩余 ${g.booRoundsLeft} 轮答题。`,
            );
          }
          pushOutcome(trace.outcomes, {
            groupId: g.id,
            groupName: g.name,
            role: "status",
            motionKind: "use",
            motionKey: "boo",
            motionLabel:
              g.booRoundsLeft > 0
                ? `防护剩 ${g.booRoundsLeft} 轮`
                : "防护已到期",
            badgeText:
              g.booRoundsLeft > 0 ? `剩 ${g.booRoundsLeft} 轮` : "防护到期",
            badgeTone: "neutral",
            scoreDelta: 0,
            detail: "害羞幽灵轮次推进",
          });
        }
      }
      if (!anyProcessed) {
        trace.logEntries.push("当前无待结算的持续状态。");
      }
    }

    const after = snapshotGroups(sandbox.groups, before);
    const result = {
      casterId: caster.id,
      itemKey: sandbox.itemKey,
      actionLabel: isPowerMode
        ? correct
          ? "强力冲刺 · 答对追赶"
          : "强力冲刺 · 答错耗轮"
        : isDefensiveMode
          ? sandbox.itemKey === "star"
            ? correct
              ? allIn
                ? "无敌星 · All In ×2"
                : "无敌星 · 常规答对"
              : "无敌星 · 答错保分"
            : correct
              ? allIn
                ? "巨大蘑菇 · All In"
                : "巨大蘑菇 · 固定 +4"
              : allIn
                ? "巨大蘑菇 · All In 失败"
                : "巨大蘑菇 · 常规答错"
          : "一轮答题状态结算",
      before,
      after,
      outcomes: trace.outcomes.map((o) => {
        const gAfter = after.find((g) => g.id === o.groupId);
        return { ...o, rankDelta: gAfter?.rankDelta || 0 };
      }),
      logEntries: trace.logEntries,
      soundSlots: trace.soundSlots,
      mkwParam: null,
      blooperMasked: sandbox.blooperMasked,
      blooperInfo: sandbox.blooperInfo,
      remainingCharges: primaryItemCharges(sandbox),
      stepCount: sandbox.stepCount,
    };
    sandbox.lastResult = result;
    return result;
  }

  function simulateFrozenUse(sandbox, options = {}) {
    const fx = getCompetitionEffects();
    const before = snapshotGroups(sandbox.groups);
    const target =
      (options.targetId && findGroup(sandbox, options.targetId)) ||
      sandbox.groups.find((g) => fx?.has(g, "freeze"));
    const trace = {
      outcomes: [],
      logEntries: [],
      soundSlots: ["item_ice_flower"],
    };
    if (!target || !fx?.has(target, "freeze")) {
      trace.logEntries.push("当前没有处于冰冻状态的小组。");
    } else {
      const heldKey = target.inventory?.[0]?.key || "green";
      if (!target.inventory.length) target.inventory.push(makeInvItem(heldKey));
      const invCountBefore = target.inventory.length;
      const canceled = fx.cancelUse(target);
      target.itemUsedThisRound = true;
      trace.logEntries.push(
        `解冻拦截：${target.name} 尝试主动使用「${itemName(heldKey)}」→ 本次使用被冰冻取消并立即解冻，原道具「${itemName(heldKey)}」完好保留（库存仍为 ${target.inventory.length}/${invCountBefore}），但计为本轮已用道具！`,
      );
      pushOutcome(trace.outcomes, {
        groupId: target.id,
        groupName: target.name,
        role: "defend",
        motionKind: "defend",
        motionKey: "ice_flower",
        motionLabel: canceled ? "解冻 · 计本轮已用" : "未冰冻",
        badgeText: "解冻 · 计本轮已用",
        badgeTone: "defense",
        scoreDelta: 0,
        detail: `取消使用并解冻，${itemName(heldKey)} 未消耗（计本轮已用道具）`,
      });
    }
    const after = snapshotGroups(sandbox.groups, before);
    const result = {
      casterId: target?.id || sandbox.casterId,
      itemKey: "ice_flower",
      actionLabel: "受冻组尝试用道具（解冻·计本轮已用）",
      before,
      after,
      outcomes: trace.outcomes.map((o) => {
        const gAfter = after.find((g) => g.id === o.groupId);
        return { ...o, rankDelta: gAfter?.rankDelta || 0 };
      }),
      logEntries: trace.logEntries,
      soundSlots: trace.soundSlots,
      mkwParam: null,
      blooperMasked: sandbox.blooperMasked,
      blooperInfo: sandbox.blooperInfo,
      remainingCharges: primaryItemCharges(sandbox),
      stepCount: sandbox.stepCount,
    };
    sandbox.lastResult = result;
    return result;
  }

  function simulateDizzyUse(sandbox, options = {}) {
    const fx = getCompetitionEffects();
    const before = snapshotGroups(sandbox.groups);
    const actor =
      (options.targetId && findGroup(sandbox, options.targetId)) ||
      sandbox.groups.find((g) => fx?.has(g, "dizziness"));
    const trace = {
      outcomes: [],
      logEntries: [],
      soundSlots: ["item_boomerang_flower"],
    };
    if (!actor || !fx?.has(actor, "dizziness")) {
      trace.logEntries.push("当前没有处于眩晕状态的小组。");
    } else {
      const roll =
        typeof options.forceRedirect === "boolean"
          ? options.forceRedirect
            ? 0.1
            : 0.9
          : sandbox.rng();
      const redirected = roll < 1 / 3;
      if (actor.competitionEffects?.dizziness) {
        actor.competitionEffects.dizziness.remaining -= 1;
        if (actor.competitionEffects.dizziness.remaining <= 0) {
          delete actor.competitionEffects.dizziness;
        }
      }
      const remain = actor.competitionEffects?.dizziness?.remaining || 0;
      if (redirected) {
        trace.logEntries.push(
          `眩晕转向：${actor.name} 发动定向攻击（红龟壳 -1/3）→ 33% 眩晕判定命中，攻击反转打向自己！（眩晕剩余 ${remain} 次）`,
        );
        resolveAttackOnTarget(sandbox, actor, actor, "red", 3, trace, {
          ignorePrimary: true,
        });
      } else {
        const rankedNow = ordered(sandbox.groups);
        const pos = rankedNow.findIndex((g) => g.id === actor.id);
        const foe =
          rankedNow[pos - 1] ||
          rankedNow[pos + 1] ||
          sandbox.groups.find((g) => g.id !== actor.id);
        trace.logEntries.push(
          `眩晕未转向：${actor.name} 发动定向攻击（红龟壳 -1/3）→ 33% 判定未触发，正常命中 ${foe.name}（眩晕剩余 ${remain} 次）。`,
        );
        resolveAttackOnTarget(sandbox, actor, foe, "red", 3, trace);
      }
    }
    const after = snapshotGroups(sandbox.groups, before);
    const result = {
      casterId: actor?.id || sandbox.casterId,
      itemKey: "boomerang_flower",
      actionLabel: "眩晕组尝试用攻击道具",
      before,
      after,
      outcomes: trace.outcomes.map((o) => {
        const gAfter = after.find((g) => g.id === o.groupId);
        return { ...o, rankDelta: gAfter?.rankDelta || 0 };
      }),
      logEntries: trace.logEntries,
      soundSlots: trace.soundSlots,
      mkwParam: null,
      blooperMasked: sandbox.blooperMasked,
      blooperInfo: sandbox.blooperInfo,
      remainingCharges: primaryItemCharges(sandbox),
      stepCount: sandbox.stepCount,
    };
    sandbox.lastResult = result;
    return result;
  }

  function liftBlooperVeil(sandbox) {
    const before = snapshotGroups(sandbox.groups);
    sandbox.blooperMasked = false;
    const after = snapshotGroups(sandbox.groups, before);
    const caster = findGroup(sandbox, sandbox.casterId);
    const result = {
      casterId: sandbox.casterId,
      itemKey: "blooper",
      actionLabel: "解除墨汁遮蔽",
      before,
      after,
      outcomes: [
        {
          groupId: caster.id,
          groupName: caster.name,
          role: "boost",
          motionKind: "heal",
          motionKey: "blooper",
          motionLabel: "墨汁已消散",
          badgeText: "恢复显示",
          badgeTone: "positive",
          scoreDelta: 0,
          rankDelta: 0,
          detail: "全场分数恢复可见",
        },
      ],
      logEntries: ["墨汁消散：沙盒 6 组真实分数已重新清晰可见。"],
      soundSlots: [],
      mkwParam: sandbox.blooperInfo
        ? {
            label: `已解除 · 原遮蔽时长 ${sandbox.blooperInfo.durationSec}s`,
          }
        : null,
      blooperMasked: false,
      blooperInfo: sandbox.blooperInfo,
      remainingCharges: primaryItemCharges(sandbox),
      stepCount: sandbox.stepCount,
    };
    sandbox.lastResult = result;
    return result;
  }

  function runFollowUp(sandbox, actionId, options = {}) {
    switch (actionId) {
      case "incoming_attack":
        return simulateIncomingAttack(sandbox, options);
      case "incoming_lightning":
        return simulateIncomingAttack(sandbox, {
          ...options,
          attackKey: "lightning",
        });
      case "answer_correct":
        return simulateAnswer(sandbox, {
          ...options,
          correct: true,
          allIn: false,
        });
      case "answer_allin":
        return simulateAnswer(sandbox, {
          ...options,
          correct: true,
          allIn: true,
        });
      case "answer_wrong":
        return simulateAnswer(sandbox, {
          ...options,
          correct: false,
          allIn:
            typeof options.allIn === "boolean"
              ? options.allIn
              : sandbox.itemKey === "star",
        });
      case "answer_round":
        return simulateAnswer(sandbox, {
          ...options,
          correct: true,
          allIn: false,
        });
      case "frozen_use":
        return simulateFrozenUse(sandbox, options);
      case "dizzy_use":
        return simulateDizzyUse(sandbox, options);
      case "lift_blooper":
        return liftBlooperVeil(sandbox);
      default:
        throw new Error("未知的沙盒演练动作：" + actionId);
    }
  }

  return Object.freeze({
    ITEM_KEYS,
    ITEM_META,
    DEFENSE_CAPABLE_KEYS: Object.freeze([...DEFENSE_CAPABLE_KEYS]),
    isRandomItem,
    listScenarios,
    create,
    reset,
    reroll,
    canStep,
    getAvailableActions,
    snapshot,
    step,
    runFollowUp,
    simulateIncomingAttack,
    simulateAnswer,
    simulateFrozenUse,
    simulateDizzyUse,
    liftBlooperVeil,
  });
})();
globalThis.ItemDemoSandbox = ItemDemoSandbox;
