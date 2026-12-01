/* Isolated in-memory Sandbox Mode: clones current save + settings for risk-free play,
   intercepts all persistence so the main save is never polluted, and destroys sandbox on exit. */
(function installClassroomSandbox(root) {
  "use strict";

  const STORAGE_PREFIXES = ["godpower_", "politics_"];
  let active = false;
  let entering = false;
  let mainBackup = null;
  let initialSandbox = null;
  let sandboxArchives = null;
  let sandboxVersion = 0;

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function snapshotStorage() {
    const map = new Map();
    try {
      const storage = root.localStorage;
      if (!storage) return map;
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && STORAGE_PREFIXES.some((p) => key.startsWith(p))) {
          map.set(key, storage.getItem(key));
        }
      }
    } catch (_) {}
    return map;
  }

  function restoreStorage(snapshot) {
    if (!(snapshot instanceof Map)) return;
    try {
      const storage = root.localStorage;
      if (!storage) return;
      const toRemove = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (
          key &&
          STORAGE_PREFIXES.some((p) => key.startsWith(p)) &&
          !snapshot.has(key)
        ) {
          toRemove.push(key);
        }
      }
      for (const key of toRemove) storage.removeItem(key);
      for (const [key, val] of snapshot.entries()) {
        if (storage.getItem(key) !== val) storage.setItem(key, val);
      }
    } catch (_) {}
  }

  function replaceStateInPlace(source) {
    if (typeof state === "undefined" || !state || !source) return;
    for (const key of Object.keys(state)) {
      if (!Object.hasOwn(source, key)) delete state[key];
    }
    for (const [key, val] of Object.entries(source)) {
      state[key] = deepClone(val);
    }
  }

  function readCurrentArchives() {
    try {
      if (typeof getSettlementHistory === "function")
        return deepClone(getSettlementHistory());
    } catch (_) {}
    return [];
  }

  function cancelTransientUI() {
    try {
      root.Reliability?.invalidateDefenseDecisions?.();
    } catch (_) {}
    try {
      root.GodpowerPicker?.invalidate?.();
    } catch (_) {}
    try {
      root.ClassroomHandSync?.notify?.(null);
    } catch (_) {}
    try {
      if (typeof cancelScoreAnimationAndSync === "function")
        cancelScoreAnimationAndSync();
    } catch (_) {}
    try {
      root.ClassroomFeedback?.cancel?.();
    } catch (_) {}
    try {
      root.HandItemCinematic?.dismiss?.();
    } catch (_) {}
    try {
      root.ItemScoreCinematics?.cancel?.();
    } catch (_) {}
    try {
      if (typeof closeItemWindow === "function") closeItemWindow();
    } catch (_) {}
    try {
      if (typeof closeHandRaise === "function") closeHandRaise();
    } catch (_) {}
    try {
      if (typeof closePickerModal === "function") closePickerModal();
    } catch (_) {}
  }

  function applyAudioAndVisualSettings() {
    try {
      if (typeof document !== "undefined" && document.body && state) {
        const z = Number(state.zoomLevel);
        if (Number.isFinite(z) && z >= 0.4 && z <= 2) {
          document.body.style.zoom = z === 1 ? "" : String(z);
        }
      }
      root.DesktopUI?.syncViewport?.();
      if (
        typeof masterGainNode !== "undefined" &&
        masterGainNode &&
        typeof audioCtx !== "undefined" &&
        audioCtx
      ) {
        masterGainNode.gain.setValueAtTime(
          Number(state?.masterVolume ?? 0.85),
          audioCtx.currentTime,
        );
      }
      if (typeof syncSfxGain === "function") syncSfxGain();
      if (typeof syncSettingsControls === "function") syncSettingsControls();
    } catch (_) {}
  }

  function refreshAllSurfaces() {
    try {
      if (typeof ensureClassroomExtendedState === "function")
        ensureClassroomExtendedState();
      if (typeof ensureRandomEventState === "function")
        ensureRandomEventState();
      if (typeof renderAll === "function") renderAll();
      if (typeof updatePickerPoolUI === "function") updatePickerPoolUI();
      root.RandomEventUI?.renderBattleStrip?.();
      root.RandomEventUI?.syncSettingsControls?.();
      root.SaveWorkspace?.render?.();
      root.AchievementArchiveUI?.render?.();
      root.DesktopUI?.renderWelcome?.();
    } catch (error) {
      console.error("Sandbox surface refresh failed:", error);
    }
  }

  function emitChange(reason) {
    sandboxVersion++;
    try {
      if (typeof document !== "undefined" && document.body) {
        if (active) document.body.dataset.sandboxMode = "true";
        else delete document.body.dataset.sandboxMode;
      }
    } catch (_) {}
    try {
      root.dispatchEvent(
        new CustomEvent("godpower:sandbox-changed", {
          detail: {
            active,
            reason,
            version: sandboxVersion,
            sourceSaveName: mainBackup?.sourceSaveName || "",
          },
        }),
      );
    } catch (_) {}
  }

  async function enter({ switchToBattle = false } = {}) {
    if (active) {
      if (switchToBattle && typeof switchView === "function")
        switchView("battle");
      return { ok: true, alreadyActive: true };
    }
    if (entering) return { ok: false, error: "正在进入沙盒模式，请稍候" };
    if (root.classroomClosing)
      return { ok: false, error: "正在保存并退出，请稍候" };
    if (root.SaveTransferProgress?.isActive?.())
      return { ok: false, error: "数据导入/导出进行中，请稍后再试" };
    if (root.SaveManager?.isStarting?.() || root.SaveManager?.isSwitching?.())
      return { ok: false, error: "存档正在初始化或切换，请稍后再试" };
    if (typeof settlementSaving !== "undefined" && settlementSaving)
      return { ok: false, error: "正在归档课堂，请稍后再试" };

    entering = true;
    try {
      if (typeof classroomCommands !== "undefined") {
        await classroomCommands.whenIdle();
      }
      if (root.SaveManager?.whenIdle) {
        await root.SaveManager.whenIdle();
      }

      const sourceSaveName =
        root.SaveManager?.snapshot?.()?.name ||
        root.SaveManager?.rosterView?.()?.name ||
        "当前课堂";

      const capturedState = deepClone(state);
      const capturedHistory =
        typeof historyStack !== "undefined" && Array.isArray(historyStack)
          ? deepClone(historyStack)
          : [];
      const capturedFirstHand =
        typeof firstHandDrawPendingFlag !== "undefined"
          ? !!firstHandDrawPendingFlag
          : false;
      const capturedArchives = readCurrentArchives();

      mainBackup = {
        sourceSaveName,
        state: capturedState,
        history: capturedHistory,
        firstHandDrawPending: capturedFirstHand,
        unsaved: !!root.classroomUnsavedChanges,
        bgmVolume: typeof bgmVolume !== "undefined" ? Number(bgmVolume) : 1,
        storage: snapshotStorage(),
        uiPrefs:
          typeof root.DesktopUI?.getPreferences === "function"
            ? deepClone(root.DesktopUI.getPreferences())
            : null,
        feedbackOpts:
          typeof root.ClassroomFeedback?.getOptions === "function"
            ? deepClone(root.ClassroomFeedback.getOptions())
            : null,
      };

      const sandboxState = deepClone(capturedState);
      sandboxState.isLocked = false;
      initialSandbox = {
        state: deepClone(sandboxState),
        history: deepClone(capturedHistory),
        firstHandDrawPending: capturedFirstHand,
        archives: deepClone(capturedArchives),
      };
      sandboxArchives = deepClone(capturedArchives);

      cancelTransientUI();
      active = true;
      replaceStateInPlace(sandboxState);
      if (typeof historyStack !== "undefined")
        historyStack = deepClone(capturedHistory);
      if (typeof firstHandDrawPendingFlag !== "undefined")
        firstHandDrawPendingFlag = capturedFirstHand;
      root.classroomUnsavedChanges = false;

      emitChange("enter");
      applyAudioAndVisualSettings();
      refreshAllSurfaces();
      if (switchToBattle && typeof switchView === "function") {
        switchView("battle");
      }
      if (typeof showToast === "function") {
        showToast(
          `已进入沙盒模式（基于「${sourceSaveName}」）· 随意游玩，绝不写入主存档`,
        );
      }
      return { ok: true, sourceSaveName };
    } catch (error) {
      active = false;
      mainBackup = null;
      initialSandbox = null;
      sandboxArchives = null;
      return { ok: false, error: error?.message || "进入沙盒模式失败" };
    } finally {
      entering = false;
    }
  }

  async function reset() {
    if (!active || !initialSandbox)
      return { ok: false, error: "当前未处于沙盒模式" };
    if (typeof classroomCommands !== "undefined") {
      await classroomCommands.whenIdle();
    }
    cancelTransientUI();
    restoreStorage(mainBackup?.storage);
    replaceStateInPlace(initialSandbox.state);
    if (typeof historyStack !== "undefined")
      historyStack = deepClone(initialSandbox.history);
    if (typeof firstHandDrawPendingFlag !== "undefined")
      firstHandDrawPendingFlag = initialSandbox.firstHandDrawPending;
    sandboxArchives = deepClone(initialSandbox.archives);
    root.classroomUnsavedChanges = false;
    if (mainBackup?.feedbackOpts && root.ClassroomFeedback?.setOptions) {
      root.ClassroomFeedback.setOptions(deepClone(mainBackup.feedbackOpts));
    }
    emitChange("reset");
    applyAudioAndVisualSettings();
    refreshAllSurfaces();
    if (typeof showToast === "function") {
      showToast("沙盒已重置为当前存档初始状态");
    }
    return { ok: true };
  }

  async function exit({ silent = false } = {}) {
    if (!active || !mainBackup) return { ok: true, alreadyExited: true };
    try {
      if (typeof classroomCommands !== "undefined") {
        await classroomCommands.whenIdle();
      }
    } catch (_) {}

    const backup = mainBackup;
    cancelTransientUI();

    active = false;
    mainBackup = null;
    initialSandbox = null;
    sandboxArchives = null;

    restoreStorage(backup.storage);
    replaceStateInPlace(backup.state);
    if (typeof historyStack !== "undefined")
      historyStack = deepClone(backup.history);
    if (typeof firstHandDrawPendingFlag !== "undefined")
      firstHandDrawPendingFlag = backup.firstHandDrawPending;
    if (typeof bgmVolume !== "undefined" && Number.isFinite(backup.bgmVolume))
      bgmVolume = backup.bgmVolume;
    root.classroomUnsavedChanges = backup.unsaved;

    try {
      if (backup.feedbackOpts && root.ClassroomFeedback?.setOptions) {
        root.ClassroomFeedback.setOptions(deepClone(backup.feedbackOpts));
      }
      if (root.ItemModules?.reload) root.ItemModules.reload();
      if (root.GodpowerTheme?.reload) root.GodpowerTheme.reload();
    } catch (_) {}

    emitChange("exit");
    applyAudioAndVisualSettings();
    refreshAllSurfaces();
    try {
      root.dispatchEvent(
        new CustomEvent("godpower:active-save-changed", {
          detail: {
            saveId: root.SaveManager?.context?.()?.saveId || "",
            fromSandboxExit: true,
          },
        }),
      );
    } catch (_) {}
    if (!silent && typeof showToast === "function") {
      showToast("已退出沙盒模式，沙盒数据已销毁，主存档完好无损");
    }
    return { ok: true };
  }

  function appendArchive(record) {
    if (!active) return { ok: false, error: "NOT_IN_SANDBOX" };
    if (!Array.isArray(sandboxArchives)) sandboxArchives = [];
    sandboxArchives.unshift(deepClone(record));
    return { ok: true, records: deepClone(sandboxArchives), sandbox: true };
  }

  function deleteArchive(index) {
    if (!active || !Array.isArray(sandboxArchives))
      return { ok: false, error: "NOT_IN_SANDBOX" };
    if (index >= 0 && index < sandboxArchives.length) {
      sandboxArchives.splice(index, 1);
    }
    return { ok: true, records: deepClone(sandboxArchives), sandbox: true };
  }

  function archivesView() {
    return Array.isArray(sandboxArchives) ? deepClone(sandboxArchives) : [];
  }

  function archivesSummary() {
    const list = Array.isArray(sandboxArchives) ? sandboxArchives : [];
    const first = list[0] || null;
    return {
      saveId: "sandbox",
      revision: sandboxVersion,
      count: list.length,
      latestId: first ? (first.id ?? null) : null,
      latestTitle: first?.title || "",
      latestChampion: first?.champion || "",
      latestTime: first?.time || "",
      ids: list.map((a) => a.id),
    };
  }

  // Emergency cleanup on page unload so localStorage keys from sandbox never leak.
  if (typeof root.addEventListener === "function") {
    root.addEventListener("pagehide", () => {
      if (active && mainBackup?.storage) {
        restoreStorage(mainBackup.storage);
      }
    });
  }

  root.ClassroomSandbox = Object.freeze({
    isActive: () => active,
    sourceSaveName: () => mainBackup?.sourceSaveName || "",
    enter,
    reset,
    exit,
    appendArchive,
    deleteArchive,
    archivesView,
    archivesSummary,
  });
})(globalThis);
