function escapeHtml(str) {
  return GodpowerUIModel.escapeHtml(str);
}

/* ================================================================
 * 六个核心视图（含玩法参考）+ 欢迎界面 + 菜单同拍音频池（9 套）
 * ================================================================ */

/* ---------- 视图导航 ---------- */
const VIEW_NAMES = window.GodPowerPageShell?.listPages()
  .filter((page) => page.core)
  .map((page) => page.route) || [
  "welcome",
  "battle",
  "gameplay",
  "history",
  "archives",
  "settings",
];
let currentView = "welcome";
let audioUnlocked = false;

function ensureAudioUnlocked() {
  if (audioUnlocked) return Promise.resolve();
  return getAudioContext()
    .then(() => {
      audioUnlocked = true;
    })
    .catch(() => {
      audioUnlocked = false;
    });
}

function switchView(name) {
  GodpowerTheme.cancel();
  window.GodpowerTooltips?.cancel();
  const route = window.GodPowerPageShell?.resolvePage(name);
  if (route && !route.core && String(name).startsWith("plugins/")) {
    window.GodPowerPluginCenter?.showRoute(name);
    name = "plugins";
  } else if (!VIEW_NAMES.includes(name) || !route?.core) name = "welcome";
  ensureAudioUnlocked();
  currentView = name;
  if (typeof AIChat !== "undefined") AIChat.viewChanged(name);
  if (typeof DesktopUI !== "undefined") DesktopUI.viewChanged(name);

  document
    .querySelectorAll(".view")
    .forEach((v) => v.classList.remove("active"));
  const target = document.getElementById("view-" + name);
  if (target) target.classList.add("active");
  document
    .querySelectorAll(".nav-tab")
    .forEach((t) => t.classList.toggle("active", t.dataset.view === name));

  if (name === "welcome") {
    renderWelcomePage();
    updateWelcomeTrackIfNeeded();
    if (typeof updateWelcomeClock === "function") updateWelcomeClock();
  }
  if (name === "history") renderHistoryList();
  if (name === "archives") renderSettlementHistoryList();
  if (name === "plugins") window.GodPowerPluginCenter?.render();
  if (name === "settings") {
    syncSettingsControls();
    renderBgmEngineConsole();
  }
  if (name === "battle") {
    menuFadeOut();
    renderAll();
  } else {
    // 切出比赛页：停止战斗 BGM，菜单配乐从进入比赛前的断点续播（0.5s 淡入）
    if (bgmEngine.state !== "IDLE") bgmStopAll();
    ensureAudioUnlocked().then(() => {
      const menuKey = getMenuTrackKeyForView(name);
      if (menuKey) menuStartOrSwitch(menuKey);
    });
  }
  if (name === "settings" && typeof installSettingsTabs === "function") {
    setTimeout(installSettingsTabs, 0);
  }
  if (name === "welcome" && typeof renderWelcomeAll === "function") {
    requestAnimationFrame(renderWelcomeAll);
  }
  if (name === "battle") {
    if (typeof forceRankSort !== "undefined") forceRankSort = false;
    setTimeout(() => {
      try {
        if (typeof renderBattleRankPreview === "function") {
          renderBattleRankPreview();
        }
      } catch (e) {}
    }, 0);
  }
}

function enterBattleFromWelcome() {
  switchView("battle");
}

function getMenuTrackKeyForView(name) {
  if (name === "welcome") return getWelcomeTrackKey();
  if (name === "history") return "aux_history";
  if (name === "archives") return "aux_archives";
  if (name === "plugins") return "aux_settings";
  if (name === "settings") return "aux_settings";
  return null;
}

function getWelcomeTrackKey() {
  const max = state.groups.reduce(
    (m, g) => Math.max(m, Number(g.score) || 0),
    0,
  );
  const digits = Math.max(
    1,
    Math.min(6, String(Math.floor(Math.abs(max))).length),
  );
  return "welcome_" + digits;
}

/* ---------- 欢迎界面 ---------- */
const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
let welcomeClockTimer = null;
let blooperExpiryTimer = null;
let blooperExpiryTarget = 0;
let welcomeVisibilityBound = false;

let lastWelcomeClockText = "";
let lastWelcomeDateText = "";
let lastWelcomeGreetingText = "";
let lastWelcomePodiumSig = "";
let lastWelcomeRenderSig = "";
let lastWelcomeClockDayKey = -1;

