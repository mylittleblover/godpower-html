/* One snapshot owner, retaining Pre-operation snapshots and legacy keys. */
const HistorySnapshots = {
  capture(s, desc, time) {
    const copy = (value) => JSON.parse(JSON.stringify(value));
    const itemGlobalSrc = s.itemGlobal;
    let itemGlobal;
    if (
      itemGlobalSrc &&
      typeof itemGlobalSrc === "object" &&
      !Array.isArray(itemGlobalSrc) &&
      Object.hasOwn(itemGlobalSrc, "customIcons")
    ) {
      const rest = {};
      for (const key in itemGlobalSrc) {
        if (key !== "customIcons" && Object.hasOwn(itemGlobalSrc, key))
          rest[key] = itemGlobalSrc[key];
      }
      itemGlobal = copy(rest);
    } else {
      itemGlobal = copy(itemGlobalSrc);
    }
    return {
      desc,
      time,
      groups: copy(s.groups),
      ...(s.rosterSnapshot ? { rosterSnapshot: copy(s.rosterSnapshot) } : {}),
      picker: copy(s.picker),
      resizerHeight: s.resizerHeight,
      correctAns: s.correctAns,
      evaluated: s.evaluated,
      roundActive: s.roundActive,
      hasStartedOnce: s.hasStartedOnce,
      lastRoundAllIn: s.lastRoundAllIn,
      itemGlobal,
      ...(s.randomEvents ? { randomEvents: copy(s.randomEvents) } : {}),
      achievementLedger: copy(
        s.achievementLedger || { schemaVersion: 1, groups: {} },
      ),
    };
  },
};
function recordHistory(actionDesc) {
  if (window.itemCommandActive) return;
  if (window.classroomReady && !window.classroomRecordingCommand)
    Reliability.invalidateDefenseDecisions();
  const snapshot = HistorySnapshots.capture(
    state,
    actionDesc,
    new Date().toLocaleTimeString(),
  );
  historyStack.push(snapshot);
  if (historyStack.length > MAX_HISTORY) historyStack.shift();
  persistHistoryStack();
}
function persistHistoryStack() {
  if (globalThis.ClassroomSandbox?.isActive?.())
    return { ok: true, sandbox: true };
  if (
    window.itemCommandActive ||
    window.classroomRecordingCommand ||
    (window.classroomReady && classroomCommands.isPending())
  )
    return;
  const ok = STORAGE.setJSON(
    LEGACY_HISTORY_STACK_KEY,
    historyStack.slice(-MAX_HISTORY),
  );
  if (!ok) console.warn("旧版历史兼容副本保存失败，主存档结果另行报告");
  return { ok };
}
function restoreStateFromSnapshot(snapshot) {
  return HistoryCommands.restore(snapshot);
}
function undoLast() {
  return HistoryCommands.undo();
}
