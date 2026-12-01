/* Runtime owner for the save library. Competition rules remain in their existing commands. */
(function installSaveManager(root) {
  "use strict";
  let legacyRosterMessage = "",
    libraryBlocked = false,
    deferredLegacySave = null,
    preferenceQueue = Promise.resolve({ ok: true });
  let repo = null,
    session = null,
    starting = true,
    readyPromise = null;
  let currentStatus = { phase: "starting" },
    preferences = { schemaVersion: 1, revision: 0, values: {} };
  const pendingAssets = new Map();
  const prefs = () =>
    Object.fromEntries(SaveSchema.appPreferenceKeys.map((k) => [k, state[k]]));
  function notify(detail) {
    currentStatus = detail;
    if (typeof refreshClassroomSaveWarning === "function")
      refreshClassroomSaveWarning();
    root.dispatchEvent(new CustomEvent("godpower:save-status", { detail }));
  }
  function applyVisualAndAudioPreferences() {
    try {
      const z = Number(state.zoomLevel);
      if (Number.isFinite(z) && z >= 0.4 && z <= 2 && document.body) {
        document.body.style.zoom = z === 1 ? "" : String(z);
      }
      root.DesktopUI?.syncViewport?.();
      if (
        typeof masterGainNode !== "undefined" &&
        masterGainNode &&
        typeof audioCtx !== "undefined" &&
        audioCtx
      ) {
        masterGainNode.gain.setValueAtTime(
          Number(state.masterVolume ?? 0.85),
          audioCtx.currentTime,
        );
      }
      if (typeof syncSfxGain === "function") syncSfxGain();
      if (typeof syncSettingsControls === "function") syncSettingsControls();
    } catch (_) {}
  }
  function applyDocument(doc) {
    Reliability.invalidateDefenseDecisions();
    root.GodpowerPicker?.invalidate();
    root.ClassroomHandSync?.notify(null);
    cancelScoreAnimationAndSync();
    root.ClassroomFeedback?.cancel();
    root.ItemScoreCinematics?.cancel?.();
    applyClassroomBackup(SaveProjection.toRuntime(doc, { values: prefs() }));
    applyVisualAndAudioPreferences();
    root.classroomRecoveryRequired = false;
    renderAll();
    updatePickerPoolUI();
    root.RandomEventUI?.renderBattleStrip?.();
    root.RandomEventUI?.syncSettingsControls?.();
    root.dispatchEvent(
      new CustomEvent("godpower:active-save-changed", {
        detail: { saveId: doc.saveId, rosterRevision: doc.roster.revision },
      }),
    );
  }
  async function start() {
    const wasInert = document.body.inert;
    document.body.inert = true;
    try {
      await root.classroomHydrationPromise;
      repo = await SaveRepository.open();
      const listed = await repo.list();
      if (!listed?.ok)
        throw Error(listed?.message || listed?.code || "无法读取存档库");
      if (root.classroomStartupError && !listed.index.entries.length)
        throw Error(root.classroomStartupError);
      if (listed.index.entries.length) {
        root.classroomCanonicalAtStartup = true;
        root.classroomStartupError = null;
      }
      if (
        !listed.index.entries.length &&
        root.classroomStorageUnavailable &&
        ClassroomSaveFile?.sourceText?.() == null
      )
        throw Error("旧版存储暂不可读取，已停止自动迁移并保留原数据");
      if (
        !listed.index.entries.length &&
        ClassroomSaveFile?.available?.() &&
        ["error", "invalid", "restore-failed"].includes(
          root.classroomSaveFileStatus,
        )
      )
        throw Error("原始桌面存档读取失败，已停止自动迁移并保留原文件");
      if (root.classroomCanonicalAtStartup && !listed.index.entries.length)
        throw Error("新版存档索引在启动期间变化，已停止自动初始化，请重试");
      const savedPrefs = await repo.loadPreferences();
      if (!savedPrefs?.ok)
        throw Error(
          savedPrefs?.message || savedPrefs?.code || "无法读取全局设置",
        );
      preferences = savedPrefs.preferences;
      if (preferences.revision > 0) {
        for (const key of SaveSchema.appPreferenceKeys)
          if (Object.hasOwn(preferences.values, key))
            state[key] = preferences.values[key];
      } else {
        const written = await repo.savePreferences(prefs(), {
          expectedRevision: 0,
        });
        if (!written.ok) throw Error(written.message || written.code);
        preferences = written.preferences;
      }
      if (!listed.index.activeSaveId) {
        if (listed.index.entries.length) {
          const chosen = await repo.switchActive(
            listed.index.entries[0].saveId,
            { expectedGeneration: listed.index.generation },
          );
          if (!chosen.ok) throw Error(chosen.message || chosen.code);
        } else {
          if (root.classroomRecoveryRequired)
            throw Error("旧存档需要恢复，原始数据已保留；请先使用恢复工具");
          const rawText =
            ClassroomSaveFile?.sourceText?.() ??
            CLASSROOM_STORAGE.getItem(Reliability.stateKey) ??
            JSON.stringify(buildClassroomBackup());
          const preview = await SaveMigration.preview({
            rawText,
            name: "当前课堂",
          });
          preview.documents[0].archives = getSettlementHistory();
          for (const doc of preview.documents)
            Reliability.validateBackup(
              SaveProjection.toRuntime(doc, { values: prefs() }),
            );
          const imported = await repo.importPreview(preview, {
            activate: true,
          });
          if (!imported.ok) throw Error(imported.message || imported.code);
        }
      }
      if (!root.classroomCanonicalAtStartup) await discoverLegacyRoster();
      session = await SaveSession.create({
        repository: repo,
        apply: applyDocument,
        onStatus: notify,
        commandBusy: () =>
          classroomCommands.isPending() && !classroomCommands.isCommitting(),
        beforeSwitch: async () => {
          await classroomCommands.whenIdle();
          Reliability.invalidateDefenseDecisions();
          root.GodpowerPicker?.invalidate();
          root.ClassroomFeedback?.cancel();
          if (typeof closePickerModal === "function") closePickerModal();
        },
      });
      libraryBlocked = false;
      return { ok: true };
    } catch (error) {
      libraryBlocked = true;
      notify({ phase: "error", error: error.message });
      showClassroomSaveWarning(
        "新版存档未启用，旧数据仍保留：" + error.message,
      );
      return { ok: false, error: error.message };
    } finally {
      starting = false;
      document.body.inert = wasInert;
    }
  }
  const ready = () => (readyPromise ||= start());
  function persistPreferences(values) {
    const snapshot = SaveSchema.clone(values);
    const run = async () => {
      if (JSON.stringify(snapshot) === JSON.stringify(preferences.values))
        return { ok: true };
      const changed = await repo.savePreferences(snapshot, {
        expectedRevision: preferences.revision,
      });
      if (changed.ok) preferences = changed.preferences;
      return changed;
    };
    preferenceQueue = preferenceQueue
      .then(run, run)
      .catch((error) => ({ ok: false, error: error.message }));
    return preferenceQueue;
  }
  function scheduleLegacySave() {
    if (!session || deferredLegacySave) return deferredLegacySave;
    const token = session.token();
    deferredLegacySave = classroomCommands
      .whenIdle()
      .then(async () => {
        const current = session?.token();
        if (
          !current ||
          current.saveId !== token.saveId ||
          current.generation !== token.generation ||
          session.isSwitching()
        )
          return persistPreferences({ ...preferences.values, ...prefs() });
        const result = saveState();
        return result.completion || result;
      })
      .catch((error) => {
        showClassroomSaveWarning(error.message);
        return { ok: false, error: error.message };
      })
      .finally(() => {
        deferredLegacySave = null;
      });
    return deferredLegacySave;
  }
  let prefDebounceTimer = null;
  function savePreferences(partial = null, { debounceMs = 0 } = {}) {
    if (root.ClassroomSandbox?.isActive?.())
      return Promise.resolve({ ok: true, sandbox: true });
    if (!repo || !session) return Promise.resolve({ ok: true, deferred: true });
    const commitNow = () => {
      const next = { ...preferences.values, ...prefs(), ...(partial || {}) };
      return persistPreferences(next);
    };
    if (debounceMs > 0) {
      clearTimeout(prefDebounceTimer);
      prefDebounceTimer = setTimeout(() => {
        prefDebounceTimer = null;
        void commitNow();
      }, debounceMs);
      return Promise.resolve({ ok: true, debounced: true });
    }
    if (prefDebounceTimer) {
      clearTimeout(prefDebounceTimer);
      prefDebounceTimer = null;
    }
    return commitNow();
  }
  async function persist(payload, { owned = false } = {}) {
    if (root.ClassroomSandbox?.isActive?.()) return { ok: true, sandbox: true };
    const token = session.token(),
      snapshot = owned ? payload : SaveSchema.clone(payload);
    const assets = pendingAssets.size
      ? [...pendingAssets.values()]
          .filter(
            (a) =>
              a.saveId === token.saveId && a.generation === token.generation,
          )
          .map((a) => a.asset)
      : [];
    let previousRosterRevision = null;
    const result = await session.update(
      async (doc) => {
        previousRosterRevision = doc.roster.revision;
        const projected = await SaveProjection.fromOwnedRuntime(doc, snapshot, {
          trustedCurrent: true,
        });
        if (
          doc.match.pendingSettlement &&
          doc.match.season.seasonId === projected.document.match.season.seasonId
        ) {
          const before = SaveSchema.clone(doc.match),
            after = SaveSchema.clone(projected.document.match);
          delete before.pendingSettlement;
          delete after.pendingSettlement;
          if (JSON.stringify(before) !== JSON.stringify(after))
            throw Error("本届已归档，请先完成新一届初始化");
        }
        return {
          ...projected,
          validated: true,
          assets:
            projected.assets.length || assets.length
              ? [
                  ...new Map(
                    [...projected.assets, ...assets].map((a) => [
                      a.resourceId,
                      a,
                    ]),
                  ).values(),
                ]
              : [],
        };
      },
      { token, cloneCurrent: false },
    );
    if (!result.ok) {
      showClassroomSaveWarning(result.error || result.message || result.code);
      return result;
    }
    if (
      session.token().saveId === token.saveId &&
      session.token().generation === token.generation &&
      (result.document.roster.revision !== previousRosterRevision ||
        !state.rosterSnapshot ||
        state.rosterSnapshot.revision !== result.document.roster.revision)
    )
      if (
        JSON.stringify(state.rosterSnapshot) ===
        JSON.stringify(snapshot.rosterSnapshot)
      )
        state.rosterSnapshot = SaveSchema.clone(result.document.roster);
    for (const asset of assets)
      pendingAssets.delete(token.saveId + ":" + asset.resourceId);
    const values = { ...preferences.values };
    for (const k of SaveSchema.appPreferenceKeys) values[k] = snapshot[k];
    const prefResult = await persistPreferences(values);
    // The versioned vault ACK is authoritative. Do not re-serialize and
    // synchronously mirror the entire history into a superseded save format.
    root.classroomUnsavedChanges = false;
    const warning = document.getElementById("classroomSaveWarning");
    if (warning) warning.hidden = true;
    if (!prefResult.ok)
      showClassroomSaveWarning(
        "课堂已保存，全局设置保存失败：" +
          (prefResult.message || prefResult.error || prefResult.code),
      );
    return result;
  }
  async function edit(description, operation, { assets = [] } = {}) {
    if (root.ClassroomSandbox?.isActive?.())
      return {
        ok: false,
        error: "沙盒模式中已暂停修改正式存档库，请先退出沙盒模式。",
      };
    await ready();
    if (!session) return { ok: false, error: "存档库尚未就绪" };
    if (!ClassroomWriteBarrier.allow())
      return { ok: false, error: "课堂正在保存或切换" };
    if (state.isLocked) {
      openPwdModal();
      return { ok: false, error: "请先解锁" };
    }
    const token = session.token();
    const accepted = runClassroomCommand(
      description,
      () => {
        const doc = operation(session.snapshot());
        for (const asset of assets)
          pendingAssets.set(token.saveId + ":" + asset.resourceId, {
            ...token,
            asset,
          });
        state.rosterSnapshot = SaveSchema.clone(doc.roster);
        state.groups = normalizeAllGroups(
          SaveProjection.toRuntime(doc, { values: prefs() }).groups,
        );
        return true;
      },
      { source: "manual", retainOnPersistenceFailure: false },
    );
    if (!accepted) return { ok: false, error: "操作未提交" };
    return classroomCommands.whenIdle();
  }
  async function discoverLegacyRoster() {
    try {
      const rawText = root.localStorage.getItem("godpower_classroom_roster_v1");
      if (!rawText) return;
      const digest = await SaveMigration.textDigest(rawText),
        previous = await repo.getSource(digest);
      if (previous?.raw) {
        legacyRosterMessage =
          "旧教师／课堂名单已保留为独立存档，原始名单与头像库未删除。";
        return;
      }
      const preview = await previewSource(rawText, "旧课堂名单");
      const result = await repo.importPreview(preview, { activate: false });
      if (!result.ok) throw Error(result.message || result.code);
      legacyRosterMessage = `已从旧名单建立 ${preview.documents.length} 个独立课堂存档；仅迁移真实分组，不推测比赛成绩。`;
      if (preview.warnings.some((w) => w.code === "LEGACY_AVATAR_UNAVAILABLE"))
        legacyRosterMessage += " 部分旧头像暂不可读，原资源和来源信息仍保留。";
    } catch (error) {
      legacyRosterMessage = "旧名单暂未转换，原文保持不变：" + error.message;
      console.warn(legacyRosterMessage);
    }
  }
  async function previewSource(rawText, name, { onProgress } = {}) {
    let resources = null,
      preview;
    try {
      onProgress?.({ percent: 30, stage: "正在解析并校验存档结构…" });
      preview = await SaveMigration.preview({
        rawText,
        name,
        readAsset: async (id) => {
          resources ||= await root.TeachingResourceRepository.open();
          return resources.get(id);
        },
        onProgress: ({ done, total }) => {
          const pct = total ? 34 + Math.round((done / total) * 18) : 45;
          onProgress?.({
            percent: pct,
            stage: `正在校验头像资源 (${done}/${total})…`,
          });
        },
      });
    } finally {
      resources?.close();
    }
    onProgress?.({ percent: 54, stage: "正在验证课堂数据结构…" });
    for (const doc of preview.documents)
      Reliability.validateBackup(
        SaveProjection.toRuntime(doc, { values: prefs() }),
      );
    onProgress?.({ percent: 58, stage: "校验完成" });
    return preview;
  }
  async function importSource(
    preview,
    { onProgress, allowActiveTransfer = false } = {},
  ) {
    if (root.ClassroomSandbox?.isActive?.())
      return {
        ok: false,
        error: "沙盒模式中无法导入存档，请先退出沙盒模式。",
      };
    await ready();
    if (!repo) return { ok: false, error: "存档库尚未就绪，请重试读取" };
    if (state.isLocked) {
      openPwdModal();
      return { ok: false, error: "请先解锁" };
    }
    if (session && !ClassroomWriteBarrier.allow({ allowActiveTransfer }))
      return { ok: false, error: "课堂正在保存或切换" };
    onProgress?.({ percent: 64, stage: "正在检查存档索引…" });
    const listed = await repo.list();
    if (!listed.ok) return listed;
    onProgress?.({ percent: 72, stage: "正在写入存档数据与头像资源…" });
    const cloneAsRecoveryCopy = (suffix) => {
      const copy = SaveSchema.clone(preview);
      for (const doc of copy.documents) {
        const originalSaveId = doc.saveId;
        doc.saveId = "save-" + crypto.randomUUID();
        doc.revision = 1;
        if (!doc.name.endsWith(suffix)) doc.name += suffix;
        doc.migration = {
          ...(doc.migration || {}),
          copiedFromSaveId: originalSaveId,
        };
      }
      return copy;
    };
    let imported = await repo.importPreview(preview, { activate: false });
    if (imported.code === "SAVE_ALREADY_EXISTS") {
      // A newer snapshot of the same save must never overwrite the classroom
      // being used. Store a separate recovery copy; the original source bytes
      // and its receipt still determine idempotency on retry.
      imported = await repo.importPreview(cloneAsRecoveryCopy("（导入副本）"), {
        activate: false,
      });
    }
    if (!imported.ok) return imported;
    onProgress?.({ percent: 86, stage: "正在切换到新导入的课堂存档…" });
    let currentIndex = await repo.list();
    if (!currentIndex.ok) return currentIndex;
    let targetSaveId = imported.saveIds[0];
    const existingEntry = currentIndex.index.entries.find(
      (e) => e.saveId === targetSaveId,
    );
    const expectedRev = preview.documents?.[0]?.revision || 1;
    const needsFreshCopy =
      imported.idempotent === true &&
      (!existingEntry ||
        existingEntry.revision !== expectedRev ||
        existingEntry.saveId === session?.token()?.saveId);
    if (needsFreshCopy) {
      // Re-importing a backup whose previous copy was trashed or modified must
      // restore the backup snapshot as a fresh recovery copy rather than
      // silently keeping modified/trashed state.
      const fresh = await repo.importPreview(
        cloneAsRecoveryCopy("（恢复副本）"),
        { activate: false, forceCopy: true },
      );
      if (!fresh.ok) return fresh;
      imported = fresh;
      targetSaveId = fresh.saveIds[0];
      currentIndex = await repo.list();
      if (!currentIndex.ok) return currentIndex;
    }
    if (!currentIndex.index.entries.some((e) => e.saveId === targetSaveId))
      return {
        ok: false,
        code: "SAVE_IN_TRASH",
        error: "此来源已导入并移到回收站，请先从回收站恢复。",
      };
    if (session) return session.switchTo(targetSaveId);
    const active = await repo.switchActive(targetSaveId, {
      expectedGeneration: currentIndex.index.generation,
    });
    if (!active.ok) return active;
    readyPromise = null;
    starting = true;
    repo.close();
    return ready();
  }

  async function exportCurrent({ onProgress } = {}) {
    if (!session) throw Error("尚未读取可用存档，请先重试读取；原文件仍受保护");
    onProgress?.({ percent: 10, stage: "正在等待未完成的保存操作…" });
    await session.whenIdle();
    const doc = session.snapshot(),
      assets = [],
      total = doc.assetReferences.length;
    onProgress?.({
      percent: 18,
      stage: total ? `正在读取头像资源 (0/${total})…` : "正在打包存档数据…",
    });
    for (let i = 0; i < total; i++) {
      const id = doc.assetReferences[i];
      const asset = await repo.getAsset(id);
      if (!asset || asset.ok === false) throw Error("缺少资源：" + id);
      assets.push(asset);
      onProgress?.({
        percent: 18 + Math.round(((i + 1) / total) * 58),
        stage: `正在读取头像资源 (${i + 1}/${total})…`,
      });
    }
    onProgress?.({ percent: 82, stage: "正在整合存档包…" });
    return SaveMigration.bundle(doc, assets);
  }
  root.SaveManager = Object.freeze({
    ready,
    blocked: () => libraryBlocked,
    pendingSettlement: () => !!currentStatus.pendingSettlement,
    retry: () => {
      if (starting) return ready();
      readyPromise = null;
      starting = true;
      session = null;
      repo?.close();
      return ready();
    },
    isStarting: () => starting,
    enabled: () => !!session,
    isSwitching: () => !!session?.isSwitching(),
    context: () =>
      session?.token() ||
      (currentStatus.saveId
        ? { saveId: currentStatus.saveId, generation: currentStatus.generation }
        : null),
    snapshot: () => session?.snapshot() || null,
    archivesSummary: () =>
      root.ClassroomSandbox?.isActive?.()
        ? root.ClassroomSandbox.archivesSummary()
        : session?.archivesSummary() || {
            saveId: null,
            revision: 0,
            count: 0,
            latestId: null,
            latestTitle: "",
            latestChampion: "",
            latestTime: "",
            ids: [],
          },
    archivesView: () =>
      root.ClassroomSandbox?.isActive?.()
        ? root.ClassroomSandbox.archivesView()
        : session?.archivesView() || [],
    rosterRevision: () => (session ? session.rosterRevision() : null),
    rosterContext: () => session?.rosterContext() || null,
    rosterView: () => session?.rosterView() || null,
    status: () => ({ ...currentStatus, legacyRosterMessage }),
    repository: () => repo,
    persist,
    savePreferences,
    scheduleLegacySave,
    edit,
    previewSource,
    importSource,
    exportCurrent,
    rename: async (name) => {
      if (root.ClassroomSandbox?.isActive?.())
        return {
          ok: false,
          error: "沙盒模式中已暂停修改正式存档名称，请先退出沙盒模式。",
        };
      const trimmed = String(name || "").trim();
      if (!trimmed || trimmed.length > 100)
        return { ok: false, error: "存档名称需为1至100字" };
      await ready();
      if (state.isLocked) {
        openPwdModal();
        return { ok: false, error: "请先解锁" };
      }
      if (!ClassroomWriteBarrier.allow())
        return { ok: false, error: "请等待当前操作完成" };
      return session.update((doc) => {
        doc.name = trimmed;
        return { document: doc };
      });
    },
    create: async ({ name = "新课堂", copy = false } = {}) => {
      if (root.ClassroomSandbox?.isActive?.())
        return {
          ok: false,
          error: "沙盒模式中无法新建存档，请先退出沙盒模式。",
        };
      await ready();
      if (state.isLocked) {
        openPwdModal();
        return { ok: false, error: "请先解锁" };
      }
      if (!ClassroomWriteBarrier.allow())
        return { ok: false, error: "请等待当前操作完成" };
      let bundle;
      if (copy) bundle = await exportCurrent();
      else {
        const raw = buildClassroomBackup();
        raw.groups = [
          normalizeGroup(
            {
              id: 1,
              groupUid: StableIdentity.createGroupUid(),
              groupNo: 1,
              name: "第 1 组",
              color: DEFAULT_COLORS[0],
              score: 0,
              members: [],
            },
            0,
          ),
        ];
        raw.history = [];
        raw.itemGlobal = {};
        raw.picker = {
          mode: "individual",
          antiRepeat: true,
          pickedStudentKeys: [],
          pickedGroupIds: [],
          preselectedGroupIds: [],
        };
        raw.round = {
          roundActive: false,
          evaluated: false,
          correctAns: "",
          hasStartedOnce: false,
          lastRoundAllIn: null,
        };
        raw.seasonId = StableIdentity.createSeasonId();
        raw.achievementLedger = AchievementLedger.empty();
        delete raw.rosterSnapshot;
        const preview = await SaveMigration.preview({
          rawText: JSON.stringify(raw),
          name,
        });
        bundle = SaveMigration.bundle(preview.documents[0], preview.assets);
      }
      const doc = bundle.documents[0];
      doc.saveId = "save-" + crypto.randomUUID();
      doc.revision = 1;
      doc.name = String(name).trim() || "新课堂";
      doc.createdAt = doc.updatedAt = new Date().toISOString();
      return importSource(
        await previewSource(JSON.stringify(bundle), doc.name),
      );
    },
    archive: (record) => {
      if (root.ClassroomSandbox?.isActive?.())
        return Promise.resolve(root.ClassroomSandbox.appendArchive(record));
      return session.update((doc) => {
        if (record.seasonId !== doc.match.season.seasonId)
          throw Error("归档赛季已变化");
        const existing = doc.archives.find(
          (a) => a.seasonId === record.seasonId,
        );
        if (existing && !doc.match.pendingSettlement)
          throw Error("本届已有归档，请先检查档案");
        if (!existing)
          doc.archives.unshift(
            SaveSchema.clone({
              ...record,
              schemaVersion: Reliability.schemaVersion,
            }),
          );
        doc.match.pendingSettlement = {
          seasonId: record.seasonId,
          recordId: (existing || record).id,
        };
        return { document: doc };
      });
    },
    removeArchive: (id) => {
      if (root.ClassroomSandbox?.isActive?.()) {
        const list = root.ClassroomSandbox.archivesView();
        const idx = list.findIndex((a) => a.id === id);
        return Promise.resolve(root.ClassroomSandbox.deleteArchive(idx));
      }
      return session.update((doc) => {
        doc.archives = doc.archives.filter((a) => a.id !== id);
        return { document: doc };
      });
    },
    setTrashed: async (id, value, { context: requested, revision } = {}) => {
      if (root.ClassroomSandbox?.isActive?.())
        return {
          ok: false,
          error: "沙盒模式中已暂停回收站操作，请先退出沙盒模式。",
        };
      const now = session?.token();
      if (
        !now ||
        !requested ||
        now.saveId !== requested.saveId ||
        now.generation !== requested.generation
      )
        return { ok: false, error: "存档已切换，请重新操作" };
      if (state.isLocked || !ClassroomWriteBarrier.allow())
        return { ok: false, error: "请先解锁并等待当前操作完成" };
      const result = await repo.setTrashed(id, value, {
        expectedGeneration: now.generation,
        expectedRevision: revision,
      });
      if (result.ok)
        root.dispatchEvent(new CustomEvent("godpower:save-library-changed"));
      return result;
    },
    whenIdle: async () => {
      if (prefDebounceTimer) {
        clearTimeout(prefDebounceTimer);
        prefDebounceTimer = null;
        if (!root.ClassroomSandbox?.isActive?.() && repo && session) {
          await persistPreferences({ ...preferences.values, ...prefs() });
        }
      }
      await deferredLegacySave;
      const result = await session?.whenIdle();
      await preferenceQueue;
      return result || { ok: false };
    },
    switchTo: async (id) => {
      if (root.ClassroomSandbox?.isActive?.())
        return {
          ok: false,
          error: "沙盒模式中无法切换存档，请先退出沙盒模式。",
        };
      await ready();
      if (state.isLocked) {
        openPwdModal();
        return { ok: false, error: "请先解锁" };
      }
      return session?.switchTo(id) || { ok: false, error: "存档未就绪" };
    },
  });
  document.addEventListener("DOMContentLoaded", ready, { once: true });
})(globalThis);
