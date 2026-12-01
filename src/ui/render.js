/* Single refresh owner. This module never calculates scores or item outcomes. */
let pendingRenderGrid = false;

function renderAll() {
  if (!attackRenderFlushing && attackRenderGate) {
    attackRenderGate = false;
    clearTimeout(attackRenderTimer);
    attackRenderTimer = setTimeout(() => {
      attackRenderTimer = null;
      attackRenderFlushing = true;
      try {
        refreshPages();
      } finally {
        pendingRenderArgs = null;
        attackRenderFlushing = false;
      }
    }, ATTACK_REORDER_DELAY_MS);
    return;
  }
  refreshPages();
}

function refreshPages() {
  renderLockStatus();
  renderControls();
  renderGrid();
  updateHeaderStats();
  renderChart();
  renderDashboard();
  updateResizerUI();
  renderWelcomePage();
  updateWelcomeTrackIfNeeded();
  globalThis.RandomEventUI?.renderBattleStrip?.();
}

function renderGrid() {
  applyHeldDisplayScores();
  if (roundStateFlipBusy) {
    if (!pendingRenderGrid) {
      pendingRenderGrid = true;
      setTimeout(() => {
        pendingRenderGrid = false;
        // Match the original FLIP callback: don't restart the outer score phase.
        refreshBattleGrid();
      }, 810);
    }
  } else {
    refreshBattleGrid();
  }
  applyHeldDisplayScores();
  restoreHeldScoreElements();
}

function refreshBattleGrid() {
  if (!(state.roundActive && !state.evaluated)) {
    suppressReorderAnimation = false;
  }
  const attackPending =
    !attackRenderFlushing && (attackRenderGate || attackRenderTimer);
  if (!attackPending) {
    const changedCount = renderBattleGridCards();
    decorateBattleRanks(changedCount > 0);
    decorateRoundItemLocks();
  }
  // Rankings still update while the original attack position is held.
  try {
    renderBattleRankPreview();
  } catch (error) {
    console.warn("Battle rank preview could not refresh", error);
  }
}
