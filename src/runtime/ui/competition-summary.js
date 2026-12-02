let lastQuickBatchActive = null;
let lastHeaderStatsSig = "";
let lastChartSig = "";
let lastPodiumSig = "";
let lastMetricsSig = "";
let lastLockControlState = null;
let lastRenderControlsSig = "";
const chartRowCacheByWrapper = new WeakMap();

function updateQuickBatchBar() {
  const bar = document.getElementById("quickBatchBar");
  if (!bar) return;
  const inClass =
    typeof LessonSession === "undefined" || LessonSession.isActive(state);
  const nextActive = !!(inClass && state.roundActive && !state.evaluated);
  if (
    lastQuickBatchActive === nextActive &&
    bar.classList.contains("active") === nextActive
  )
    return;
  lastQuickBatchActive = nextActive;
  bar.classList.toggle("active", nextActive);
}

function updateHeaderStats() {
  const banner = document.getElementById("topHeaderStats");
  if (!banner) return;
  const ordered = ranking();
  const mask = Number(state.itemGlobal?.blooperUntil || 0) > Date.now();
  const leader = mask ? "已遮蔽" : ordered.length ? ordered[0].name : "暂无";
  let sum = 0;
  for (let i = 0; i < ordered.length; i++) sum += Number(ordered[i].score) || 0;
  const sig = `${ordered.length}|${mask ? "M" : sum}|${leader}`;
  if (sig === lastHeaderStatsSig) return;
  lastHeaderStatsSig = sig;
  const summary = GodpowerUIModel.standings(ordered);
  const html = `小组总数: <b>${summary.count}</b> 组 | 总积分: <b>${mask ? "???" : summary.total}</b> | 当前领先: <b style="color:var(--animal-primary-color, #19c8b9);">${mask ? "已遮蔽" : summary.count ? escapeHtml(summary.leader) : "暂无"}</b>`;
  if (banner.innerHTML !== html) banner.innerHTML = html;
  banner.title = banner.textContent;
}

/* 核心改进：条形图保持 DOM 元素稳定，支持宽度平滑递增与排位平滑滑动互换 */
function renderChart() {
  const wrapper = document.getElementById("chartWrapper");
  if (
    !wrapper ||
    wrapper.closest?.("[hidden]") ||
    (typeof currentView === "string" && currentView !== "battle")
  )
    return;

  const sorted = [...state.groups].sort((a, b) => {
    const scA = a.displayScore !== undefined ? a.displayScore : a.score;
    const scB = b.displayScore !== undefined ? b.displayScore : b.score;
    return scB - scA;
  });

  let sig = String(sorted.length);
  for (let i = 0; i < sorted.length; i++) {
    const g = sorted[i];
    const sc = g.displayScore !== undefined ? g.displayScore : g.score;
    sig += `|${g.id}:${g.name}:${g.color}:${sc}`;
  }
  if (sig === lastChartSig && wrapper.childElementCount === sorted.length)
    return;
  lastChartSig = sig;

  const rowHeight = 30;
  const nextHeight = sorted.length * rowHeight + "px";
  if (wrapper.style.height !== nextHeight) wrapper.style.height = nextHeight;

  let maxScore = 10;
  for (let i = 0; i < sorted.length; i++) {
    const sc =
      sorted[i].displayScore !== undefined
        ? sorted[i].displayScore
        : sorted[i].score;
    if (sc > maxScore) maxScore = sc;
  }

  let rowMap = chartRowCacheByWrapper.get(wrapper);
  if (!rowMap) {
    rowMap = new Map();
    chartRowCacheByWrapper.set(wrapper, rowMap);
    const existing = wrapper.querySelectorAll(".chart-row");
    for (let i = 0; i < existing.length; i++) {
      const r = existing[i];
      const rid = r.getAttribute("data-id");
      if (rid) {
        rowMap.set(rid, {
          row: r,
          rankEl: r.querySelector(".chart-rank"),
          nameEl: r.querySelector(".chart-name"),
          scoreEl: r.querySelector(".chart-score"),
          barEl: r.querySelector(".chart-bar"),
        });
      }
    }
  }

  const currentIds = new Set();
  for (let i = 0; i < sorted.length; i++) currentIds.add(String(sorted[i].id));

  for (const [rid, entry] of rowMap) {
    if (!currentIds.has(rid) || entry.row.parentElement !== wrapper) {
      if (entry.row.parentElement === wrapper) entry.row.remove();
      rowMap.delete(rid);
    }
  }

  for (let rankIndex = 0; rankIndex < sorted.length; rankIndex++) {
    const g = sorted[rankIndex];
    const gid = String(g.id);
    let entry = rowMap.get(gid);
    if (!entry) {
      const row = document.createElement("div");
      row.className = "chart-row";
      row.setAttribute("data-id", gid);
      row.innerHTML = `
        <div class="chart-rank">${rankIndex + 1}</div>
        <div class="chart-name">${escapeHtml(g.name)}</div>
        <div class="chart-track">
          <div class="chart-bar" style="background-color: ${g.color};"></div>
        </div>
        <div class="chart-score">0分</div>
      `;
      wrapper.appendChild(row);
      entry = {
        row,
        rankEl: row.querySelector(".chart-rank"),
        nameEl: row.querySelector(".chart-name"),
        scoreEl: row.querySelector(".chart-score"),
        barEl: row.querySelector(".chart-bar"),
      };
      rowMap.set(gid, entry);
    }

    const nextTransform = `translateY(${rankIndex * rowHeight}px)`;
    if (entry.row.style.transform !== nextTransform) {
      entry.row.style.transform = nextTransform;
    }

    const rankText = String(rankIndex + 1);
    if (entry.rankEl && entry.rankEl.textContent !== rankText) {
      entry.rankEl.textContent = rankText;
    }

    if (entry.nameEl && entry.nameEl.textContent !== g.name) {
      entry.nameEl.textContent = g.name;
      entry.nameEl.title = g.name;
    }

    const curScore = g.displayScore !== undefined ? g.displayScore : g.score;
    if (entry.scoreEl) {
      const scoreText = `${formatChartScore(curScore)}分`;
      const scoreTitle = `${curScore}分`;
      if (entry.scoreEl.textContent !== scoreText) {
        entry.scoreEl.textContent = scoreText;
      }
      if (entry.scoreEl.title !== scoreTitle) {
        entry.scoreEl.title = scoreTitle;
      }
    }

    if (entry.barEl) {
      const percent = Math.max(2, (curScore / maxScore) * 100);
      const nextWidth = `${percent}%`;
      if (entry.barEl.style.width !== nextWidth) {
        entry.barEl.style.width = nextWidth;
      }
      if (entry.lastColor !== g.color) {
        entry.lastColor = g.color;
        entry.barEl.style.backgroundColor = g.color;
      }
    }
  }
}