function scheduleBlooperExpiryRefresh(nowMs = Date.now()) {
  const until = Number(
    typeof state !== "undefined" ? state?.itemGlobal?.blooperUntil || 0 : 0,
  );
  if (until > nowMs) {
    if (blooperExpiryTarget !== until && typeof setTimeout === "function") {
      if (blooperExpiryTimer) clearTimeout(blooperExpiryTimer);
      blooperExpiryTarget = until;
      const delay = Math.min(Math.max(20, until - nowMs + 30), 2147483647);
      blooperExpiryTimer = setTimeout(() => {
        blooperExpiryTimer = null;
        blooperExpiryTarget = 0;
        if (typeof applyBlooperMask === "function") applyBlooperMask();
        updateHeaderStats();
        if (typeof currentView === "string" && currentView === "welcome") {
          renderWelcomePage();
        }
      }, delay);
    }
    return;
  }
  if (blooperExpiryTimer) {
    clearTimeout(blooperExpiryTimer);
    blooperExpiryTimer = null;
    blooperExpiryTarget = 0;
  }
}

function welcomeStateFingerprint(now) {
  if (typeof state === "undefined" || !state) return null;
  const nowMs = now.getTime();
  const mask = Number(state.itemGlobal?.blooperUntil || 0) > nowMs ? 1 : 0;
  const dayKey =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const theme =
    typeof GodpowerTheme !== "undefined" &&
    typeof GodpowerTheme.get === "function"
      ? GodpowerTheme.get() || ""
      : "";
  const histLen =
    typeof historyStack !== "undefined" && Array.isArray(historyStack)
      ? historyStack.length
      : 0;
  const groups = Array.isArray(state.groups) ? state.groups : [];
  let sig = `${mask}|${dayKey}|${theme}|${state.roundActive ? 1 : 0}|${state.evaluated ? 1 : 0}|${state.correctAns || ""}|${state.hasStartedOnce ? 1 : 0}|${state.itemGlobal?.totalDraws || 0}|${state.itemGlobal?.pkTotal || 0}|${state.itemGlobal?.handRaiseTotal || 0}|${histLen}|${groups.length}`;
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const main = g.inventory?.[0];
    const ef = g.itemEffect;
    sig += `|${g.id}:${g.groupNo || 0}:${g.name}:${g.score}:${g.color}:${g.booShield || 0}:${g.booRoundsLeft || 0}:${g.inventory?.length || 0}:${main ? main.key : ""}:${ef?.type || ""}:${ef?.iceLock || 0}:${ef?.featherDodge || 0}`;
  }
  return sig;
}

function updateWelcomeClockDom(now) {
  const clock = document.getElementById("welcomeClock");
  const date = document.getElementById("welcomeDate");
  const greeting = document.getElementById("welcomeGreeting");
  if (!clock && !date && !greeting) return;
  if (clock) {
    const nextClock =
      String(now.getHours()).padStart(2, "0") +
      ":" +
      String(now.getMinutes()).padStart(2, "0") +
      ":" +
      String(now.getSeconds()).padStart(2, "0");
    if (nextClock !== lastWelcomeClockText || clock.textContent !== nextClock) {
      lastWelcomeClockText = nextClock;
      clock.textContent = nextClock;
    }
  }
  if (date) {
    const nextDate =
      now.getFullYear() +
      "年" +
      (now.getMonth() + 1) +
      "月" +
      now.getDate() +
      "日 星期" +
      WEEKDAYS[now.getDay()];
    if (nextDate !== lastWelcomeDateText || date.textContent !== nextDate) {
      lastWelcomeDateText = nextDate;
      date.textContent = nextDate;
    }
  }
  if (greeting) {
    const h = now.getHours();
    const part =
      h < 6
        ? "夜深了"
        : h < 12
          ? "早上好"
          : h < 14
            ? "中午好"
            : h < 18
              ? "下午好"
              : "晚上好";
    const nextGreeting = part + "，欢迎使用" + GodpowerTheme.name();
    if (
      nextGreeting !== lastWelcomeGreetingText ||
      greeting.textContent !== nextGreeting
    ) {
      lastWelcomeGreetingText = nextGreeting;
      greeting.textContent = nextGreeting;
    }
  }
}

function tickWelcomeClock() {
  if (typeof document !== "undefined" && document.hidden) return;
  const now = new Date();
  scheduleBlooperExpiryRefresh(now.getTime());
  if (typeof currentView === "string" && currentView !== "welcome") return;
  updateWelcomeClockDom(now);
  const dayKey =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  if (lastWelcomeClockDayKey !== -1 && dayKey !== lastWelcomeClockDayKey) {
    lastWelcomeClockDayKey = dayKey;
    renderWelcomePage();
  } else {
    lastWelcomeClockDayKey = dayKey;
  }
}

