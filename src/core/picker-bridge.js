/* Authoritative, presentation-neutral picker port. All commands reuse the existing classroom engine. */
window.GodpowerPicker = (() => {
  "use strict";
  let phase = "idle",
    serial = 0,
    resultId = null,
    preparing = false,
    external = false,
    externalEffects = true;
  const listeners = new Set();
  let revealStyle = "aurora";
  function notify(next) {
    if (next === "rolling") {
      resultId = `pick-${Date.now()}-${++serial}`;
      revealStyle = randomEffectStyle();
    }
    if (next === "idle" || next === "cancelled") {
      next = "idle";
      resultId = null;
    }
    if (next) phase = next;
    const snapshot = getSnapshot();
    if (typeof window.syncPickerItemActions === "function") {
      try {
        window.syncPickerItemActions();
      } catch (e) {
        console.error("Picker item actions sync failed", e);
      }
    }
    for (const listener of listeners) {
      try {
        listener(snapshot);
      } catch (e) {
        console.error("Picker observer failed", e);
      }
    }
    return snapshot;
  }
  function isItemsEnabled() {
    return typeof isCommunismMode === "function" ? !!isCommunismMode() : true;
  }
  function isItemActionBusy() {
    return Boolean(
      (typeof itemDrawBusy !== "undefined" && itemDrawBusy) ||
        (typeof handItemDrawTimer !== "undefined" && handItemDrawTimer) ||
        window.itemCommandActive,
    );
  }
  function currentResult() {
    const win = slotEngine.chosenResult;
    if (!win || !resultId) return null;
    const source = state.picker.mode === "group" ? win : win.group;
    const group = state.groups.find((g) => g.id === source?.id);
    if (
      !group ||
      group !== source ||
      (state.picker.mode !== "group" &&
        !group.members?.includes(win.memberName))
    )
      return null;
    const student =
      state.picker.mode === "group" ? null : parseStudentEntry(win.memberName);
    const avatarDataUrl =
      state.picker.mode === "group"
        ? window.ClassroomAvatarDisplay?.groupDataUrlCached(group) || ""
        : window.ClassroomAvatarDisplay?.studentDataUrl(
            group,
            win.memberName,
            win.memberIndex,
          ) || "";
    const itemsEnabled = isItemsEnabled();
    const drawBusy = isItemActionBusy();
    const inventory = Array.isArray(group.inventory) ? group.inventory : [];
    const inventoryCount = Math.min(3, Math.max(0, inventory.length));
    const eligible =
      typeof eligibleForItems === "function"
        ? !!eligibleForItems(group)
        : Number(group.score || 0) >= 0;
    const canDraw = Boolean(
      itemsEnabled &&
        !state.isLocked &&
        !drawBusy &&
        eligible &&
        inventoryCount < 3,
    );
    let drawReason = "";
    if (!itemsEnabled) drawReason = "已关闭道具";
    else if (state.isLocked) drawReason = "课堂已锁定";
    else if (drawBusy) drawReason = "道具抽取中";
    else if (!eligible) drawReason = "负分保护";
    else if (inventoryCount >= 3) drawReason = "道具槽已满";
    const mainItem = inventory[0] || null;
    const mainItemKey = typeof mainItem?.key === "string" ? mainItem.key : "";
    const mainItemName =
      mainItemKey && typeof ITEM_DEFS !== "undefined" && ITEM_DEFS[mainItemKey]
        ? ITEM_DEFS[mainItemKey].name || mainItemKey
        : mainItemKey;
    const mainItemCharges = mainItem
      ? Math.max(0, Math.floor(Number(mainItem.charges || 0)))
      : 0;
    const useState =
      itemsEnabled && typeof queueUseState === "function"
        ? queueUseState(group, 0)
        : null;
    const canUse = useState
      ? Boolean(itemsEnabled && !state.isLocked && !drawBusy && useState.usable)
      : Boolean(
          itemsEnabled &&
            !state.isLocked &&
            !drawBusy &&
            eligible &&
            inventoryCount > 0,
        );
    const useLabel = !itemsEnabled
      ? "已关闭道具"
      : useState && typeof useState.label === "string"
        ? useState.label
        : inventoryCount > 0
          ? "使用主要道具"
          : "空道具槽";
    return {
      id: resultId,
      mode: state.picker.mode,
      groupId: group.id,
      groupName: group.name,
      groupNo: group.groupNo || group.id,
      color: group.color,
      score: group.score,
      name: student?.name || group.name,
      number: student?.number ?? null,
      avatarDataUrl,
      groupAvatarDataUrl:
        window.ClassroomAvatarDisplay?.ownGroupDataUrlCached(group) || "",
      memberName: state.picker.mode === "group" ? null : win.memberName,
      inventoryCount,
      canDraw,
      drawReason,
      canUse,
      useLabel,
      mainItemKey,
      mainItemName,
      mainItemCharges,
    };
  }
  /* Ten presentations; a reveal picks one at random so the show stays varied.
     The saved setting chooses the pool: "aurora"/"burst" now mean "any". */
  const EFFECT_STYLES = [
    "aurora",
    "burst",
    "ripple",
    "starlight",
    "spotlight",
    "confetti",
    "vortex",
    "prism",
    "bloom",
    "comet",
  ];
  function randomEffectStyle() {
    return EFFECT_STYLES[Math.floor(Math.random() * EFFECT_STYLES.length)];
  }
  globalThis.randomEffectStyle = randomEffectStyle;
  globalThis.EFFECT_STYLES = EFFECT_STYLES;
  function getSnapshot() {
    const actual = slotEngine.isSpinning ? "rolling" : phase;
    const result = ["settling", "revealed"].includes(actual)
      ? currentResult()
      : null;
    const options = ClassroomFeedback.getOptions(),
      motion = DesktopUI.getPreferences();
    const effectEnabled =
      options.pickEffects &&
      motion.motion !== "off" &&
      (window.godpowerDesktop?.role !== "main" || externalEffects) &&
      !(
        motion.systemMotion &&
        matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    return {
      protocolVersion: 1,
      theme: window.GodpowerTheme?.get() || "classic",
      itemsEnabled: isItemsEnabled(),
      phase:
        !slotEngine.isSpinning && !slotEngine.chosenResult && !preparing
          ? "idle"
          : actual,
      mode: state.picker.mode,
      antiRepeat: !!state.picker.antiRepeat,
      preselectedGroupIds: [...(state.picker.preselectedGroupIds || [])],
      remaining: document.getElementById("poolStatusText")?.textContent || "",
      preview: {
        group: document.getElementById("reelTextGroup")?.textContent || "",
        student: document.getElementById("reelTextStudent")?.textContent || "",
      },
      groups: state.groups.map((g, index) => ({
        id: g.id,
        groupNo: g.groupNo || index + 1,
        name: g.name,
        color: g.color,
        members: g.members?.length || 0,
        score: g.score,
      })),
      result,
      slots: options.slots,
      history: (state.itemGlobal?.pickerHistory || [])
        .slice(-30)
        .map((x) => ({ text: x.text, time: x.time })),
      locked: !!state.isLocked,
      unsaved: !!window.classroomUnsavedChanges,
      effects: {
        enabled: effectEnabled,
        style: revealStyle,
        duration: options.duration,
      },
    };
  }
  function cancel() {
    clearInterval(slotEngine.timerGroup);
    clearInterval(slotEngine.timerStudent);
    slotEngine.isSpinning = false;
    slotEngine.chosenResult = null;
    DesktopUI.cancelPickerPreparation();
    stopRollLoop();
    resetSlotDisplay();
    return notify("cancelled");
  }
  async function command(action, payload = {}) {
    if (action === "cancel") {
      cancel();
      return { ok: true };
    }
    if (globalThis.SaveManager?.pendingSettlement?.())
      return { ok: false, error: "SETTLEMENT_RECOVERY" };
    if (action === "stop") {
      if (preparing) cancel();
      else if (slotEngine.isSpinning) stopSlotSpin();
      return { ok: true, phase: getSnapshot().phase };
    }
    if (preparing || slotEngine.isSpinning || phase === "settling")
      return { ok: false, error: "BUSY" };
    if (action === "start") {
      preparing = true;
      notify("preparing");
      try {
        openPickerModal({ internal: true });
        await DesktopUI.togglePicker();
        return {
          ok: slotEngine.isSpinning,
          error: slotEngine.isSpinning ? undefined : "NOT_STARTED",
        };
      } finally {
        preparing = false;
        if (!slotEngine.isSpinning) notify("idle");
      }
    }
    if (action === "mode") {
      if (!["individual", "group", "two_tier"].includes(payload.mode))
        return { ok: false, error: "INVALID_MODE" };
      if (payload.mode === state.picker.mode)
        return { ok: true, persisted: !window.classroomUnsavedChanges };
      setPickerMode(payload.mode);
      saveState();
      notify("idle");
    } else if (action === "antiRepeat") {
      if (typeof payload.enabled !== "boolean")
        return { ok: false, error: "INVALID_VALUE" };
      toggleAntiRepeat(payload.enabled);
      notify();
    } else if (action === "preselect") {
      if (!state.groups.some((g) => g.id === payload.groupId))
        return { ok: false, error: "INVALID_GROUP" };
      toggleGroupPreselect(payload.groupId);
      notify("idle");
    } else if (action === "resetPool") {
      resetPickerPool();
      notify();
    } else if (action === "score") {
      const result = currentResult(),
        delta = payload.delta;
      if (state.isLocked) return { ok: false, error: "LOCKED" };
      if (phase !== "revealed" || !result || result.id !== payload.resultId)
        return { ok: false, error: "STALE_RESULT" };
      if (
        !Number.isSafeInteger(delta) ||
        !delta ||
        !Number.isSafeInteger(result.score + delta)
      )
        return { ok: false, error: "INVALID_SCORE" };
      if (classroomCommands.isPending()) return { ok: false, error: "BUSY" };
      if (applyScoreDelta(result.groupId, delta) !== true)
        return { ok: false, error: "COMMAND_REJECTED" };
      const completion = await classroomCommands.whenIdle();
      syncPickerScoreTarget();
      notify();
      return {
        ok: !!completion.ok,
        persisted: completion.persisted === true,
        ...(completion.error ? { error: completion.error } : {}),
      };
    } else if (action === "pickerDraw") {
      const result = currentResult();
      if (state.isLocked) return { ok: false, error: "LOCKED" };
      if (phase !== "revealed" || !result || result.id !== payload.resultId)
        return { ok: false, error: "STALE_RESULT" };
      if (!isItemsEnabled()) return { ok: false, error: "ITEMS_DISABLED" };
      const conflict = globalThis.ClassroomWriteBarrier?.conflict?.();
      if (conflict)
        return { ok: false, error: conflict.error, reason: conflict.reason };
      if (
        (typeof classroomCommands !== "undefined" &&
          classroomCommands.isPending()) ||
        isItemActionBusy()
      )
        return { ok: false, error: "BUSY" };
      const group = state.groups.find((g) => g.id === result.groupId);
      if (!group) return { ok: false, error: "STALE_RESULT" };
      if (
        (typeof eligibleForItems === "function" && !eligibleForItems(group)) ||
        !Array.isArray(group.inventory) ||
        group.inventory.length >= 3
      )
        return { ok: false, error: "NO_DRAW" };
      if (
        typeof drawPickerItemForPort !== "function" ||
        typeof runClassroomCommand !== "function"
      )
        return { ok: false, error: "COMMAND_REJECTED" };
      const prevDrawSession =
        typeof activeGlobalDrawSession !== "undefined"
          ? activeGlobalDrawSession
          : null;
      let drawn = null;
      const accepted = runClassroomCommand(
        `${group.name} 点名奖励：抽取道具`,
        (ctx) => {
          drawn = drawPickerItemForPort(group, ctx);
          return !!drawn;
        },
        { retainOnPersistenceFailure: false, source: "manual" },
      );
      if (!accepted) {
        if (typeof activeGlobalDrawSession !== "undefined")
          activeGlobalDrawSession = prevDrawSession;
        return {
          ok: false,
          persisted: false,
          error: drawn ? "COMMAND_REJECTED" : "NO_DRAW",
        };
      }
      const completion = await classroomCommands.whenIdle();
      if (!completion?.ok || !drawn) {
        if (typeof activeGlobalDrawSession !== "undefined")
          activeGlobalDrawSession = prevDrawSession;
        if (typeof syncPickerScoreTarget === "function")
          syncPickerScoreTarget();
        notify();
        return {
          ok: false,
          persisted: completion?.persisted === true,
          error: completion?.error || (drawn ? "SAVE_FAILED" : "NO_DRAW"),
        };
      }
      if (typeof syncPickerScoreTarget === "function") syncPickerScoreTarget();
      notify();
      try {
        globalThis.HandItemCinematic?.presentDraw?.({
          group,
          key: drawn.key,
          itemName: drawn.name,
        });
      } catch (e) {
        console.error("Picker draw cinematic failed", e);
      }
      if (typeof playSound === "function") void playSound("big_win");
      return {
        ok: true,
        persisted: completion.persisted === true,
        itemKey: drawn.key,
        itemName: drawn.name,
      };
    } else if (action === "pickerUse") {
      const result = currentResult();
      if (state.isLocked) return { ok: false, error: "LOCKED" };
      if (phase !== "revealed" || !result || result.id !== payload.resultId)
        return { ok: false, error: "STALE_RESULT" };
      if (!isItemsEnabled()) return { ok: false, error: "ITEMS_DISABLED" };
      const conflict = globalThis.ClassroomWriteBarrier?.conflict?.();
      if (conflict)
        return { ok: false, error: conflict.error, reason: conflict.reason };
      if (
        (typeof classroomCommands !== "undefined" &&
          classroomCommands.isPending()) ||
        window.itemCommandActive
      )
        return { ok: false, error: "BUSY" };
      const group = state.groups.find((g) => g.id === result.groupId);
      if (!group) return { ok: false, error: "STALE_RESULT" };
      const mainItem = group.inventory?.[0];
      if (!mainItem) return { ok: false, error: "NO_ITEM" };
      const useState =
        typeof queueUseState === "function"
          ? queueUseState(group, 0)
          : { usable: true };
      if (!useState?.usable) return { ok: false, error: "NO_ITEM" };
      if (typeof useItem !== "function")
        return { ok: false, error: "COMMAND_REJECTED" };
      const mainItemKey = mainItem.key || "";
      const mainItemName =
        (typeof ITEM_DEFS !== "undefined" && ITEM_DEFS[mainItemKey]?.name) ||
        mainItemKey;
      globalThis.HandItemCinematic?.mark?.(group.id);
      const accepted = useItem(group.id, 0);
      if (accepted === false) {
        globalThis.HandItemCinematic?.take?.(null);
        return { ok: false, persisted: false, error: "ITEM_NOT_USED" };
      }
      const completion = await classroomCommands.whenIdle();
      if (typeof syncPickerScoreTarget === "function") syncPickerScoreTarget();
      notify();
      return {
        ok: !!completion?.ok,
        persisted: completion?.persisted === true,
        itemName: mainItemName,
        itemKey: mainItemKey,
        ...(completion?.error ? { error: completion.error } : {}),
      };
    } else return { ok: false, error: "UNKNOWN_COMMAND" };
    if (globalThis.SaveManager?.enabled()) {
      const saved = await SaveManager.whenIdle();
      if (!saved?.ok)
        return {
          ok: false,
          persisted: false,
          error: saved?.error || saved?.message || saved?.code || "SAVE_FAILED",
        };
    }
    return { ok: true, persisted: !window.classroomUnsavedChanges };
  }
  return Object.freeze({
    invalidate: cancel,
    command,
    getSnapshot,
    notify,
    isSettling: () => phase === "settling",
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setExternalEffectsEnabled(value) {
      externalEffects = value === true;
    },
    effectsAllowed: () => externalEffects,
    setExternalPresentation(value) {
      external = value === true;
    },
    isExternalPresentation: () => external,
  });
})();