function renderDashboard() {
  const podiumDeck = document.getElementById("podiumDeck");
  if (
    !podiumDeck ||
    podiumDeck.closest?.("[hidden]") ||
    (typeof currentView === "string" && currentView !== "battle")
  )
    return;

  const sorted = [...state.groups].sort((a, b) => {
    const scA = a.displayScore !== undefined ? a.displayScore : a.score;
    const scB = b.displayScore !== undefined ? b.displayScore : b.score;
    return scB - scA;
  });
  const top1 = sorted[0];
  const top2 = sorted[1];
  const top3 = sorted[2];

  const getScoreText = (g) =>
    g ? (g.displayScore !== undefined ? g.displayScore : g.score) : 0;

  const podiumSig = [
    top1 ? `${top1.id}:${top1.name}:${top1.color}:${getScoreText(top1)}` : "",
    top2 ? `${top2.id}:${top2.name}:${top2.color}:${getScoreText(top2)}` : "",
    top3 ? `${top3.id}:${top3.name}:${top3.color}:${getScoreText(top3)}` : "",
  ].join("|");

  if (podiumSig !== lastPodiumSig || podiumDeck.childElementCount === 0) {
    lastPodiumSig = podiumSig;
    podiumDeck.innerHTML = `
    <div class="podium-col rank-2">
      <span class="podium-badge" style="color: var(--animal-text-color-muted-aa, #725d42);">第 2 名</span>
      <span class="podium-name">${top2 ? escapeHtml(top2.name) : "-"}</span>
      <span class="podium-score" style="color: ${top2 ? top2.color : "var(--animal-text-color-muted-aa, #725d42)"};">${getScoreText(top2)}分</span>
    </div>
    <div class="podium-col rank-1">
      <span class="podium-badge" style="color: var(--animal-warning-color-active, #dba90e);">第 1 名</span>
      <span class="podium-name">${top1 ? escapeHtml(top1.name) : "-"}</span>
      <span class="podium-score" style="color: ${top1 ? top1.color : "var(--animal-warning-color-active, #dba90e)"};">${getScoreText(top1)}分</span>
    </div>
    <div class="podium-col rank-3">
      <span class="podium-badge" style="color: #e59266;">第 3 名</span>
      <span class="podium-name">${top3 ? escapeHtml(top3.name) : "-"}</span>
      <span class="podium-score" style="color: ${top3 ? top3.color : "var(--animal-text-color-muted-aa, #725d42)"};">${getScoreText(top3)}分</span>
    </div>
  `;
  }

  const totalGroups = state.groups.length;
  let answeredGroups = 0;
  let allInGroups = 0;
  let totalScore = 0;
  for (let i = 0; i < totalGroups; i++) {
    const g = state.groups[i];
    if (g.selectedOpt) answeredGroups++;
    if (g.allIn) allInGroups++;
    totalScore += Number(getScoreText(g)) || 0;
  }
  const avgScore = totalGroups > 0 ? (totalScore / totalGroups).toFixed(1) : 0;
  const metricsSig = `${answeredGroups}|${totalGroups}|${allInGroups}|${avgScore}`;
  if (metricsSig !== lastMetricsSig) {
    lastMetricsSig = metricsSig;
    const answeredEl = document.getElementById("metricAnswered");
    const allInEl = document.getElementById("metricAllIn");
    const avgEl = document.getElementById("metricAvg");
    if (answeredEl) answeredEl.textContent = `${answeredGroups} / ${totalGroups} 组`;
    if (allInEl) allInEl.textContent = `${allInGroups} 组`;
    if (avgEl) avgEl.textContent = `${avgScore} 分`;
  }
}

