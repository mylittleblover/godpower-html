/* UI controls and persistent status ribbon for Full-App Sandbox Mode. */
(function installSandboxUI(root) {
  "use strict";

  const E =
    typeof GodpowerUIModel !== "undefined"
      ? GodpowerUIModel.escapeHtml
      : (v) => String(v ?? "");

  function ic(name) {
    return typeof GodpowerTheme !== "undefined" &&
      typeof GodpowerTheme.icon === "function"
      ? GodpowerTheme.icon(name)
      : "";
  }

  let ribbon = null;
  let topBtn = null;
  let welcomeBtn = null;
  let settingsBtn = null;

  function ensureRibbon() {
    if (ribbon?.isConnected) return ribbon;
    ribbon = document.createElement("div");
    ribbon.id = "sandboxModeRibbon";
    ribbon.className = "sandbox-ribbon";
    ribbon.setAttribute("role", "region");
    ribbon.setAttribute("aria-label", "沙盒模式状态栏");
    ribbon.hidden = true;
    ribbon.innerHTML = `
      <div class="sandbox-ribbon-inner">
        <div class="sandbox-ribbon-copy">
          <span class="sandbox-ribbon-badge">${ic("spark")}<span>沙盒模式</span></span>
          <strong data-sandbox-source>基于当前存档试玩</strong>
          <span class="sandbox-ribbon-note">已全面沿用当前存档与设置 · 随意游玩，绝不污染主存档，退出即销毁</span>
        </div>
        <div class="sandbox-ribbon-actions">
          <button type="button" class="btn btn-sm sandbox-reset-btn" data-sandbox-reset>${ic("restart")}<span>重置沙盒</span></button>
          <button type="button" class="btn btn-sm btn-warning sandbox-exit-btn" data-sandbox-exit>${ic("close")}<span>退出并销毁沙盒</span></button>
        </div>
      </div>
    `;
    ribbon
      .querySelector("[data-sandbox-reset]")
      ?.addEventListener("click", async () => {
        const ok =
          typeof themeConfirm === "function"
            ? await themeConfirm(
                "将沙盒恢复到刚进入时的存档初始状态？沙盒内的分数和道具变化将被清空。",
                { title: "重置沙盒", confirmText: "立即重置" },
              )
            : true;
        if (ok) await root.ClassroomSandbox?.reset();
      });
    ribbon
      .querySelector("[data-sandbox-exit]")
      ?.addEventListener("click", async () => {
        await root.ClassroomSandbox?.exit();
      });
    const nav = document.querySelector(".app-topnav");
    if (nav && nav.parentElement) nav.insertAdjacentElement("afterend", ribbon);
    else document.body.prepend(ribbon);
    return ribbon;
  }

  function ensureTopbarButton() {
    if (topBtn?.isConnected) return topBtn;
    const header = document.querySelector(".header-banner.app-topnav");
    if (!header) return null;
    topBtn = document.createElement("button");
    topBtn.type = "button";
    topBtn.id = "btnTopSandbox";
    topBtn.className = "sandbox-top-btn";
    topBtn.setAttribute(
      "title",
      "进入沙盒模式：完整克隆当前存档随意试玩，不污染主存档，退出即销毁",
    );
    topBtn.addEventListener("click", async () => {
      if (root.ClassroomSandbox?.isActive?.()) {
        await root.ClassroomSandbox.exit();
      } else {
        await root.ClassroomSandbox?.enter({ switchToBattle: false });
      }
    });
    const stats = document.getElementById("topHeaderStats");
    let cluster = header.querySelector(".sandbox-header-cluster");
    if (!cluster) {
      cluster = document.createElement("div");
      cluster.className = "sandbox-header-cluster";
      if (stats && stats.parentElement === header) {
        header.insertBefore(cluster, stats);
        cluster.append(stats);
      } else {
        header.append(cluster);
      }
    }
    cluster.append(topBtn);
    return topBtn;
  }

  function ensureWelcomeButton() {
    if (welcomeBtn?.isConnected) return welcomeBtn;
    const actions = document.querySelector("#view-welcome .gp-actions");
    if (!actions) return null;
    welcomeBtn = document.createElement("button");
    welcomeBtn.type = "button";
    welcomeBtn.id = "gpEnterSandbox";
    welcomeBtn.className = "gp-button-sandbox";
    welcomeBtn.innerHTML = `${ic("spark")}<span>沙盒试玩</span>`;
    welcomeBtn.setAttribute(
      "title",
      "复制当前存档进入沙盒自由试玩，绝不影响正式存档，退出自动销毁",
    );
    welcomeBtn.addEventListener("click", async () => {
      if (root.ClassroomSandbox?.isActive?.()) {
        if (typeof switchView === "function") switchView("battle");
      } else {
        await root.ClassroomSandbox?.enter({ switchToBattle: true });
      }
    });
    const replayBtn = document.getElementById("gpReplayIntro");
    if (replayBtn && replayBtn.parentElement === actions) {
      actions.insertBefore(welcomeBtn, replayBtn);
    } else {
      actions.append(welcomeBtn);
    }
    return welcomeBtn;
  }

  function sync() {
    const isActive = !!root.ClassroomSandbox?.isActive?.();
    const sourceName = root.ClassroomSandbox?.sourceSaveName?.() || "当前课堂";

    const bar = ensureRibbon();
    if (bar) {
      bar.hidden = !isActive;
      const label = bar.querySelector("[data-sandbox-source]");
      if (label) label.textContent = `沙盒副本 · ${sourceName}`;
    }

    const top = ensureTopbarButton();
    if (top) {
      top.dataset.active = String(isActive);
      top.setAttribute("aria-pressed", String(isActive));
      top.innerHTML = isActive
        ? `${ic("close")}<span>退出沙盒</span>`
        : `${ic("spark")}<span>沙盒模式</span>`;
    }

    const hero = ensureWelcomeButton();
    if (hero) {
      hero.dataset.active = String(isActive);
      hero.innerHTML = isActive
        ? `${ic("battle")}<span>返回沙盒赛场</span>`
        : `${ic("spark")}<span>沙盒试玩</span>`;
    }

    settingsBtn = document.getElementById("uiSettingsSandboxBtn");
    if (settingsBtn) {
      settingsBtn.dataset.active = String(isActive);
      settingsBtn.innerHTML = isActive
        ? `${ic("close")}<span>退出并销毁沙盒</span>`
        : `${ic("spark")}<span>进入沙盒体验</span>`;
    }
  }

  async function confirmEnter({ switchToBattle = true } = {}) {
    if (root.ClassroomSandbox?.isActive?.()) {
      if (switchToBattle && typeof switchView === "function")
        switchView("battle");
      return true;
    }
    return Boolean(await root.ClassroomSandbox?.enter?.({ switchToBattle }));
  }

  async function confirmExit() {
    if (!root.ClassroomSandbox?.isActive?.()) return true;
    return Boolean(await root.ClassroomSandbox?.exit?.());
  }

  function boot() {
    ensureRibbon();
    ensureTopbarButton();
    ensureWelcomeButton();
    sync();
  }

  root.addEventListener("godpower:sandbox-changed", sync);
  root.addEventListener("godpower:theme", () => {
    if (ribbon?.isConnected) {
      ribbon.remove();
      ribbon = null;
    }
    if (topBtn?.isConnected) {
      topBtn.remove();
      topBtn = null;
    }
    if (welcomeBtn?.isConnected) {
      welcomeBtn.remove();
      welcomeBtn = null;
    }
    sync();
  });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  root.SandboxUI = Object.freeze({
    sync,
    boot,
    confirmEnter,
    confirmExit,
  });
})(globalThis);
