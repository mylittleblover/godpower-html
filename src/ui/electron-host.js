/* Transport only. Standalone HTML has no desktop bridge and keeps all existing behavior. */
(() => {
  const desktop = window.godpowerDesktop;
  if (!desktop || desktop.role !== "main") return;
  let flushOwner = null;
  const restoreFlush = (owner) => {
    if (flushOwner !== owner) return;
    window.classroomClosing = false;
    if (owner.inert !== null) document.body.inert = owner.inert;
    flushOwner = null;
  };
  desktop.onSaveFlush?.(async ({ id }) => {
    if (flushOwner) {
      desktop.saveFlushReply({ id, ok: false, error: "FLUSH_BUSY" });
      return;
    }
    const owner = { id, inert: null };
    flushOwner = owner;
    try {
      const ready = await globalThis.SaveManager?.ready();
      if (flushOwner !== owner) return;
      if (globalThis.ClassroomSandbox?.isActive?.()) {
        globalThis.ClassroomSandbox.exit({ silent: true });
      }
      if (ready?.ok === false || globalThis.SaveManager?.blocked?.()) {
        desktop.saveFlushReply({ id, ok: true });
        return;
      }
      owner.inert = document.body.inert;
      document.body.inert = true;
      window.classroomClosing = true;
      if (classroomCommands.isPending() && !classroomCommands.isCommitting())
        Reliability.invalidateDefenseDecisions();
      window.GodpowerPicker?.invalidate();
      await classroomCommands.whenIdle();
      await globalThis.SaveManager?.whenIdle();
      if (window.classroomUnsavedChanges) {
        const result = saveState();
        const saved = result.completion
          ? await result.completion
          : await result;
        if (!saved.ok)
          throw Error(saved.error || saved.message || "退出前保存失败");
      }
      await globalThis.SaveManager?.whenIdle();
      if (window.classroomUnsavedChanges)
        throw Error("还有未保存的数据或设置，请先导出备份");
      if (flushOwner === owner) desktop.saveFlushReply({ id, ok: true });
    } catch (error) {
      if (flushOwner === owner) {
        showClassroomSaveWarning("退出前保存未完成：" + error.message);
        desktop.saveFlushReply({ id, ok: false, error: error.message });
        restoreFlush(owner);
      }
    }
  });
  desktop.onSaveFlushCancel?.((message) => {
    const owner = flushOwner;
    if (owner?.id === message.id) {
      restoreFlush(owner);
      showClassroomSaveWarning(
        "退出已取消：" + (message.error || "保存尚未确认"),
      );
    }
  });
  const completed = new Map();
  let last = "",
    lastPollFingerprint = "",
    timer,
    soundedReveal = null;

  /* Authoritative hand port: the main renderer owns the classroom transaction,
     the floating window only sends a gesture with its selection token. */
  const hand = globalThis.ClassroomHandSession;

  const pollFingerprint = () => {
    const groups = state?.groups || [];
    let groupSig = String(groups.length);
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const main = g.inventory?.[0];
      groupSig += `|${g.id}:${g.groupNo || i + 1}:${g.name}:${g.color}:${g.members?.length || 0}:${g.score}:${g.inventory?.length || 0}:${main?.key || ""}:${main?.charges || 0}:${g.itemUsedThisRound ? 1 : 0}:${g.itemEffect?.type || ""}:${g.itemEffect?.iceLock ? 1 : 0}:${g.competitionEffects?.freeze ? 1 : 0}`;
    }
    const picker = state?.picker || {};
    const pre = picker.preselectedGroupIds;
    const preSig = pre?.length ? pre.join(",") : "";
    const hist = state?.itemGlobal?.pickerHistory;
    const histLen = hist?.length || 0;
    const histLast = histLen ? hist[histLen - 1] : null;
    const saveCtx = globalThis.SaveManager?.context?.();
    const saveStatus = globalThis.SaveManager?.status?.();
    const chosen =
      typeof slotEngine !== "undefined" ? slotEngine.chosenResult : null;
    const chosenSig = chosen
      ? `${chosen.id ?? chosen.group?.id ?? ""}:${chosen.memberName ?? ""}:${chosen.memberIndex ?? ""}`
      : "";
    const spinning =
      typeof slotEngine !== "undefined" ? (slotEngine.isSpinning ? 1 : 0) : 0;
    const settling = window.GodpowerPicker?.isSettling?.() ? 1 : 0;
    const handSnap = hand?.getSnapshot?.() || null;
    let avatarSig = "";
    if (handSnap?.groupId != null) {
      const hg = groups.find((g) => g.id === handSnap.groupId);
      if (hg && globalThis.ClassroomAvatarDisplay) {
        avatarSig += `h:${globalThis.ClassroomAvatarDisplay.ownGroupDataUrlCached(hg).length}:${globalThis.ClassroomAvatarDisplay.groupDataUrlCached(hg).length}`;
      }
    }
    if (chosen && globalThis.ClassroomAvatarDisplay) {
      const cg = picker.mode === "group" ? chosen : chosen.group;
      if (cg) {
        const avLen =
          picker.mode === "group"
            ? globalThis.ClassroomAvatarDisplay.groupDataUrlCached(cg).length
            : globalThis.ClassroomAvatarDisplay.studentDataUrl(
                cg,
                chosen.memberName,
                chosen.memberIndex,
              ).length;
        avatarSig += `|p:${avLen}:${globalThis.ClassroomAvatarDisplay.ownGroupDataUrlCached(cg).length}`;
      }
    }
    const handSig = handSnap
      ? `${handSnap.phase}:${handSnap.selectionId || ""}:${handSnap.groupId ?? ""}:${handSnap.busy ? 1 : 0}:${handSnap.correct}:${handSnap.rewardComplete ? 1 : 0}:${handSnap.itemRewarded ? 1 : 0}:${handSnap.inventoryCount}:${handSnap.canScore ? 1 : 0}:${handSnap.canDraw ? 1 : 0}:${handSnap.canUse ? 1 : 0}:${handSnap.mainItemName || ""}:${handSnap.itemName || ""}`
      : "";
    const fb =
      typeof ClassroomFeedback !== "undefined"
        ? ClassroomFeedback.getOptions?.()
        : null;
    const prefs =
      typeof DesktopUI !== "undefined" ? DesktopUI.getPreferences?.() : null;
    const theme = window.GodpowerTheme?.get?.() || "classic";
    const extFx = window.GodpowerPicker?.effectsAllowed?.() ? 1 : 0;
    const itemsEnabled =
      typeof isCommunismMode === "function" ? (isCommunismMode() ? 1 : 0) : 1;
    const drawBusy =
      (typeof itemDrawBusy !== "undefined" && itemDrawBusy) ||
      (typeof handItemDrawTimer !== "undefined" && handItemDrawTimer)
        ? 1
        : 0;
    const lessonActive =
      globalThis.LessonSession?.isActive?.(state) &&
      !globalThis.ClassroomSandbox?.isActive?.()
        ? 1
        : 0;
    const tooltipsEnabled =
      window.GodpowerTooltips?.isEnabled?.() !== false ? 1 : 0;
    return (
      `${theme}#${state?.isLocked ? 1 : 0}#${window.classroomUnsavedChanges ? 1 : 0}#${itemsEnabled}:${drawBusy}:${lessonActive}:${tooltipsEnabled}` +
      `#${saveCtx?.saveId || ""}:${saveCtx?.generation || ""}:${saveStatus?.revision || ""}` +
      `#${picker.mode || ""}:${picker.antiRepeat ? 1 : 0}:${preSig}` +
      `#${spinning}:${settling}:${chosenSig}` +
      `#${histLen}:${histLast?.time || ""}:${histLast?.text || ""}` +
      `#${fb?.pickEffects ? 1 : 0}:${fb?.duration || ""}:${fb?.slots?.join?.(",") || ""}:${extFx}` +
      `#${prefs?.motion || ""}:${prefs?.systemMotion ? 1 : 0}` +
      `#${avatarSig}#${handSig}#${groupSig}`
    );
  };

  const publish = () => {
    lastPollFingerprint = pollFingerprint();
    const snapshot = GodpowerPicker.getSnapshot(),
      handSnapshot = hand?.getSnapshot() || null;
    const drawnItemKey = handSnapshot?.itemName
      ? ITEM_KEYS.find((key) => ITEM_DEFS[key].name === handSnapshot.itemName)
      : null;
    const payload = {
      ...snapshot,
      lessonActive: Boolean(
        globalThis.LessonSession?.isActive?.(state) &&
          !globalThis.ClassroomSandbox?.isActive?.(),
      ),
      tooltipsEnabled: window.GodpowerTooltips?.isEnabled?.() !== false,
      saveContext: globalThis.SaveManager?.context?.() || null,
      hand: handSnapshot
        ? {
            avatarDataUrl:
              globalThis.ClassroomAvatarDisplay?.ownGroupDataUrlCached(
                state.groups.find((g) => g.id === handSnapshot.groupId),
              ) ||
              globalThis.ClassroomAvatarDisplay?.groupDataUrlCached(
                state.groups.find((g) => g.id === handSnapshot.groupId),
              ) ||
              "",
            phase: handSnapshot.phase,
            motionEnabled:
              DesktopUI.getPreferences().motion !== "off" &&
              !(
                DesktopUI.getPreferences().systemMotion &&
                matchMedia("(prefers-reduced-motion: reduce)").matches
              ),
            rewardComplete: handSnapshot.rewardComplete,
            canScore: handSnapshot.canScore,
            selectionId: handSnapshot.selectionId,
            groupId: handSnapshot.groupId,
            correct: handSnapshot.correct,
            itemRewarded: handSnapshot.itemRewarded,
            busy: handSnapshot.busy,
            inventoryCount: handSnapshot.inventoryCount,
            canDraw: handSnapshot.canDraw,
            canUse: handSnapshot.canUse,
            mainItemName: handSnapshot.mainItemName,
            itemName: handSnapshot.itemName,
            itemIcon: drawnItemKey ? itemIconDataUrl(drawnItemKey) : "",
          }
        : null,
    };
    const json = JSON.stringify(payload);
    if (
      snapshot.phase === "revealed" &&
      snapshot.result?.id !== soundedReveal
    ) {
      soundedReveal = snapshot.result?.id;
      if (snapshot.effects.enabled) void playSound("fullscreen_pick");
    }
    if (json !== last) {
      last = json;
      desktop.publish(payload);
    }
  };

  let scheduledPublish = false;
  const schedulePublish = () => {
    if (scheduledPublish) return;
    scheduledPublish = true;
    queueMicrotask(() => {
      scheduledPublish = false;
      const fp = pollFingerprint();
      if (fp !== lastPollFingerprint) publish();
    });
  };

  const handActions = new Set([
    "handSelect",
    "handJudge",
    "handScore",
    "handDraw",
    "handUse",
    "handCancel",
  ]);
  const sounds = {
    start: "pick_start",
    stop: "pick_stop",
    cancel: "cancel",
    resetPool: "danger",
    mode: "settings",
    antiRepeat: "settings",
    preselect: "settings",
    pickerDraw: "draw",
    pickerUse: "use",
    handSelect: "ui_click",
    handJudge: "ui_click",
    handScore: "settings",
    handDraw: "settings",
    handUse: "settings",
  };

  desktop.onExecute(async ({ id, action, payload, saveContext = null }) => {
    const active = globalThis.SaveManager?.context?.() || null;
    if (
      window.classroomClosing ||
      globalThis.SaveManager?.blocked?.() ||
      globalThis.SaveManager?.isStarting() ||
      globalThis.SaveManager?.isSwitching() ||
      active?.saveId !== saveContext?.saveId ||
      active?.generation !== saveContext?.generation
    ) {
      desktop.reply({ id, result: { ok: false, error: "STALE_SAVE" } });
      return;
    }
    if (!completed.has(id)) {
      // Remote controls use the same configurable sound slots as the classroom buttons.
      const buttonSound =
        action === "score"
          ? payload.delta > 0
            ? "positive"
            : "negative"
          : sounds[action];
      if (buttonSound) void playSound("ui_button_" + buttonSound);
      const promise = handActions.has(action)
        ? hand.command(action, payload).catch((error) => ({
            ok: false,
            error: error.message,
          }))
        : GodpowerPicker.command(action, payload).catch((error) => ({
            ok: false,
            error: error.message,
          }));
      completed.set(id, promise);
      if (completed.size > 256) completed.delete(completed.keys().next().value);
    }
    const result = await completed.get(id);
    publish();
    desktop.reply({ id, result });
  });
  desktop.onShellState((shell) => {
    // The shell switch gates native reveals; it is not the presentation marker
    // of the hidden in-page drawing engine.
    GodpowerPicker.setExternalEffectsEnabled(shell.effectsEnabled);
    schedulePublish();
  });
  desktop.onUnlockRequest(() => {
    if (state.isLocked) openPwdModal();
  });
  desktop.onMainVisibility?.((info) => {
    const silent = Boolean(info?.autostartSilent);
    window.__gpAutostartSilent = silent;
    if (silent) {
      if (typeof menuStop === "function") menuStop();
      if (typeof bgmStopAll === "function") bgmStopAll();
    } else if (
      typeof currentView !== "undefined" &&
      currentView !== "battle" &&
      typeof syncMenuBgm === "function"
    ) {
      syncMenuBgm();
    }
  });

  function mountAutostartSetting() {
    if (typeof desktop.getAutostart !== "function") return;
    const host =
      document.getElementById("uiSettingsRules") ||
      document.querySelector('[data-settings-section="rules"]');
    if (!host || document.getElementById("gpAutostartSettingRow")) return;
    const body = host.lastElementChild || host;
    const row = document.createElement("div");
    row.id = "gpAutostartSettingRow";
    row.className = "ui-row";
    row.innerHTML = `
      <div>
        <b>开机自动启动（静默悬浮球）</b>
        <span class="ui-muted" id="gpAutostartHint">开机后静默驻留托盘并亮出点名悬浮球，不遮挡一体机桌面且自动静音背景乐。</span>
      </div>
      <label class="ui-switch" aria-label="开机自动启动">
        <input type="checkbox" id="gpAutostartToggle" />
        <span class="ui-switch-track"></span>
      </label>
    `;
    body.append(row);
    const toggle = row.querySelector("#gpAutostartToggle");
    const hint = row.querySelector("#gpAutostartHint");
    const applyState = (info) => {
      if (!toggle || !hint) return;
      toggle.checked = Boolean(info?.enabled);
      toggle.disabled = info?.supported === false;
      if (info?.supported === false) {
        hint.textContent = "当前系统不支持自动配置开机启动。";
      } else if (info?.error) {
        hint.textContent = info.error;
      } else if (info?.enabled) {
        hint.textContent = info.portable
          ? "已开启（便携版路径自动同步）：开机后静默驻留托盘并显示悬浮点名球。"
          : "已开启：开机后静默驻留托盘并显示悬浮点名球，首次打开主窗前自动静音背景乐。";
      } else {
        hint.textContent =
          "开机后静默驻留托盘并亮出点名悬浮球，不遮挡一体机桌面且自动静音背景乐。";
      }
    };
    desktop.getAutostart().then(applyState).catch(() => {});
    desktop.onAutostartState?.(applyState);
    toggle?.addEventListener("change", async () => {
      const want = Boolean(toggle.checked);
      toggle.disabled = true;
      try {
        const res = await desktop.setAutostart(want);
        applyState(res);
        if (res?.ok) {
          showToast(
            res.enabled
              ? "已开启开机静默自启（托盘 + 悬浮球）"
              : "已关闭开机自动启动",
          );
        } else if (res?.error) {
          showToast(res.error);
        }
      } finally {
        toggle.disabled = false;
      }
    });
  }
  hand.subscribe(publish);
  window.addEventListener("godpower:active-save-changed", () => {
    hand.invalidate();
    completed.clear();
    publish();
  });
  window.addEventListener("godpower:save-status", schedulePublish);
  window.addEventListener("godpower:theme", schedulePublish);
  window.addEventListener("godpower:sandbox-changed", publish);
  window.addEventListener("godpower:lesson-changed", schedulePublish);
  window.addEventListener("godpower:tooltips-changed", schedulePublish);
  document.addEventListener("godpower:visual", schedulePublish);
  window.addEventListener(
    "DOMContentLoaded",
    () => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn-primary";
      button.textContent = "独立点名悬浮窗";
      button.addEventListener("click", () => desktop.openPicker());
      document.querySelector("#pickerModal .picker-left")?.append(button);
      setTimeout(mountAutostartSetting, 120);
      const pollPublish = () => {
        if (typeof slotEngine !== "undefined" && slotEngine.isSpinning) {
          publish();
          return;
        }
        const fp = pollFingerprint();
        if (fp === lastPollFingerprint) return;
        publish();
      };
      GodpowerPicker.subscribe(publish);
      timer = setInterval(pollPublish, 1500);
      publish();
      desktop.ready();
    },
    { once: true },
  );
  window.addEventListener("beforeunload", () => clearInterval(timer), {
    once: true,
  });
})();