function startWelcomeClock() {
  if (welcomeClockTimer) return;
  updateWelcomeClock();
  welcomeClockTimer = setInterval(tickWelcomeClock, 1000);
  if (
    !welcomeVisibilityBound &&
    typeof document !== "undefined" &&
    typeof document.addEventListener === "function"
  ) {
    welcomeVisibilityBound = true;
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) updateWelcomeClock();
    });
  }
}

function updateWelcomeClock() {
  const now = new Date();
  scheduleBlooperExpiryRefresh(now.getTime());
  updateHeaderStats();
  if (typeof currentView === "string" && currentView !== "welcome") return;
  if (typeof document !== "undefined" && document.hidden) return;
  updateWelcomeClockDom(now);
  lastWelcomeClockDayKey =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const sig = welcomeStateFingerprint(now);
  if (sig === null || sig !== lastWelcomeRenderSig) {
    if (sig !== null) lastWelcomeRenderSig = sig;
    if (typeof DesktopUI !== "undefined") DesktopUI.renderWelcome();
  }
}

function renderWelcomePage() {
  const now = new Date();
  scheduleBlooperExpiryRefresh(now.getTime());
  if (typeof currentView === "string" && currentView === "welcome") {
    const sig = welcomeStateFingerprint(now);
    if (sig !== null) lastWelcomeRenderSig = sig;
  }
  if (typeof DesktopUI !== "undefined") DesktopUI.renderWelcome();
  const wrap = document.getElementById("welcomePodiumDeck");
  if (
    !wrap ||
    wrap.closest?.("[hidden]") ||
    (typeof currentView === "string" && currentView !== "welcome")
  )
    return;
  const sorted = [...state.groups].sort(
    (a, b) => (Number(b.score) || 0) - (Number(a.score) || 0),
  );
  const top1 = sorted[0],
    top2 = sorted[1],
    top3 = sorted[2];
  const getScore = (g) => (g ? Number(g.score) || 0 : 0);
  const sig = [
    top1 ? `${top1.name}:${top1.color}:${getScore(top1)}` : "",
    top2 ? `${top2.name}:${top2.color}:${getScore(top2)}` : "",
    top3 ? `${top3.name}:${top3.color}:${getScore(top3)}` : "",
  ].join("|");
  if (sig === lastWelcomePodiumSig && wrap.childElementCount > 0) return;
  lastWelcomePodiumSig = sig;
  wrap.innerHTML = `
    <div class="podium-col rank-2" style="background:var(--animal-bg-color-content, #f7f3df); border-color:var(--animal-border-color, #c4b89e);">
      <span class="podium-badge" style="color:var(--animal-text-color-muted-aa, #725d42);">第 2 名</span>
      <span class="podium-name" style="color:var(--animal-text-color, #794f27);">${top2 ? escapeHtml(top2.name) : "-"}</span>
      <span class="podium-score" style="color:${top2 ? top2.color : "var(--animal-text-color-muted-aa, #725d42)"};">${getScore(top2)}分</span>
    </div>
    <div class="podium-col rank-1" style="background:#fff4cc; border-color:#f5c31c;">
      <span class="podium-badge" style="color:var(--animal-warning-color-active, #dba90e);">第 1 名</span>
      <span class="podium-name" style="color:var(--animal-text-color, #794f27);">${top1 ? escapeHtml(top1.name) : "-"}</span>
      <span class="podium-score" style="color:var(--animal-warning-color-active, #dba90e); font-size:20px;">${getScore(top1)}分</span>
    </div>
    <div class="podium-col rank-3" style="background:var(--animal-bg-color-content, #f7f3df); border-color:#e59266;">
      <span class="podium-badge" style="color:#e59266;">第 3 名</span>
      <span class="podium-name" style="color:var(--animal-text-color, #794f27);">${top3 ? escapeHtml(top3.name) : "-"}</span>
      <span class="podium-score" style="color:${top3 ? top3.color : "var(--animal-text-color-muted-aa, #725d42)"};">${getScore(top3)}分</span>
    </div>`;
  // Visible welcome statistics are owned by WelcomeDashboard.render().
}

/* ---------- 菜单同拍音频池配置 ---------- */
