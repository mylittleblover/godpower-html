/* Animal Island Motion Orchestrator
   Coordinates shared sliding tab gliders, directional view choreography,
   non-uniform shrinking-gap waves (total <= 280ms), smooth numeric KPI roll,
   and interruptible score-capsule feedback. Zero layout animation. */
(function installMotionOrchestrator(root) {
  "use strict";

  const VIEW_ORDER = Object.freeze([
    "welcome",
    "battle",
    "gameplay",
    "history",
    "archives",
    "ai",
    "settings",
  ]);

  // Organic shrinking-gap stagger offsets (choreograph skill: never uniform metronome)
  const WAVE_DELAYS = Object.freeze([0, 26, 48, 66, 82, 96, 108, 118]);

  const activeAnimations = new Set();
  let lastViewName = "welcome";
  let navGliderEl = null;
  let sidebarGliderEl = null;
  let scoreObserver = null;
  let installed = false;

  function motionTier() {
    const prefs =
      typeof DesktopUI !== "undefined" && DesktopUI.getPreferences
        ? DesktopUI.getPreferences()
        : { motion: "full", pageMotion: true, systemMotion: true, speed: 1 };
    if (prefs.motion === "off" || prefs.pageMotion === false) return "off";
    if (
      prefs.systemMotion &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return "reduced";
    }
    return prefs.motion === "simple" ? "simple" : "full";
  }

  function speedFactor() {
    const prefs =
      typeof DesktopUI !== "undefined" && DesktopUI.getPreferences
        ? DesktopUI.getPreferences()
        : null;
    const sp = Number(prefs?.speed);
    return Number.isFinite(sp) && sp > 0.25 ? sp : 1;
  }

  function cancelTracked() {
    for (const anim of activeAnimations) {
      try {
        anim.cancel();
      } catch (_) {}
    }
    activeAnimations.clear();
  }

  function trackAnimate(el, frames, opts) {
    if (!el || typeof el.animate !== "function") return null;
    try {
      const anim = el.animate(frames, opts);
      activeAnimations.add(anim);
      const clean = () => activeAnimations.delete(anim);
      anim.finished.then(clean, clean);
      return anim;
    } catch (_) {
      return null;
    }
  }

  // ---------- 1. Shared Sliding Glider for Top Navigation ----------
  function ensureNavGlider() {
    const container = document.querySelector(".nav-tabs");
    if (!container) return null;
    if (!navGliderEl || !navGliderEl.isConnected) {
      navGliderEl = document.createElement("span");
      navGliderEl.className = "gp-sliding-glider";
      navGliderEl.setAttribute("aria-hidden", "true");
      container.prepend(navGliderEl);
      container.classList.add("has-glider");
    }
    return { container, glider: navGliderEl };
  }

  function syncNavGlider({ immediate = false } = {}) {
    const found = ensureNavGlider();
    if (!found) return;
    const { container, glider } = found;
    const activeTab = container.querySelector(".nav-tab.active");
    if (!activeTab) {
      glider.classList.remove("is-ready");
      return;
    }
    const cRect = container.getBoundingClientRect();
    const tRect = activeTab.getBoundingClientRect();
    if (tRect.width < 2 || tRect.height < 2) return;
    const x = tRect.left - cRect.left - container.clientLeft + container.scrollLeft;
    const y = tRect.top - cRect.top - container.clientTop + container.scrollTop;
    const tier = motionTier();
    if (immediate || tier === "off" || tier === "reduced") {
      glider.style.transition = "none";
      glider.style.width = `${tRect.width}px`;
      glider.style.height = `${tRect.height}px`;
      glider.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      glider.classList.add("is-ready");
      void glider.offsetWidth;
      glider.style.removeProperty("transition");
      return;
    }
    glider.style.width = `${tRect.width}px`;
    glider.style.height = `${tRect.height}px`;
    glider.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    glider.classList.add("is-ready");
  }

  // ---------- 2. Shared Sliding Glider for Settings Sidebar ----------
  function ensureSidebarGlider() {
    const nav = document.querySelector(".ui-settings-nav");
    if (!nav) return null;
    if (!sidebarGliderEl || !sidebarGliderEl.isConnected) {
      sidebarGliderEl = document.createElement("span");
      sidebarGliderEl.className = "gp-sidebar-glider";
      sidebarGliderEl.setAttribute("aria-hidden", "true");
      nav.prepend(sidebarGliderEl);
      nav.classList.add("has-glider");
    }
    return { nav, glider: sidebarGliderEl };
  }

  function syncSidebarGlider({ immediate = false } = {}) {
    const found = ensureSidebarGlider();
    if (!found) return;
    const { nav, glider } = found;
    const activeBtn =
      nav.querySelector('button[data-category][aria-current="true"]') ||
      nav.querySelector("button[data-category].active");
    if (!activeBtn || activeBtn.hidden) {
      glider.classList.remove("is-ready");
      return;
    }
    const nRect = nav.getBoundingClientRect();
    const bRect = activeBtn.getBoundingClientRect();
    if (bRect.width < 2 || bRect.height < 2) return;
    const x = bRect.left - nRect.left - nav.clientLeft + nav.scrollLeft;
    const y = bRect.top - nRect.top - nav.clientTop + nav.scrollTop;
    const tier = motionTier();
    if (immediate || tier === "off" || tier === "reduced") {
      glider.style.transition = "none";
      glider.style.width = `${bRect.width}px`;
      glider.style.height = `${bRect.height}px`;
      glider.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      glider.classList.add("is-ready");
      void glider.offsetWidth;
      glider.style.removeProperty("transition");
      return;
    }
    glider.style.width = `${bRect.width}px`;
    glider.style.height = `${bRect.height}px`;
    glider.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    glider.classList.add("is-ready");
  }

  // ---------- 3. Directional View Swap & Organic Wave Choreography ----------
  function collectWaveTargets(viewName, viewEl) {
    if (!viewEl) return { lead: null, items: [] };
    switch (viewName) {
      case "welcome":
        return {
          lead: null,
          items: [...viewEl.querySelectorAll(".gp-home-card, .home-card")].slice(0, 8),
        };
      case "battle":
        return {
          lead: viewEl.querySelector(".lesson-banner, .random-event-strip"),
          items: [...viewEl.querySelectorAll("#groupList .group-row-card")].slice(0, 8),
        };
      case "gameplay":
        return {
          lead: viewEl.querySelector(".gp-page-header"),
          items: [
            ...viewEl.querySelectorAll(
              ".gameplay-section:not([hidden]) .gameplay-step-card, .gameplay-section:not([hidden]) .gameplay-item-card, .gameplay-section:not([hidden]) .gameplay-event-card, .gameplay-section:not([hidden]) .gameplay-mode-card",
            ),
          ].slice(0, 8),
        };
      case "history":
        return {
          lead: viewEl.querySelector(".gp-page-header"),
          items: [...viewEl.querySelectorAll("#historyListView > *")].slice(0, 8),
        };
      case "archives":
        return {
          lead: viewEl.querySelector(".gp-page-header"),
          items: [
            ...viewEl.querySelectorAll(
              "#archiveClassStats .ui-panel, .ui-archive-card, .ach-card",
            ),
          ].slice(0, 8),
        };
      case "ai":
        return {
          lead: viewEl.querySelector(".ai-page-header, .gp-page-header"),
          items: [...viewEl.querySelectorAll(".ai-sidebar, .ai-chat-main")].slice(0, 4),
        };
      case "settings":
        return {
          lead: viewEl.querySelector(".ui-settings-category:not([hidden]) .ui-settings-title"),
          items: [
            ...viewEl.querySelectorAll(
              ".ui-settings-category:not([hidden]) .ui-settings-group, .ui-settings-category:not([hidden]) .ui-settings-disclosure",
            ),
          ].slice(0, 6),
        };
      default:
        return { lead: null, items: [] };
    }
  }

  function animateWave(items, { dx = 0, dy = 10, duration = 230 } = {}) {
    const tier = motionTier();
    if (tier === "off" || !items.length) return;
    const sp = speedFactor();
    const dur = Math.round((tier === "simple" ? duration * 0.68 : duration) / sp);
    const easing = "cubic-bezier(0.23, 1, 0.32, 1)";
    items.forEach((el, idx) => {
      if (!el || el.hidden) return;
      const delay =
        tier === "reduced"
          ? 0
          : Math.round(
              (WAVE_DELAYS[Math.min(idx, WAVE_DELAYS.length - 1)] || 0) / sp,
            );
      const frames =
        tier === "reduced"
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              {
                opacity: 0,
                transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.985)`,
              },
              {
                opacity: 1,
                transform: "translate3d(0, 0, 0) scale(1)",
              },
            ];
      trackAnimate(el, frames, {
        duration: dur,
        delay,
        easing,
        fill: "backwards",
      });
    });
  }

  function onViewChange(viewName) {
    const prevIdx = VIEW_ORDER.indexOf(lastViewName);
    const nextIdx = VIEW_ORDER.indexOf(viewName);
    const dir = prevIdx >= 0 && nextIdx >= 0 && nextIdx < prevIdx ? -1 : 1;
    lastViewName = viewName;

    requestAnimationFrame(() => {
      syncNavGlider();
      if (viewName === "settings") syncSidebarGlider({ immediate: true });
    });

    const tier = motionTier();
    if (tier === "off") return;
    cancelTracked();

    const viewEl = document.getElementById("view-" + viewName);
    if (!viewEl) return;

    const sp = speedFactor();
    const { lead, items } = collectWaveTargets(viewName, viewEl);

    // One entrance per container: lead glides subtly with reading direction,
    // support items follow in a brisk organic shrinking-gap wave (total <= 280ms).
    if (lead) {
      const leadFrames =
        tier === "reduced"
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              {
                opacity: 0,
                transform: `translate3d(${dir * 12}px, 4px, 0)`,
              },
              { opacity: 1, transform: "translate3d(0, 0, 0)" },
            ];
      trackAnimate(lead, leadFrames, {
        duration: Math.round((tier === "simple" ? 160 : 240) / sp),
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        fill: "backwards",
      });
    }

    if (items.length) {
      animateWave(items, {
        dx: dir * 8,
        dy: 8,
        duration: 230,
      });
    }

    // Bottom media-player dock glides up softly when entering battle
    if (viewName === "battle") {
      const dock = document.querySelector(".bottom-dock");
      if (dock && !dock.hidden) {
        const dockFrames =
          tier === "reduced"
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [
                { opacity: 0, transform: "translate3d(0, 14px, 0)" },
                { opacity: 1, transform: "translate3d(0, 0, 0)" },
              ];
        trackAnimate(dock, dockFrames, {
          duration: Math.round((tier === "simple" ? 150 : 250) / sp),
          easing: "cubic-bezier(0.32, 0.72, 0, 1)",
          fill: "backwards",
        });
      }
    }
  }

  function onSettingsCategoryChange(categoryId, { silent = false } = {}) {
    requestAnimationFrame(() => syncSidebarGlider({ immediate: silent }));
    if (silent) return;
    const tier = motionTier();
    if (tier === "off") return;
    const panel = document.querySelector(
      `[data-category-panel="${categoryId}"]:not([hidden])`,
    );
    if (!panel) return;
    const sp = speedFactor();
    const frames =
      tier === "reduced"
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: "translate3d(0, 8px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ];
    trackAnimate(panel, frames, {
      duration: Math.round((tier === "simple" ? 130 : 200) / sp),
      easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      fill: "backwards",
    });
  }

  // ---------- 4. Score Capsule Tactile Bump on Live Value Change ----------
  function installScoreBumpObserver() {
    if (scoreObserver || typeof MutationObserver !== "function") return;
    const grid = document.getElementById("groupList");
    if (!grid) return;
    scoreObserver = new MutationObserver((mutations) => {
      if (motionTier() === "off") return;
      for (const m of mutations) {
        const target =
          m.target?.nodeType === 3 ? m.target.parentElement : m.target;
        const cap = target?.closest?.(".score-capsule");
        if (!cap) continue;
        cap.classList.remove("gp-score-bump");
        void cap.offsetWidth;
        cap.classList.add("gp-score-bump");
      }
    });
    scoreObserver.observe(grid, {
      subtree: true,
      characterData: true,
      childList: false,
    });
  }

  // ---------- 5. Smooth Numeric Roll Helper for KPI / Ceremony Scores ----------
  function rollNumber(el, targetValue, { suffix = "", duration = 420 } = {}) {
    if (!el) return;
    const end = Number(targetValue);
    if (!Number.isFinite(end)) return;
    const tier = motionTier();
    if (tier === "off" || tier === "reduced" || typeof requestAnimationFrame !== "function") {
      el.textContent = `${Math.round(end)}${suffix}`;
      return;
    }
    const startVal = parseInt(String(el.textContent || "0").replace(/[^\d-]/g, ""), 10) || 0;
    if (startVal === end) {
      el.textContent = `${Math.round(end)}${suffix}`;
      return;
    }
    const t0 = performance.now();
    const dur = Math.round(duration / speedFactor());
    const step = (now) => {
      const p = Math.min(1, (now - t0) / Math.max(1, dur));
      const ease = 1 - Math.pow(1 - p, 3);
      const val = Math.round(startVal + (end - startVal) * ease);
      el.textContent = `${val}${suffix}`;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function install() {
    if (installed || typeof document === "undefined") return;
    installed = true;
    const boot = () => {
      syncNavGlider({ immediate: true });
      installScoreBumpObserver();
    };
    requestAnimationFrame(boot);
    setTimeout(boot, 260);

    let resizeTimer = null;
    window.addEventListener(
      "resize",
      () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          syncNavGlider({ immediate: true });
          syncSidebarGlider({ immediate: true });
        }, 80);
      },
      { passive: true },
    );

    // Sync gliders when theme or gameplay/archives sub-tabs switch
    window.addEventListener("godpower:theme", () => {
      requestAnimationFrame(() => {
        syncNavGlider({ immediate: true });
        syncSidebarGlider({ immediate: true });
      });
    });

    document.addEventListener("click", (ev) => {
      const gpTab = ev.target?.closest?.(".gameplay-tab-btn, .archive-tab-btn");
      if (!gpTab) return;
      requestAnimationFrame(() => {
        const activeView = document.querySelector(".view.active");
        if (!activeView) return;
        const vName = activeView.id.replace(/^view-/, "");
        const { items } = collectWaveTargets(vName, activeView);
        if (items.length) animateWave(items, { dx: 0, dy: 8, duration: 200 });
      });
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", install, { once: true });
    } else {
      install();
    }
  }

  root.MotionOrchestrator = Object.freeze({
    onViewChange,
    onSettingsCategoryChange,
    syncNavGlider,
    syncSidebarGlider,
    animateWave,
    rollNumber,
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
