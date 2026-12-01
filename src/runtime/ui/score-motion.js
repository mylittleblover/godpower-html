let scoreAnimationEpoch = 0;
function scheduleScoreEffect(fn, delay) {
  const epoch = scoreAnimationEpoch;
  return setTimeout(() => {
    if (epoch === scoreAnimationEpoch) fn();
  }, delay);
}
function cancelItemScoreAnimations() {
  globalThis.ScoreCardMotion?.cancel();
  scoreAnimationEpoch++;
  activeScoreRolls.clear();
  document.querySelectorAll(".score-roll-host").forEach((el) => {
    el.classList.remove("score-roll-host");
    const g = state.groups.find((g) => String(g.id) === el.id.slice(10));
    if (g) el.textContent = `${g.score}分`;
  });
  clearTimeout(attackRenderTimer);
  attackRenderTimer = null;
  attackRenderGate = false;
  pendingRenderArgs = null;
  clearTimeout(queueItemScoreChanges._timer);
  pendingItemScoreAnimations.length = 0;
  itemScoreDisplayHold.clear();
  state.groups.forEach((g) => {
    g.displayScore = g.score;
    const el = document.getElementById(`score-val-${g.id}`);
    if (el) {
      el.classList.remove("score-roll-host");
      el.textContent = `${g.score}分`;
    }
  });
}

/* ===== ：先播放分数变化提示，再更新实际显示分数 =====
   时序：
   道具动画 -> +N/-N 提示 -> 旧分数向上滚走 / 新分数滚入 -> 正式显示新分数。
   真实 score 仍立即结算，只延迟卡片上的 displayScore，避免规则判断被动画影响。
*/

let itemScoreBatchDepth = 0;
let pendingItemScoreAnimations = [];
const ITEM_SCORE_AFTER_FX_DELAY_MS = 980;
const ITEM_DELTA_DURATION_MS = 1050;
const ITEM_SCORE_ROLL_DURATION_MS = 920;
const activeScoreRolls = new Map();

/* 正在“视觉冻结”的小组：renderGrid 无论被谁调用，都先显示旧分数。 */
const itemScoreDisplayHold = new Map();

function snapshotScores() {
  return new Map(state.groups.map((g) => [String(g.id), Number(g.score) || 0]));
}

function getScoreElement(groupId) {
  return document.getElementById(`score-val-${groupId}`);
}

function applyHeldDisplayScores() {
  itemScoreDisplayHold.forEach((old, key) => {
    const g = state.groups.find((x) => String(x.id) === String(key));
    if (g) g.displayScore = old;
  });
}

function showScoreDeltaOnly(groupId, delta) {
  const scoreEl = getScoreElement(groupId);
  if (!scoreEl || !delta) return;

  scoreEl
    .querySelectorAll(".item-score-delta")
    .forEach((x) => x.remove());

  const deltaEl = document.createElement("span");
  deltaEl.className = `item-score-delta ${delta > 0 ? "gain" : "loss"}`;
  deltaEl.textContent = delta > 0 ? `+${delta}` : `${delta}`;
  scoreEl.appendChild(deltaEl);
  requestAnimationFrame(() => deltaEl.classList.add("play"));

  scheduleScoreEffect(() => {
    if (deltaEl.isConnected) deltaEl.remove();
  }, ITEM_DELTA_DURATION_MS + 80);
}

function mountScoreRoll(scoreEl, g, session) {
  scoreEl.textContent = `${session.from}分`;
  scoreEl.style.setProperty("--score-text-color", "#794f27");
  scoreEl.classList.add("score-roll-host");
  for (const [kind, value] of [
    ["old", session.from],
    ["new", session.to],
  ]) {
    const ghost = document.createElement("span");
    ghost.className = `score-roll-ghost score-roll-${kind}`;
    ghost.textContent = `${value}分`;
    ghost.style.animationDelay = `-${Math.max(0, performance.now() - session.started)}ms`;
    scoreEl.append(ghost);
  }
}
function rollThenCommitScore(groupId, from, to) {
  const key = String(groupId),
    g = state.groups.find((x) => String(x.id) === key);
  if (!g) {
    itemScoreDisplayHold.delete(key);
    return;
  }
  const session = { from, to, started: performance.now() };
  activeScoreRolls.set(key, session);
  const el = getScoreElement(groupId);
  if (el) mountScoreRoll(el, g, session);
  scheduleScoreEffect(() => {
    if (activeScoreRolls.get(key) !== session) return;
    activeScoreRolls.delete(key);
    itemScoreDisplayHold.delete(key);
    g.displayScore = g.score;
    const el = getScoreElement(groupId);
    if (el) {
      el.classList.remove("score-roll-host");
      el.textContent = `${g.score}分`;
    }
    renderChart();
    renderDashboard();
    updateHeaderStats();
    if (typeof renderBattleRankPreview === "function")
      renderBattleRankPreview();
  }, ITEM_SCORE_ROLL_DURATION_MS + 40);
}

