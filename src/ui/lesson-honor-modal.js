/* Full-screen 4-quad single-lesson honor overlay, battle Pre-Class banner, and beforeunload guard. */
(function installLessonHonorUI(root) {
  "use strict";

  const escapeText = (value) => {
    if (
      typeof GodpowerUIModel !== "undefined" &&
      typeof GodpowerUIModel.escapeHtml === "function"
    ) {
      return GodpowerUIModel.escapeHtml(value);
    }
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  const PLAY_INLINE_SVG =
    '<svg class="lesson-banner-play-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.5 5.4 C7.5 4.5 8.5 4 9.3 4.5 L19.2 10.9 C19.9 11.4 19.9 12.6 19.2 13.1 L9.3 19.5 C8.5 20 7.5 19.5 7.5 18.6 Z"/></svg>';

  const AWARD_ICONS = Object.freeze({
    mostScoreGained:
      '<svg class="lesson-honor-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><polygon fill="currentColor" points="12,3 14.9,8.9 21.4,9.8 16.7,14.4 17.8,20.9 12,17.8 6.2,20.9 7.3,14.4 2.6,9.8 9.1,8.9"/></svg>',
    mostItemsUsed:
      '<svg class="lesson-honor-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5 L14.4 9.6 L21.5 12 L14.4 14.4 L12 21.5 L9.6 14.4 L2.5 12 L9.6 9.6 Z"/></svg>',
    mostItemScoreImpact:
      '<svg class="lesson-honor-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><polygon fill="currentColor" points="13.5,2.5 5.5,13.5 11.2,13.5 10.2,21.5 18.5,10.5 12.8,10.5"/></svg>',
    mostRankImproved:
      '<svg class="lesson-honor-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="3.5,17 9.5,11 13.5,15 20.5,7.5"/><polyline fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="15,7.5 20.5,7.5 20.5,13"/></svg>',
  });

  const AWARD_PATTERNS = Object.freeze({
    mostScoreGained: "pattern-app-yellow",
    mostItemsUsed: "pattern-app-teal",
    mostItemScoreImpact: "pattern-app-orange",
    mostRankImproved: "pattern-app-pink",
  });

  const AWARD_STAGGER_DELAYS = Object.freeze([0, 60, 105, 140]);

  let overlayEl = null;
  let bannerEl = null;
  let lastBannerSig = "";
  let activeCallbacks = null;
  let modalOpen = false;
  let confirmingEnd = false;
  let confettiFrameId = null;
  let confettiRunning = false;
  let confettiParticles = [];
  let confettiStartedAt = 0;

  function prefersReducedMotion() {
    if (typeof document !== "undefined") {
      if (document.documentElement?.classList?.contains("reduce-motion"))
        return true;
      if (document.body?.dataset?.motion === "reduced") return true;
    }
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function"
    ) {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    return false;
  }

  function safeHexColor(color) {
    const text = String(color || "").trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(text)) return text;
    if (/^(?:rgb|hsl)a?\([0-9.,%\s/]+\)$/.test(text)) return text;
    return "#19c8b9";
  }

  function findLiveGroup(winner) {
    if (typeof state === "undefined" || !Array.isArray(state?.groups))
      return null;
    return (
      state.groups.find(
        (g) =>
          (winner.groupUid && g.groupUid === winner.groupUid) ||
          (winner.groupId != null && g.id === winner.groupId),
      ) || null
    );
  }

  function resolveAvatarUrl(winner) {
    const live = findLiveGroup(winner);
    if (!live) return "";
    try {
      return root.ClassroomAvatarDisplay?.ownGroupUrl?.(live) || "";
    } catch (_) {
      return "";
    }
  }

  function renderWinnerBadge(winner) {
    const url = resolveAvatarUrl(winner);
    const safeName = escapeText(winner.name || "小组");
    const color = safeHexColor(winner.color);
    if (url) {
      return `<span class="lesson-honor-avatar-wrap" style="--crest-color: ${color};" title="${safeName}"><img class="lesson-honor-avatar" src="${escapeText(url)}" alt="${safeName}" /></span>`;
    }
    const label = winner.groupNo
      ? `${winner.groupNo}组`
      : String(winner.name || "组").slice(0, 2);
    return `<span class="lesson-honor-crest" style="--crest-color: ${color};" title="${safeName}">${escapeText(label)}</span>`;
  }

  function renderAwardCard(award, index) {
    const key = String(award.key || "");
    const tone = String(award.tone || "gold");
    const iconSvg = AWARD_ICONS[key] || AWARD_ICONS.mostScoreGained;
    const winners = Array.isArray(award.winners) ? award.winners : [];
    const isTied = winners.length > 1;
    const shownWinners = winners.slice(0, 3);
    const overflowCount = Math.max(0, winners.length - shownWinners.length);
    const patternClass = AWARD_PATTERNS[key] || "pattern-app-yellow";
    const delayMs =
      index < AWARD_STAGGER_DELAYS.length
        ? AWARD_STAGGER_DELAYS[index]
        : AWARD_STAGGER_DELAYS[AWARD_STAGGER_DELAYS.length - 1];

    let bodyHtml;
    if (award.hasWinner && winners.length) {
      const avatarsHtml =
        shownWinners.map(renderWinnerBadge).join("") +
        (overflowCount > 0
          ? `<span class="lesson-honor-overflow">+${overflowCount}</span>`
          : "");
      const namesText = winners.map((w) => escapeText(w.name)).join(" · ");
      const tiePill = isTied
        ? `<span class="lesson-honor-tie-pill">并列获奖</span>`
        : "";
      bodyHtml = `
        <div class="lesson-honor-card-body">
          <div class="lesson-honor-winners${isTied ? " is-tied" : ""}">${avatarsHtml}</div>
          <div class="lesson-honor-winner-names"><span>${namesText}</span>${tiePill}</div>
          <div class="lesson-honor-value">${escapeText(award.display)}</div>
          <p class="lesson-honor-detail">${escapeText(award.detail)}</p>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="lesson-honor-card-body is-empty">
          <div class="lesson-honor-empty">
            <span class="lesson-honor-empty-mark" aria-hidden="true">—</span>
            <p class="lesson-honor-empty-text">${escapeText(award.emptyText || "本节课暂无上榜记录")}</p>
          </div>
        </div>
      `;
    }

    return `
      <article class="lesson-honor-card ${patternClass}" data-award="${escapeText(key)}" data-award-key="${escapeText(key)}" data-award-tone="${escapeText(tone)}" style="--honor-delay: ${delayMs}ms;">
        <div class="lesson-honor-card-head">
          <div class="lesson-honor-card-heading">
            <span class="lesson-honor-emblem" aria-hidden="true">${iconSvg}</span>
            <h3 class="lesson-honor-card-title">${escapeText(award.title)}</h3>
          </div>
          <span class="lesson-honor-badge">${escapeText(award.badge)}</span>
        </div>
        ${bodyHtml}
      </article>
    `;
  }

  function stopConfetti() {
    confettiRunning = false;
    if (confettiFrameId && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(confettiFrameId);
    }
    confettiFrameId = null;
    confettiParticles = [];
    const canvas = overlayEl?.querySelector("#lessonHonorConfetti");
    if (canvas) {
      const ctx = canvas.getContext?.("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function startConfetti() {
    stopConfetti();
    if (prefersReducedMotion() || typeof document === "undefined") return;
    const canvas = overlayEl?.querySelector("#lessonHonorConfetti");
    if (!canvas) return;
    const ctx = canvas.getContext?.("2d");
    if (!ctx) return;

    const width = (canvas.width = window.innerWidth || 1280);
    const height = (canvas.height = window.innerHeight || 720);
    const marx =
      document.body?.classList?.contains("theme-marx") ||
      document.documentElement?.getAttribute("data-theme") === "marx";
    const palette = marx
      ? ["#ffe49a", "#f5c31c", "#c93b42", "#e59266", "#fffdf7"]
      : [
          "#f5c31c",
          "#19c8b9",
          "#6fba2c",
          "#e59266",
          "#f8a6b2",
          "#ffe49a",
          "#b77dee",
        ];

    confettiParticles = Array.from({ length: 110 }, () => ({
      x: Math.random() * width,
      y: Math.random() * -height * 0.65 - 12,
      w: Math.random() * 9 + 6,
      h: Math.random() * 5 + 4,
      color: palette[Math.floor(Math.random() * palette.length)],
      vx: Math.random() * 3.2 - 1.6,
      vy: Math.random() * 3.4 + 2.4,
      angle: Math.random() * 360,
      spin: Math.random() * 7 - 3.5,
    }));

    confettiRunning = true;
    confettiStartedAt = Date.now();
    const maxDurationMs = 4600;

    function tick() {
      confettiFrameId = null;
      if (!confettiRunning || document.hidden) return;
      const elapsed = Date.now() - confettiStartedAt;
      if (elapsed >= maxDurationMs) {
        stopConfetti();
        return;
      }
      const fade =
        elapsed > maxDurationMs - 1000
          ? Math.max(0, (maxDurationMs - elapsed) / 1000)
          : 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.globalAlpha = fade;
      for (let i = 0; i < confettiParticles.length; i++) {
        const p = confettiParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;
        if (p.y > canvas.height + 16 && elapsed < maxDurationMs - 1400) {
          p.y = -12;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.angle * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      ctx.restore();
      confettiFrameId = requestAnimationFrame(tick);
    }

    if (!document.hidden && typeof requestAnimationFrame === "function") {
      confettiFrameId = requestAnimationFrame(tick);
    }
  }

  function handleCancelResume() {
    if (!modalOpen || confirmingEnd) return;
    const cb = activeCallbacks?.onCancelResume;
    close();
    if (typeof cb === "function") cb();
  }

  async function handleConfirmEnd() {
    if (!modalOpen || confirmingEnd) return;
    confirmingEnd = true;
    const confirmBtn = overlayEl?.querySelector("[data-lesson-confirm-end]");
    const resumeBtn = overlayEl?.querySelector("[data-lesson-resume]");
    if (confirmBtn) confirmBtn.disabled = true;
    if (resumeBtn) resumeBtn.disabled = true;
    try {
      const cb = activeCallbacks?.onConfirmEnd;
      const result = typeof cb === "function" ? await cb() : true;
      if (result !== false) close();
    } finally {
      confirmingEnd = false;
      if (confirmBtn) confirmBtn.disabled = false;
      if (resumeBtn) resumeBtn.disabled = false;
    }
  }

  function onKeyDown(event) {
    if (!modalOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      handleCancelResume();
    }
  }

  function ensureOverlay() {
    if (overlayEl?.isConnected) return overlayEl;
    if (typeof document === "undefined" || !document.body) return null;
    const el = document.createElement("div");
    el.id = "lessonHonorOverlay";
    el.className = "lesson-honor-overlay";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "lessonHonorTitle");
    el.setAttribute("tabindex", "-1");
    el.hidden = true;
    el.addEventListener("click", (event) => {
      if (event.target === el) handleCancelResume();
    });
    document.body.appendChild(el);
    overlayEl = el;
    return el;
  }

  function show(summary, callbacks = {}) {
    const el = ensureOverlay();
    if (!el) return false;
    const data = summary || {
      durationMinutes: 1,
      roundsPlayed: 0,
      totalItemsUsed: 0,
      awards: [],
    };
    activeCallbacks = callbacks || {};
    confirmingEnd = false;
    modalOpen = true;

    const awards = Array.isArray(data.awards) ? data.awards : [];
    const cardsHtml = awards.map(renderAwardCard).join("");

    el.innerHTML = `
      <canvas id="lessonHonorConfetti" class="lesson-honor-confetti" aria-hidden="true"></canvas>
      <div class="lesson-honor-shell ui-function-surface">
        <header class="lesson-honor-header">
          <h2 id="lessonHonorTitle" class="lesson-honor-ribbon">
            <span class="lesson-honor-ribbon-back-left" aria-hidden="true"></span>
            <span class="lesson-honor-ribbon-back-right" aria-hidden="true"></span>
            <span class="lesson-honor-ribbon-fold-left" aria-hidden="true"></span>
            <span class="lesson-honor-ribbon-fold-right" aria-hidden="true"></span>
            <span class="lesson-honor-ribbon-front" aria-hidden="true"></span>
            <span class="lesson-honor-ribbon-text">本节课荣誉榜</span>
          </h2>
          <div class="lesson-honor-meta">
            <span class="lesson-honor-chip">历时 <b>${escapeText(data.durationMinutes || 1)}</b> 分钟</span>
            <span class="lesson-honor-chip">正式答题 <b>${escapeText(data.roundsPlayed || 0)}</b> 轮</span>
            <span class="lesson-honor-chip">动用道具 <b>${escapeText(data.totalItemsUsed || 0)}</b> 次</span>
          </div>
        </header>
        <div class="lesson-honor-divider squiggle" aria-hidden="true"></div>
        <section class="lesson-honor-grid" aria-label="本节课四大荣誉奖项">
          ${cardsHtml}
        </section>
        <footer class="lesson-honor-footer">
          <button type="button" class="btn lesson-honor-resume-btn" data-lesson-resume>暂不下课，返回课堂</button>
          <button type="button" class="btn btn-primary lesson-honor-confirm-btn" data-lesson-confirm-end>确认下课</button>
        </footer>
      </div>
    `;

    el.querySelector("[data-lesson-resume]")?.addEventListener(
      "click",
      handleCancelResume,
    );
    el.querySelector("[data-lesson-confirm-end]")?.addEventListener(
      "click",
      handleConfirmEnd,
    );

    el.hidden = false;
    el.classList.add("active");
    if (typeof document !== "undefined") {
      document.addEventListener("keydown", onKeyDown);
    }
    try {
      if (typeof playSound === "function") playSound("big_win");
    } catch (_) {}
    startConfetti();
    try {
      el.querySelector("[data-lesson-confirm-end]")?.focus?.();
    } catch (_) {}
    return true;
  }

  function close() {
    modalOpen = false;
    activeCallbacks = null;
    stopConfetti();
    if (typeof document !== "undefined") {
      document.removeEventListener("keydown", onKeyDown);
    }
    if (overlayEl) {
      overlayEl.classList.remove("active");
      overlayEl.hidden = true;
    }
  }

  function isOpen() {
    return modalOpen;
  }

  function ensureBanner() {
    if (bannerEl?.isConnected) return bannerEl;
    if (typeof document === "undefined") return null;
    const battleMain = document.querySelector("#view-battle .battle-main");
    if (!battleMain) return null;
    let existing = document.getElementById("lessonStatusBanner");
    if (existing) {
      bannerEl = existing;
      return bannerEl;
    }
    const el = document.createElement("div");
    el.id = "lessonStatusBanner";
    el.className = "lesson-status-banner";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.hidden = true;
    const strip = document.getElementById("battleRandomEventStrip");
    const groupList = document.getElementById("groupList");
    if (strip && strip.parentElement === battleMain) {
      battleMain.insertBefore(el, strip);
    } else if (groupList && groupList.parentElement === battleMain) {
      battleMain.insertBefore(el, groupList);
    } else {
      battleMain.prepend(el);
    }
    bannerEl = el;
    return el;
  }

  function dismissRestoredBanner() {
    if (typeof window !== "undefined") {
      window.__lessonRestoredFromSave = false;
    }
    lastBannerSig = "";
    syncBanner();
  }

  function syncBanner() {
    if (typeof LessonSession === "undefined" || typeof state === "undefined")
      return;
    const el = ensureBanner();
    if (!el) return;
    const active = LessonSession.isActive(state);
    const restored =
      typeof window !== "undefined" && !!window.__lessonRestoredFromSave;
    const mode = !active ? "preclass" : restored ? "restored" : "hidden";
    if (mode === lastBannerSig && el.dataset.mode === mode) return;
    lastBannerSig = mode;
    el.dataset.mode = mode;

    if (mode === "hidden") {
      el.hidden = true;
      return;
    }

    el.hidden = false;
    if (mode === "preclass") {
      el.innerHTML = `
        <div class="lesson-banner-lead">
          <span class="lesson-banner-dot" aria-hidden="true"></span>
          <span class="lesson-banner-text">课前准备中 · 点击下方 ▶ 开始上课，开启本节课积分与荣誉统计</span>
        </div>
        <div class="lesson-banner-actions">
          <button type="button" class="btn btn-sm btn-primary lesson-banner-start-btn" data-lesson-banner-start>
            ${PLAY_INLINE_SVG}<span>立即上课</span>
          </button>
        </div>
      `;
      el.querySelector("[data-lesson-banner-start]")?.addEventListener(
        "click",
        () => {
          if (typeof startClassSession === "function") startClassSession();
        },
      );
    } else {
      el.innerHTML = `
        <div class="lesson-banner-lead">
          <span class="lesson-banner-dot" aria-hidden="true"></span>
          <span class="lesson-banner-text">已恢复上次未下课的课堂存档 · 可继续上课，或点击「下课」查看单节荣誉</span>
        </div>
        <div class="lesson-banner-actions">
          <button type="button" class="lesson-banner-dismiss-btn" data-lesson-banner-dismiss aria-label="关闭恢复提示" title="关闭提示">×</button>
        </div>
      `;
      el.querySelector("[data-lesson-banner-dismiss]")?.addEventListener(
        "click",
        dismissRestoredBanner,
      );
    }
  }

  if (
    typeof window !== "undefined" &&
    typeof window.addEventListener === "function"
  ) {
    window.addEventListener("beforeunload", (event) => {
      if (
        typeof LessonSession !== "undefined" &&
        typeof state !== "undefined" &&
        LessonSession.isActive(state) &&
        !root.ClassroomSandbox?.isActive?.()
      ) {
        event.preventDefault();
        event.returnValue =
          "本节课尚未下课，确定强制关闭吗？当前课堂进度将保留至下次打开。";
      }
    });
    window.addEventListener("godpower:lesson-changed", () => {
      lastBannerSig = "";
      syncBanner();
    });
    window.addEventListener("godpower:active-save-changed", () => {
      lastBannerSig = "";
      syncBanner();
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", syncBanner, { once: true });
    } else {
      syncBanner();
    }
  }

  const api = Object.freeze({
    show,
    close,
    isOpen,
    syncBanner,
    dismissRestoredBanner,
  });

  root.LessonHonorUI = api;
  root.LessonHonorModal = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