function renderLockStatus() {
  const btn = document.getElementById("lockBtn");
  const addBtn = document.getElementById("btnAddGroup");
  const importBtn = document.getElementById("btnImport");
  const resetBtn = document.getElementById("btnResetScores");
  const undoBtn = document.getElementById("btnUndo");
  if (!btn) return;

  const uiIcon = (name) =>
    window.GodpowerTheme?.icon ? window.GodpowerTheme.icon(name) : "";
  const locked = !!state.isLocked;
  if (lastLockControlState !== locked) {
    lastLockControlState = locked;
    if (locked) {
      btn.className = "icon-btn locked";
      if (!btn.firstElementChild) btn.innerHTML = uiIcon("lock");
      if (addBtn) addBtn.classList.add("locked-disabled");
      if (importBtn) importBtn.classList.add("locked-disabled");
      if (resetBtn) resetBtn.classList.add("locked-disabled");
      if (undoBtn) undoBtn.classList.add("locked-disabled");
    } else {
      btn.className = "icon-btn unlocked";
      if (!btn.firstElementChild) btn.innerHTML = uiIcon("lock_open");
      if (addBtn) addBtn.classList.remove("locked-disabled");
      if (importBtn) importBtn.classList.remove("locked-disabled");
      if (resetBtn) resetBtn.classList.remove("locked-disabled");
      if (undoBtn) undoBtn.classList.remove("locked-disabled");
    }
  }
  if (typeof DesktopUI !== "undefined") DesktopUI.refreshLockControl(btn);
}

const DOCK_PLAY_SVG =
  '<svg class="dock-transport-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.5 5.4 C7.5 4.5 8.5 4 9.3 4.5 L19.2 10.9 C19.9 11.4 19.9 12.6 19.2 13.1 L9.3 19.5 C8.5 20 7.5 19.5 7.5 18.6 Z"/></svg>';
const DOCK_STOP_SVG =
  '<svg class="dock-transport-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/></svg>';
const DOCK_NEXT_SVG =
  '<svg class="dock-transport-svg" viewBox="0 0 24 24" aria-hidden="true"><polygon fill="currentColor" points="5.5,5.5 14.7,12 5.5,18.5"/><rect x="16" y="5.5" width="2.5" height="13" rx="1" fill="currentColor"/></svg>';

