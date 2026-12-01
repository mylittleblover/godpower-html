/* Additive status state; legacy itemEffect owns defense charges independently. */
globalThis.CompetitionEffects = (() => {
  const definitions = Object.freeze({
    burn: { name: "灼烧", duration: 2, negative: true },
    freeze: { name: "冰冻", duration: 2, negative: true },
    paralysis: { name: "麻痹", duration: 2, negative: true },
    poison: { name: "中毒", duration: 3, negative: true },
    dizziness: { name: "眩晕", duration: 2, roundsDuration: 3, negative: true },
    invincible: { name: "无敌", duration: 2 },
    mega: { name: "巨大化", duration: 2 },
  });
  /* Invincible and mega last a fixed number of answer rounds, not a number of
     attacks absorbed: a defense that never gets attacked still expires. */
  const DEFENSIVE_ROUNDS = 2;
  const defensiveType = (key) =>
    key === "invincible" ? "star" : key === "mega" ? "mega" : null;
  const negative = Object.keys(definitions).filter(
    (k) => definitions[k].negative,
  );
  function normalize(group) {
    const raw = group.competitionEffects;
    const effects = {};
    for (const key of Object.keys(definitions)) {
      if (key === "invincible" || key === "mega") continue;
      const remaining = Number(raw?.[key]?.remaining);
      if (Number.isSafeInteger(remaining) && remaining > 0) {
        const entry = { remaining: Math.min(remaining, 999) };
        if (key === "dizziness") {
          const rawRounds = raw?.[key]?.roundsRemaining;
          if (rawRounds !== undefined) {
            const rr = Number(rawRounds);
            if (!Number.isSafeInteger(rr) || rr <= 0) continue;
            entry.roundsRemaining = Math.min(rr, 999);
          } else {
            entry.roundsRemaining = definitions.dizziness.roundsDuration;
          }
        }
        if (
          typeof raw?.[key]?.casterGroupUid === "string" &&
          raw[key].casterGroupUid.length <= 128
        )
          entry.casterGroupUid = raw[key].casterGroupUid;
        effects[key] = entry;
      }
    }
    group.competitionEffects = effects;
    return effects;
  }
  function has(group, key) {
    if (key === "invincible" || key === "mega")
      return group?.itemEffect?.type === defensiveType(key);
    return Number(group?.competitionEffects?.[key]?.remaining) > 0;
  }
  function apply(group, key, duration = definitions[key]?.duration) {
    if (key === "invincible" || key === "mega") return false; // Only the corresponding inventory item grants these states.
    if (!definitions[key] || !Number.isSafeInteger(duration) || duration <= 0)
      return false;
    // Invincible and mega block every ordinary status, including negative ones.
    if (has(group, "invincible") || has(group, "mega")) return false;
    const effects = normalize(group);
    /* Only one status may be active at a time: a different status is refused
       rather than coexisting. Re-applying the same one refreshes its timer. */
    const others = Object.keys(effects).filter((name) => name !== key);
    if (others.length) return false;
    const entry = {
      remaining: Math.max(
        effects[key]?.remaining || 0,
        Math.min(duration, 999),
      ),
    };
    if (key === "dizziness") {
      entry.roundsRemaining = Math.max(
        effects[key]?.roundsRemaining || 0,
        definitions.dizziness.roundsDuration,
      );
    }
    effects[key] = entry;
    if (key === "freeze" || key === "paralysis") group.allIn = false;
    return true;
  }
  /* Grants a defensive state on the round-based clock. */
  function arm(group, type) {
    const rounds = DEFENSIVE_ROUNDS;
    group.itemEffect = {
      ...(group.itemEffect || {}),
      type,
      roundsLeft: rounds,
      startedAt: Date.now(),
    };
    delete group.itemEffect.hitsLeft;
    return group.itemEffect;
  }
  /* Ends a defensive state, releasing the mega item it keeps in the main slot. */
  function release(group) {
    const type = group?.itemEffect?.type;
    if (type !== "star" && type !== "mega") return false;
    if (type === "mega") {
      const ix = (group.inventory || []).findIndex((x) => x.key === "mega");
      if (ix >= 0) group.inventory.splice(ix, 1);
    }
    const featherDodge = Number(group.itemEffect?.featherDodge || 0);
    group.itemEffect = featherDodge > 0 ? { featherDodge } : null;
    return true;
  }
  function tick(group, key) {
    if (key === "invincible" || key === "mega") return;
    if (!has(group, key)) return;
    if (--group.competitionEffects[key].remaining <= 0)
      delete group.competitionEffects[key];
  }
  /* One answer round passes for a defensive state. */
  function tickDefensive(group) {
    const type = group?.itemEffect?.type;
    if (type !== "star" && type !== "mega") return;
    const left = Number(group.itemEffect.roundsLeft);
    const next =
      (Number.isSafeInteger(left) && left > 0 ? left : DEFENSIVE_ROUNDS) - 1;
    if (next <= 0) return release(group);
    group.itemEffect.roundsLeft = next;
  }
  function cleanse(group) {
    const effects = normalize(group);
    negative.forEach((key) => delete effects[key]);
  }
  function blockedAllIn(group) {
    return (
      has(group, "freeze") ||
      has(group, "paralysis") ||
      !!group?.itemEffect?.iceLock
    );
  }
  function cancelUse(group, options = {}) {
    const hasModern = has(group, "freeze");
    const hasLegacy = !!group?.itemEffect?.iceLock;
    if (!hasModern && !hasLegacy) return false;
    if (hasModern) delete group.competitionEffects.freeze;
    if (hasLegacy) {
      delete group.itemEffect.iceLock;
      delete group.itemEffect.iceRoundsLeft;
      if (!Object.keys(group.itemEffect).length) group.itemEffect = null;
    }
    if (options.roundActive && !options.evaluated) {
      if (globalThis.ItemRoundUse?.mark)
        globalThis.ItemRoundUse.mark(group, null);
      else {
        group.itemUsedThisRound = true;
        group.roundItemInstanceId = "";
      }
      group.allIn = false;
    } else if (typeof globalThis.markItemUsedThisRound === "function") {
      globalThis.markItemUsedThisRound(group, null);
    }
    return true;
  }
  function redirect(group, targeted, random) {
    if (!targeted || !has(group, "dizziness")) return false;
    const redirected = random() < 1 / 3;
    tick(group, "dizziness");
    return redirected;
  }
  function answer(group, before, after, random, facts = {}) {
    const eventFlatBonus = Number(facts.eventFlatBonus) || 0;
    const wasStar = has(group, "invincible");
    const wasMega = has(group, "mega");
    const wasOvertakeActive = wasStar || wasMega;
    if (wasStar) {
      if (facts.correct === true) {
        if (facts.allIn) {
          after = Math.max(before + 4, before * 2) + eventFlatBonus;
        } else {
          const gain = Math.max(
            4,
            4 + Math.min(12, Math.round(Math.max(0, before) * 0.15)),
          );
          after = before + gain + eventFlatBonus;
        }
      } else if (facts.correct === false) {
        after = before;
      }
    } else if (wasMega) {
      if (facts.correct === true && !facts.allIn) {
        const baseGain = Math.max(2, Number(facts.baseGain) || 2);
        after = before + Math.max(4, baseGain + 2) + eventFlatBonus;
      } else if (facts.correct === false && !facts.allIn) {
        after = before;
      }
    }
    let answerDelta = after - before;
    if (has(group, "freeze") || group.itemEffect?.iceLock) {
      const preservedFlatBonus =
        facts.correct === false ? 0 : Math.max(0, eventFlatBonus);
      const baseDelta = answerDelta - preservedFlatBonus;
      answerDelta = Math.min(1, baseDelta) + preservedFlatBonus;
    }
    if (has(group, "paralysis") && answerDelta > 0 && random() < 0.5) {
      answerDelta = Math.max(1, Math.floor(answerDelta / 2));
    }
    let rawDotDelta = 0;
    if (has(group, "burn")) rawDotDelta -= 1 + Math.floor(random() * 3);
    if (has(group, "poison")) rawDotDelta -= 2;
    const scoreBeforeDot = before + answerDelta;
    const finalScore =
      rawDotDelta < 0 && scoreBeforeDot >= 0
        ? Math.max(0, scoreBeforeDot + rawDotDelta)
        : scoreBeforeDot + rawDotDelta;
    const postDelta = finalScore - scoreBeforeDot;
    for (const key of Object.keys(definitions)) {
      if (key === "dizziness") {
        if (has(group, "dizziness")) {
          const currentRounds = Number(
            group.competitionEffects.dizziness.roundsRemaining,
          );
          const nextRounds =
            (Number.isSafeInteger(currentRounds) && currentRounds > 0
              ? currentRounds
              : definitions.dizziness.roundsDuration) - 1;
          if (nextRounds <= 0) delete group.competitionEffects.dizziness;
          else group.competitionEffects.dizziness.roundsRemaining = nextRounds;
        }
      } else {
        tick(group, key);
      }
    }
    // The defensive clock advances once per answered round.
    tickDefensive(group);
    return {
      answerDelta,
      postDelta,
      score: finalScore,
      wasOvertakeActive,
    };
  }
  /* Card and tooltip labels stay minimal: a status is its name plus how long it
     has left. The full rules live in the encyclopedia, not on the card. */
  function labels(group) {
    return Object.entries(definitions)
      .filter(([key]) => has(group, key))
      .map(([key, d]) => {
        if (key === "invincible" || key === "mega") {
          const left = Number(group.itemEffect?.roundsLeft);
          return `${d.name} · 剩余 ${Number.isSafeInteger(left) && left > 0 ? left : DEFENSIVE_ROUNDS} 轮`;
        }
        if (key === "dizziness") {
          const entry = group.competitionEffects.dizziness;
          const rounds = Number(entry.roundsRemaining);
          const leftRounds =
            Number.isSafeInteger(rounds) && rounds > 0
              ? rounds
              : definitions.dizziness.roundsDuration;
          return `${d.name} · 剩余 ${entry.remaining} 次/${leftRounds} 轮`;
        }
        return `${d.name} · 剩余 ${group.competitionEffects[key].remaining} 次`;
      });
  }
  return {
    definitions,
    negative,
    DEFENSIVE_ROUNDS,
    normalize,
    has,
    apply,
    arm,
    release,
    tickDefensive,
    cleanse,
    blockedAllIn,
    cancelUse,
    redirect,
    answer,
    labels,
  };
})();
