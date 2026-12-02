/* Explicit compatibility owner for item effects applied after base answer scoring. */
const RoundItemEffects = (() => {
  function settle(context) {
    const { rankingsBefore, groupsBefore, answersBefore } = context;
    context.powerCompletedById = context.powerCompletedById || {};
    const defensiveBeforeById = new Map();
    const statusBeforeById = new Map(
      state.groups.map((g) => [
        g.id,
        {
          freeze: CompetitionEffects.has(g, "freeze") || !!g.itemEffect?.iceLock,
          paralysis: CompetitionEffects.has(g, "paralysis"),
          star: CompetitionEffects.has(g, "invincible"),
        },
      ]),
    );
    const runOvertakePunish = (groupId) => {
      const group = state.groups.find((g) => g.id === groupId);
      const prevEffect = defensiveBeforeById.get(groupId);
      const restore = !!(group && prevEffect && !group.itemEffect?.type);
      const savedEffect = restore ? group.itemEffect : null;
      if (restore) group.itemEffect = prevEffect;
      try {
        detectOvertakePunish(groupId, rankingsBefore);
      } finally {
        if (restore) group.itemEffect = savedEffect;
      }
    };
    const powerIds = state.groups
      .filter(
        (g) =>
          g.itemEffect?.type === "power" &&
          eligibleForItems(g) &&
          answersBefore.some((a) => a.id === g.id && a.answered),
      )
      .map((g) => g.id);
    answersBefore.forEach((answer) => {
      const group = state.groups.find(
        (candidate) => candidate.id === answer.id,
      );
      if (!group || !answer.answered) return;
      if (answer.correct) group.itemStats.correct++;
      else group.itemStats.wrong++;
      if (group.itemEffect && group.itemEffect.type === "power") {
        group.itemEffect.totalAnswered =
          (Number(group.itemEffect.totalAnswered) || 0) + 1;
        if (answer.correct)
          group.itemEffect.totalCorrect =
            (Number(group.itemEffect.totalCorrect) || 0) + 1;
        group.itemEffect.roundsLeft--;

        if (group.itemEffect && group.itemEffect.roundsLeft <= 0) {
          context.powerCompletedById[group.id] = {
            totalAnswered: group.itemEffect.totalAnswered,
            totalCorrect: group.itemEffect.totalCorrect,
          };
          const index = group.inventory.findIndex(
            (item) => item.key === "power",
          );
          if (index >= 0) group.inventory.splice(index, 1);
          const featherDodge = Number(group.itemEffect?.featherDodge || 0);
          group.itemEffect = featherDodge > 0 ? { featherDodge } : null;
        }
      }
      const wasStar = CompetitionEffects.has(group, "invincible");
      const wasMega = CompetitionEffects.has(group, "mega");
      if (
        group.itemEffect &&
        (group.itemEffect.type === "star" || group.itemEffect.type === "mega")
      ) {
        defensiveBeforeById.set(group.id, { ...group.itemEffect });
      }
      const scoreBeforeEffect = Number(group.score) || 0;
      const result = CompetitionEffects.answer(
        group,
        answer.scoreBefore,
        group.score,
        () => Math.random(),
        answer,
      );
      if (wasStar) {
        group.resultText = answer.correct
          ? answer.allIn
            ? `无敌答对（×2保底，+${result.answerDelta}）`
            : `无敌答对（+${result.answerDelta}）`
          : "无敌保护（答错保分）";
      } else if (wasMega && answer.correct && !answer.allIn) {
        group.resultText = `巨大化答对（+${result.answerDelta}）`;
      }
      group.score = result.score;
      group.displayScore = group.score;
      const effectDelta = (Number(group.score) || 0) - scoreBeforeEffect;
      if (effectDelta !== 0) {
        globalThis.LessonSession?.recordItemScoreDelta(
          state,
          group,
          effectDelta,
        );
      }
      if (!powerIds.length) runOvertakePunish(group.id);
    });
    const before =
      groupsBefore ||
      rankingsBefore.map((id) => ({
        id,
        score: answersBefore.find((a) => a.id === id)?.scoreBefore || 0,
      }));
    const powerAnswers = answersBefore.map((a) => {
      const snap = statusBeforeById.get(a.id);
      return snap
        ? {
            ...a,
            freeze: !!(a.freeze || snap.freeze),
            paralysis: !!(a.paralysis || snap.paralysis),
            star: !!(a.star || snap.star),
          }
        : a;
    });
    const updates = PowerRound.calculate({
      before,
      after: state.groups,
      answers: powerAnswers,
      activeIds: powerIds,
    });
    for (const update of updates) {
      const group = state.groups.find((g) => g.id === update.id);
      if (!group) continue;
      const scoreBeforePower = Number(group.score) || 0;
      group.score = group.displayScore = update.score;
      const powerDelta = (Number(group.score) || 0) - scoreBeforePower;
      if (powerDelta !== 0) {
        globalThis.LessonSession?.recordItemScoreDelta(
          state,
          group,
          powerDelta,
        );
      }
    }
    if (powerIds.length)
      for (const answer of answersBefore)
        if (answer.answered) runOvertakePunish(answer.id);
    globalThis.LessonSession?.recordRoundCompleted(state);
    return true;
  }
  function expire({ answersBefore }) {
    const answered = new Map(
      answersBefore.map((answer) => [answer.id, answer.answered]),
    );
    state.groups.forEach((group) => {
      if (group.itemEffect?.iceLock && answered.get(group.id)) {
        const left = Number(group.itemEffect.iceRoundsLeft || 3) - 1;
        group.itemEffect.iceRoundsLeft = left;
        if (left <= 0) {
          delete group.itemEffect.iceLock;
          delete group.itemEffect.iceRoundsLeft;
          if (!Object.keys(group.itemEffect).length) group.itemEffect = null;
          showToast(`${group.name} 的冰冻状态已自然解除`);
        }
      }
      if (Number(group.booRoundsLeft || 0) > 0 && answered.get(group.id)) {
        group.booRoundsLeft = Math.max(
          0,
          Number(group.booRoundsLeft) - 1,
        );
        if (group.booRoundsLeft <= 0) {
          group.booShield = 0;
          delete group.booRoundsLeft;
        }
      }
      ItemRoundUse.reset(group);
    });
    return true;
  }
  return { settle, expire };
})();