function renderControls() {
  const hasLessonSession = typeof LessonSession !== "undefined";
  const inClass = !hasLessonSession || LessonSession.isActive(state);
  const restored =
    typeof window !== "undefined" && !!window.__lessonRestoredFromSave;
  const ctrlSig = `${inClass ? 1 : 0}|${restored ? 1 : 0}|${state.roundActive ? 1 : 0}|${state.evaluated ? 1 : 0}|${state.correctAns || ""}`;
  if (ctrlSig === lastRenderControlsSig) {
    updateQuickBatchBar();
    globalThis.LessonHonorUI?.syncBanner?.();
    return;
  }
  lastRenderControlsSig = ctrlSig;

  const statusBadge = document.getElementById("roundStatusBadge");
  const playStopBtn = document.getElementById("btnTransportPlayStop");
  const mainActionBtn = document.getElementById("btnMainAction");
  const nextBtn = document.getElementById("btnNextRound");
  const forceBtn = document.getElementById("btnForceEnd");
  const endClassBtn = document.getElementById("btnEndClass");
  const dockAnswers = document.querySelector(".ui-dock-answers");

  if (statusBadge) {
    if (!inClass) {
      statusBadge.textContent = "课前准备";
      statusBadge.className = "status-badge is-preclass";
    } else if (!state.roundActive && !state.evaluated) {
      statusBadge.textContent = "待开始答题";
      statusBadge.className = "status-badge";
    } else if (state.roundActive && !state.evaluated) {
      statusBadge.textContent = "答题进行中...";
      statusBadge.className = "status-badge active";
    } else {
      statusBadge.textContent = "本题已结算";
      statusBadge.className = "status-badge done";
    }
  }

  if (playStopBtn) {
    if (!inClass) {
      playStopBtn.dataset.mode = "play-class";
      playStopBtn.className = "btn dock-transport-btn is-play";
      playStopBtn.innerHTML = `${DOCK_PLAY_SVG}<span class="dock-transport-label">上课</span>`;
      playStopBtn.setAttribute("aria-label", "开始上课并进入答题");
      playStopBtn.setAttribute("aria-disabled", "false");
      playStopBtn.title = "开始上课并进入答题";
    } else if (!state.roundActive && !state.evaluated) {
      playStopBtn.dataset.mode = "play-round";
      playStopBtn.className = "btn dock-transport-btn is-play";
      playStopBtn.innerHTML = `${DOCK_PLAY_SVG}<span class="dock-transport-label">开始</span>`;
      playStopBtn.setAttribute("aria-label", "开始本题答题");
      playStopBtn.setAttribute("aria-disabled", "false");
      playStopBtn.title = "开始本题答题";
    } else if (state.roundActive && !state.evaluated) {
      playStopBtn.dataset.mode = "stop";
      playStopBtn.className = "btn dock-transport-btn is-stop";
      playStopBtn.innerHTML = DOCK_STOP_SVG;
      playStopBtn.setAttribute("aria-label", "强制停止本题");
      playStopBtn.setAttribute("aria-disabled", "false");
      playStopBtn.title = "强制停止本题";
    } else {
      playStopBtn.dataset.mode = "stop-idle";
      playStopBtn.className = "btn dock-transport-btn is-stop locked-disabled";
      playStopBtn.innerHTML = DOCK_STOP_SVG;
      playStopBtn.setAttribute("aria-label", "本题已结算");
      playStopBtn.setAttribute("aria-disabled", "true");
      playStopBtn.title = "本题已结算，请点击右侧切入下一题";
    }
  }

  if (nextBtn) {
    if (nextBtn.dataset.transportIcon !== "next") {
      nextBtn.innerHTML = DOCK_NEXT_SVG;
      nextBtn.dataset.transportIcon = "next";
    }
    const canNext = inClass && (state.evaluated || !state.roundActive);
    nextBtn.classList.toggle("locked-disabled", !canNext);
    nextBtn.setAttribute("aria-disabled", canNext ? "false" : "true");
    nextBtn.setAttribute(
      "aria-label",
      !inClass
        ? "请先开始上课"
        : !state.roundActive && !state.evaluated
          ? "开始本题答题"
          : "进入下一题",
    );
  }

  if (mainActionBtn) {
    if (playStopBtn) {
      const canJudge = inClass && state.roundActive && !state.evaluated;
      const readyToJudge = canJudge && !!state.correctAns;
      mainActionBtn.textContent = "判定结算";
      mainActionBtn.className =
        "btn btn-primary" +
        (readyToJudge ? " is-ready" : "") +
        (canJudge ? "" : " locked-disabled");
      mainActionBtn.setAttribute("aria-disabled", canJudge ? "false" : "true");
    } else if (!inClass) {
      mainActionBtn.textContent = "开始上课";
      mainActionBtn.className = "btn btn-primary";
      mainActionBtn.setAttribute("aria-disabled", "false");
    } else if (!state.roundActive && !state.evaluated) {
      mainActionBtn.textContent = "开始答题";
      mainActionBtn.className = "btn btn-primary";
      mainActionBtn.setAttribute("aria-disabled", "false");
    } else if (state.roundActive && !state.evaluated) {
      mainActionBtn.textContent = "判定结算";
      mainActionBtn.className =
        "btn btn-primary" + (state.correctAns ? " is-ready" : "");
      mainActionBtn.setAttribute("aria-disabled", "false");
    } else {
      mainActionBtn.textContent = "判定结算";
      mainActionBtn.className = "btn btn-primary locked-disabled";
      mainActionBtn.setAttribute("aria-disabled", "true");
    }
  }

  if (forceBtn) {
    const canForceEnd = inClass && state.roundActive && !state.evaluated;
    forceBtn.classList.toggle("locked-disabled", !canForceEnd);
    forceBtn.setAttribute("aria-disabled", canForceEnd ? "false" : "true");
  }

  if (endClassBtn) {
    endClassBtn.classList.toggle("locked-disabled", !inClass);
    endClassBtn.setAttribute("aria-disabled", inClass ? "false" : "true");
  }

  if (dockAnswers) {
    dockAnswers.classList.toggle("is-preclass", !inClass);
  }

  const btns = document.querySelectorAll(".ans-btn");
  btns.forEach((btn) => {
    if (inClass && btn.textContent.trim() === state.correctAns)
      btn.classList.add("selected");
    else btn.classList.remove("selected");
  });
  updateQuickBatchBar();
  globalThis.LessonHonorUI?.syncBanner?.();
}
