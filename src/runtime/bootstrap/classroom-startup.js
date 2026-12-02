window.addEventListener("DOMContentLoaded", () => {
  if (state.zoomLevel !== 1.0) {
    document.body.style.zoom = state.zoomLevel;
  }
  initResizerDrag();
  renderAll();
  startWelcomeClock();

  // ===== 滑动解锁入场与音频启动 =====
  // 欢迎弹窗已被独立的 SVG 入场动画替代；首次解锁手势由 WelcomeDashboard 处理。

  function isIntroUnlockPending() {
    const intro = document.getElementById("gpIntro");
    return (
      window.__gpIntroUnlocked === false ||
      document.body.classList.contains("gp-intro-active") ||
      Boolean(intro && !intro.hidden && !intro.classList.contains("departing"))
    );
  }

  window.hideAudioHint = () => {
    const bar = document.getElementById("audioHintBar");
    if (bar) bar.style.display = "none";
  };
  window.tryAutoResumeAndPlay = () => {
    if (isIntroUnlockPending()) return;
    getAudioContext()
      .then(() => {
        if (isIntroUnlockPending()) return;
        if (
          audioCtx &&
          audioCtx.state === "running" &&
          menuCfg.enabled &&
          bgmEngine.state === "IDLE" &&
          !menuBgm.active &&
          currentView !== "battle"
        ) {
          menuStartOrSwitch(getMenuTrackKeyForView(currentView));
          hideAudioHint();
        }
        if (canPreloadMenuAudio()) scheduleNextMenuPreload(1500);
      })
      .catch(() => {});
  };
  // 滑动解锁后启动重试兜底：每秒尝试恢复，连续 3 次失败（约 3 秒）显示提示条；页面隐藏或重播开屏时暂停轮询
  let autoPlayRetries = 0;
  let resumeRetryTimer = null;
  let resumeRetryWanted = false;
  function stopResumeRetryTimer() {
    if (resumeRetryTimer) {
      clearInterval(resumeRetryTimer);
      resumeRetryTimer = null;
    }
  }
  function runResumeRetryTick() {
    if (document.hidden || isIntroUnlockPending()) {
      stopResumeRetryTimer();
      return;
    }
    if (audioCtx && audioCtx.state === "running") {
      resumeRetryWanted = false;
      stopResumeRetryTimer();
      hideAudioHint();
      return;
    }
    autoPlayRetries++;
    if (autoPlayRetries === 3) {
      const bar = document.getElementById("audioHintBar");
      if (bar && currentView !== "battle") bar.style.display = "block";
    }
    if (autoPlayRetries > 30) {
      resumeRetryWanted = false;
      stopResumeRetryTimer();
      return;
    }
    tryAutoResumeAndPlay();
  }
  window.startResumeRetry = () => {
    if (isIntroUnlockPending()) return;
    resumeRetryWanted = true;
    if (document.hidden || resumeRetryTimer) return;
    resumeRetryTimer = setInterval(runResumeRetryTick, 1000);
  };
  function canPreloadMenuAudio() {
    return (
      menuCfg.enabled &&
      !document.hidden &&
      !isIntroUnlockPending() &&
      typeof db !== "undefined" &&
      !!db &&
      typeof currentView !== "undefined" &&
      currentView !== "battle" &&
      typeof bgmEngine !== "undefined" &&
      bgmEngine.state === "IDLE" &&
      !!audioCtx
    );
  }
  let menuPreloadScheduled = false;
  let menuPreloadIndex = 0;
  let menuPreloadQueue = null;
  function buildMenuPreloadQueue() {
    if (typeof MENU_TRACK_KEYS === "undefined") return [];
    const primary =
      typeof getWelcomeTrackKey === "function"
        ? getWelcomeTrackKey()
        : MENU_TRACK_KEYS[0];
    const currentTrack =
      typeof getMenuTrackKeyForView === "function" &&
      typeof currentView !== "undefined"
        ? getMenuTrackKeyForView(currentView)
        : primary;
    const ordered = [];
    for (const key of [currentTrack, primary, ...MENU_TRACK_KEYS]) {
      if (key && MENU_TRACK_KEYS.includes(key) && !ordered.includes(key))
        ordered.push(key);
    }
    return ordered;
  }
  function scheduleNextMenuPreload(timeout = 2000) {
    if (menuPreloadScheduled || !menuCfg.enabled || isIntroUnlockPending())
      return;
    if (!menuPreloadQueue) menuPreloadQueue = buildMenuPreloadQueue();
    while (
      menuPreloadIndex < menuPreloadQueue.length &&
      menuBgm.buffers[menuPreloadQueue[menuPreloadIndex]]
    ) {
      menuPreloadIndex++;
    }
    if (menuPreloadIndex >= menuPreloadQueue.length) return;
    menuPreloadScheduled = true;
    scheduleIdleTask(async () => {
      menuPreloadScheduled = false;
      if (!canPreloadMenuAudio()) return;
      const key = menuPreloadQueue[menuPreloadIndex];
      if (!key) return;
      try {
        await menuLoadBuffer(key);
        if (canPreloadMenuAudio()) menuPreloadIndex++;
      } catch (_) {}
      if (canPreloadMenuAudio() && menuPreloadIndex < menuPreloadQueue.length) {
        scheduleNextMenuPreload(2500);
      }
    }, timeout);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopResumeRetryTimer();
    } else {
      if (resumeRetryWanted && !resumeRetryTimer && !isIntroUnlockPending()) {
        if (audioCtx && audioCtx.state === "running") {
          resumeRetryWanted = false;
          hideAudioHint();
        } else if (autoPlayRetries <= 30) {
          resumeRetryTimer = setInterval(runResumeRetryTick, 1000);
        }
      }
      if (canPreloadMenuAudio()) scheduleNextMenuPreload(2000);
    }
  });
  window.closeWelcomeModal = () => {
    const m = document.getElementById("welcomeModal");
    if (m) hideClassroomWindow(m);
    hideAudioHint();
    if (isIntroUnlockPending()) return;
    startResumeRetry();
    tryAutoResumeAndPlay();
  };

  initDB().then(() => {
    scheduleIdleTask(() => {
      Promise.resolve(preloadInitialAudio()).finally(() => {
        // 仅在开屏已解锁、非隐藏且非比赛页时，逐轨预解码用户已上传的菜单配乐
        if (canPreloadMenuAudio()) scheduleNextMenuPreload(1200);
      });
    }, 800);
  });
});

/* ================= 道具系统================= */
