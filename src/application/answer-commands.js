/* Answer controls share transaction safety without changing the legacy undo list. */
const AnswerCommands = (() => {
  function ensureClassStarted() {
    if (
      typeof LessonSession !== "undefined" &&
      !LessonSession.isActive(state)
    ) {
      showToast("当前为课前准备状态，请先点击底栏 ▶ 开始上课");
      return false;
    }
    return true;
  }
  function select(groupId, opt) {
    if (!ensureClassStarted()) return false;
    if (!state.roundActive || state.evaluated) return;
    const group = state.groups.find((g) => g.id === groupId);
    if (!group) return;
    playSound("ui_click");
    return runClassroomCommand(
      `${group.name} 选择答案`,
      () => {
        group.selectedOpt = group.selectedOpt === opt ? "" : opt;
        return true;
      },
      { recordHistory: false },
    );
  }
  function toggleAllIn(groupId) {
    if (!ensureClassStarted()) return false;
    const group = state.groups.find((g) => g.id === groupId);
    if (
      group &&
      state.roundActive &&
      !state.evaluated &&
      group.itemUsedThisRound
    ) {
      showToast(`${group.name} 本题已经使用过道具，不能再 All In`);
      return false;
    }
    if (!state.roundActive || state.evaluated || !group) return;
    if (!group.allIn && Number(group.score) <= 0) {
      showToast("0 分或负分时无法开启 All In");
      return false;
    }
    if (!group.allIn && CompetitionEffects.blockedAllIn(group)) {
      showToast(group.name + " 冰冻或麻痹期间不能 All In");
      return false;
    }
    playSound("ui_click");
    const committed = runClassroomCommand(
      `${group.name} 切换 All In`,
      () => {
        group.allIn = !group.allIn;
        return true;
      },
      { recordHistory: false },
    );
    if (!committed) return false;
    const ratioMet = checkAllInRatio();
    if (ratioMet) {
      if (bgmEngine.state === "THINKING") {
        bgmTransitionThinkingToBattle();
      }
    } else {
      if (bgmEngine.state === "BATTLE" || bgmEngine.state === "TRANSITION") {
        bgmTransitionBattleToThinking();
      }
    }
  }

  function batchSelect(opt) {
    if (!ensureClassStarted()) return false;
    if (!state.roundActive || state.evaluated) {
      showToast("请先开始答题");
      return false;
    }
    playSound("ui_click");
    const committed = runClassroomCommand(
      "批量选择答案",
      () => {
        state.groups.forEach((group) => {
          group.selectedOpt = opt;
        });
        return true;
      },
      { recordHistory: false },
    );
    if (!committed) return false;
    showToast(`已选 ${opt}`);
    return true;
  }
  function batchToggleAllIn() {
    if (!ensureClassStarted()) return false;
    if (!state.roundActive || state.evaluated) {
      showToast("请先开始答题");
      return false;
    }
    playSound("ui_click");
    const eligible = state.groups.filter(
      (group) =>
        Number(group.score) > 0 &&
        !CompetitionEffects.blockedAllIn(group) &&
        !group.itemUsedThisRound,
    );
    if (!eligible.length) {
      if (state.groups.some((group) => group.allIn)) {
        runClassroomCommand(
          "清理无效 All In",
          () => {
            state.groups.forEach((group) => {
              group.allIn = false;
            });
            return true;
          },
          { recordHistory: false },
        );
      }
      showToast("当前没有可开启 All In 的小组");
      return false;
    }
    const targetState = !eligible.every((group) => group.allIn);
    const eligibleIds = new Set(eligible.map((group) => group.id));
    const committed = runClassroomCommand(
      "批量切换 All In",
      () => {
        state.groups.forEach((group) => {
          group.allIn = targetState && eligibleIds.has(group.id);
        });
        return true;
      },
      { recordHistory: false },
    );
    if (!committed) return false;
    const ratioMet = checkAllInRatio();
    if (ratioMet) {
      if (bgmEngine.state === "THINKING") bgmTransitionThinkingToBattle();
    } else if (
      bgmEngine.state === "BATTLE" ||
      bgmEngine.state === "TRANSITION"
    ) {
      bgmTransitionBattleToThinking();
    }
    const excluded = state.groups.length - eligible.length;
    if (targetState) {
      showToast(
        excluded > 0
          ? `已快速 All；${excluded} 个小组因已用道具、负/零分或受控被排除`
          : "已全All",
      );
    } else {
      showToast("已取消");
    }
    return true;
  }

  let generation = 0;
  Reliability.onDefenseInvalidation(() => {
    generation++;
  });
  async function correct(opt) {
    if (!ClassroomWriteBarrier.allow()) return false;
    if (!ensureClassStarted()) return false;
    if (state.evaluated) return false;
    const classroom = state,
      groups = state.groups,
      season = state.seasonId;
    const previous = state.correctAns,
      started = state.roundActive,
      revision = generation;
    if (previous !== opt) {
      const unanswered = state.groups.filter((g) => g.selectedOpt === "");
      if (unanswered.length) {
        const names = unanswered.map((g) => g.name).join("、");
        const accepted = await programConfirm(
          `仍有 ${unanswered.length} 个小组尚未完成作答：${names}\n现在选定正确答案后，未作答小组将保持“未作答”状态。`,
          {
            title: "作答尚未完成",
            cancelText: "返回检查",
            okText: `继续选择 ${opt}`,
          },
        );
        if (!accepted) return false;
      }
    }
    if (!ClassroomWriteBarrier.allow()) return false;
    if (
      state !== classroom ||
      state.groups !== groups ||
      state.seasonId !== season ||
      state.evaluated ||
      state.correctAns !== previous ||
      state.roundActive !== started ||
      generation !== revision
    ) {
      showToast("课堂状态已变化，请重新选择正确答案。");
      return false;
    }
    const accepted = runClassroomCommand(
      "选择正确答案",
      () => {
        state.correctAns = previous === opt ? "" : opt;
        return true;
      },
      { recordHistory: false },
    );
    if (!accepted) return false;
    const result = await classroomCommands.whenIdle();
    if (!result.ok) return false;
    playSound("ui_click");
    return true;
  }
  return { select, toggleAllIn, correct, batchSelect, batchToggleAllIn };
})();
