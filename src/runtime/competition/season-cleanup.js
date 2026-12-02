/* ===== 封神榜结算后的完整课堂清场 =====
   保留：小组名称、组员、颜色、程序设置、音频/图标自定义、封神榜档案。
   清空：本轮比赛产生的一切状态与统计。 */
function resetCompetitionDataAfterSettlement() {
  cancelScoreAnimationAndSync();
  state.seasonId = StableIdentity.createSeasonId();

  /* 1. 小组本轮数据 */
  state.groups.forEach((g) => {
    g.score = 0;
    g.displayScore = 0;
    g.allIn = false;
    g.selectedOpt = "";
    g.resultText = "";
    g.animState = "";

    g.inventory = [];
    g.itemStats = { correct: 0, wrong: 0, draws: 0, used: 0 };
    g.itemEffect = null;
    g.competitionEffects = {};
    g.booShield = 0;
    ItemRoundUse.reset(g);

    delete g.booRoundsLeft;
    delete g.roundItemContinuationKey;
    delete g.__spinyHornDecisionPending;
    delete g.__spinyHornDeclined;
    delete g._pendingItemScore;
    delete g._displayScoreHold;
  });

  /* 2. 回合状态 */
  state.roundActive = false;
  state.evaluated = true;
  state.correctAns = "";
  delete state.correctAnswer;
  state.hasStartedOnce = false;
  state.lastRoundAllIn = null;
  state.lessonSession = null;
  if (typeof window !== "undefined") window.__lessonRestoredFromSave = false;
  if ("roundNo" in state) state.roundNo = 0;

  /* 3. 道具全局状态。
     customIcons 与 drawConfig 属于用户配置，不属于课堂战绩，所以保留。 */
  const customIcons =
    state.itemGlobal && state.itemGlobal.customIcons
      ? state.itemGlobal.customIcons
      : STORAGE.getJSON("politics_item_icons", {});
  const drawConfig = globalThis.ItemDrawPolicy?.normalizeConfig
    ? globalThis.ItemDrawPolicy.normalizeConfig(state.itemGlobal?.drawConfig)
    : state.itemGlobal?.drawConfig || {
        mode: "24KartRace",
        switchPreset: "ALL",
      };

  state.itemGlobal = {
    blooperUntil: 0,
    totalDraws: 0,
    pickerHistory: [],
    handRaiseHistory: [],
    handRaiseTotal: 0,
    pkTotal: 0,
    customIcons: customIcons,
    drawConfig,
    mkwState: {
      matchStartedAt: Date.now(),
      lastUsedAt: {},
      lastUsedSession: {},
    },
    drawThrottle: {
      sequence: 0,
      nextEligible: { lightning: 0, blooper: 0 },
      groupStrongSkip: {},
    },
    drawSessionThrottle: {
      sessionNo: 0,
      nextEligibleSession: { lightning: 0, blooper: 0, spiny: 0 },
      groupStrongSkip: {},
    },
  };

  /* 4. 随机点名 / 抽签去重池 */
  state.picker = state.picker || {};
  state.picker.pickedStudentKeys = [];
  state.picker.pickedGroupIds = [];
  state.picker.preselectedGroupIds = [];

  /* 5. 手动举手与道具抽取中的临时状态 */
  handRaiseGroupId = null;
  if (typeof handItemDrawGroupId !== "undefined") handItemDrawGroupId = null;
  if (typeof handItemPendingKey !== "undefined") handItemPendingKey = null;
  if (typeof handItemDrawStartedAt !== "undefined") handItemDrawStartedAt = 0;
  if (typeof activeGlobalDrawSession !== "undefined")
    activeGlobalDrawSession = null;
  if (typeof itemDrawBusy !== "undefined") itemDrawBusy = false;
  if (typeof firstHandDrawPendingFlag !== "undefined")
    firstHandDrawPendingFlag = true;

  /* 6. 随机点名当前结果与槽位 */
  try {
    if (typeof slotEngine !== "undefined") {
      slotEngine.chosenResult = null;
      slotEngine.isSpinning = false;
    }
    if (typeof resetSlotDisplay === "function") resetSlotDisplay();
  } catch (e) {}

  /* 7. 持续效果 / 视觉遮罩 / 定时器 */
  try {
    document.getElementById("squidVeil")?.classList.remove("active");
    document
      .querySelectorAll(".squid-hidden-score")
      .forEach((el) => el.classList.remove("squid-hidden-score"));
  } catch (e) {}

  /* 8. 本轮操作历史也清空，避免结算后还能“撤销回上一届”。 */
  try {
    historyStack = [];
    if (!globalThis.ClassroomSandbox?.isActive?.()) {
      STORAGE.setJSON(
        typeof LEGACY_HISTORY_STACK_KEY !== "undefined"
          ? LEGACY_HISTORY_STACK_KEY
          : "politics_history_v26",
        [],
      );
    }
  } catch (e) {}

  /* 9. 确保持久化后的课堂统计也从 0 开始 */
  try {
    if (!globalThis.ClassroomSandbox?.isActive?.()) {
      STORAGE.setJSON("politics_item_global", state.itemGlobal);
    }
  } catch (e) {}

  /* 10. 界面上的临时窗口状态 */
  if (typeof activeItemGroupId !== "undefined") activeItemGroupId = null;
  if (typeof pickerInfoTab !== "undefined") pickerInfoTab = "history";

  try {
    if (typeof closeItemWindow === "function") closeItemWindow();
    else document.getElementById("itemModalBackdrop")?.classList.remove("active");
    if (typeof closeHandRaise === "function") closeHandRaise();
    else document.getElementById("handRaiseBackdrop")?.classList.remove("active");
    document.getElementById("itemRouletteBackdrop")?.classList.remove("active");
  } catch (e) {}

  /* 再走一次规范化，保证所有必要字段都存在。 */
  if (typeof resetRandomEventSeason === "function") resetRandomEventSeason();
  ensureClassroomExtendedState();
}