function queueItemScoreChanges(beforeMap) {
  if (!(beforeMap instanceof Map)) return;
  const p = DesktopUI.getPreferences();
  if (
    p.motion === "off" ||
    (p.systemMotion && matchMedia("(prefers-reduced-motion: reduce)").matches)
  ) {
    state.groups.forEach((g) => (g.displayScore = g.score));
    return;
  }

  const changes = [];
  state.groups.forEach((g) => {
    const old = beforeMap.get(String(g.id));
    if (old === undefined) return;
    const now = Number(g.score) || 0;
    if (now !== old) {
      changes.push({
        groupId: g.id,
        old: itemScoreDisplayHold.get(String(g.id)) ?? old,
        now,
      });
      activeScoreRolls.delete(String(g.id));
      /* 立即冻结“显示分数”，真实 score 已经是最终值。 */
      itemScoreDisplayHold.set(String(g.id), old);
      g.displayScore = old;

      const el = getScoreElement(g.id);
      if (el) el.textContent = `${old}分`;
    }
  });
  if (!changes.length) return;

  pendingItemScoreAnimations.push(...changes);

  /* 同一轮多次命中同一组：保留最早旧值 + 最终新值。 */
  const merged = new Map();
  pendingItemScoreAnimations.forEach((c) => {
    const key = String(c.groupId);
    if (!merged.has(key)) merged.set(key, { ...c });
    else merged.get(key).now = c.now;
  });
  pendingItemScoreAnimations = [...merged.values()];

  clearTimeout(queueItemScoreChanges._timer);
  queueItemScoreChanges._timer = scheduleScoreEffect(() => {
    const batch = pendingItemScoreAnimations.splice(0);

    batch.forEach((c) => {
      const g = state.groups.find((x) => String(x.id) === String(c.groupId));
      const finalScore = g ? Number(g.score) || 0 : c.now;
      const delta = finalScore - c.old;
      if (!delta) {
        itemScoreDisplayHold.delete(String(c.groupId));
        if (g) g.displayScore = finalScore;
        return;
      }

      if (globalThis.ScoreCardMotion) {
        ScoreCardMotion.play([
          { groupId: c.groupId, start: c.old, target: finalScore },
        ]);
        return;
      }
      /* 先只显示 +N / -N，卡片分数仍停留在旧值。 */
      showScoreDeltaOnly(c.groupId, delta);

      /* 提示动画播放结束后，才让数字滚到新值。 */
      scheduleScoreEffect(() => {
        rollThenCommitScore(c.groupId, c.old, finalScore);
      }, ITEM_DELTA_DURATION_MS);
    });
  }, ITEM_SCORE_AFTER_FX_DELAY_MS);
}

/* 道具主入口 */

/* 异步攻击兜底，例如刺刺龟壳确认后才真正扣分。 */

/* 关键：旧逻辑在道具动画期间可能多次 renderGrid，并把 displayScore 又写成真实 score。
   每次刷新前重新套用视觉冻结值，确保新分数不会提前露出来。 */

/* Restore visual score holds after a grid refresh, including an active roll. */
function restoreHeldScoreElements() {
  itemScoreDisplayHold.forEach((old, key) => {
    const el = getScoreElement(key);
    if (el && !el.classList.contains("score-roll-host")) {
      const session = activeScoreRolls.get(String(key));
      const g = state.groups.find((x) => String(x.id) === String(key));
      if (session && g) mountScoreRoll(el, g, session);
      else el.textContent = `${old}分`;
    }
  });
}
