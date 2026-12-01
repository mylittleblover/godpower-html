function rebuildSettingsPanes() {
  const sc = document.querySelector("#view-settings .settings-scroll");
  if (
    sc &&
    !document.getElementById("legacySettingsTabBar") &&
    !document.getElementById("uiSettingsShell")
  ) {
    removeBgmEngineeringConsole();
    document.getElementById("itemSettingsTabBar")?.remove();
    document.getElementById("itemSettingsPane")?.remove();

    const original = [...sc.children];
    const panes = {
      function: document.createElement("div"),
      sound: document.createElement("div"),
      data: document.createElement("div"),
      items: document.createElement("div"),
    };
    Object.entries(panes).forEach(([k, p]) => {
      p.id = "settingsPane_" + k;
      p.className = "legacy-settings-pane";
    });
    let mode = "function";
    original.forEach((el) => {
      const txt = el.textContent || "";
      if (
        el.id === "bgmListContainer" ||
        el.id === "soundListContainer" ||
        el.id === "cfgSetSelector" ||
        txt.includes("主音量") ||
        txt.includes("曲目工程规范") ||
        txt.includes("选择要维护的音乐套数") ||
        txt.includes("当前套数音频槽位") ||
        txt.includes("基础操作与欢庆音效")
      )
        mode = "sound";
      if (txt.includes("安全与管理") || txt.includes("数据备份与恢复"))
        mode = "data";
      panes[mode].appendChild(el);
    });
    const tabs = document.createElement("div");
    tabs.id = "legacySettingsTabBar";
    tabs.className = "legacy-settings-tabs";
    tabs.innerHTML = `<button data-settings-pane="function" onclick="showSettingsTab('function')">⚙️ 功能设置</button><button data-settings-pane="sound" onclick="showSettingsTab('sound')">🔊 音效与音乐</button><button data-settings-pane="items" onclick="showSettingsTab('items')">🎁 道具与图标</button><button data-settings-pane="data" onclick="showSettingsTab('data')">💾 数据与管理</button>`;
    sc.append(tabs, panes.function, panes.sound, panes.items, panes.data);

    const md = (key) =>
      typeof GodpowerTheme !== "undefined" &&
      typeof GodpowerTheme.icon === "function"
        ? GodpowerTheme.icon(key)
        : "";
    const ui = document.createElement("div");
    ui.innerHTML = `<div class="setting-section-title">${md("palette")}<span>按钮图标自定义</span></div><div id="uiIconManager"></div>`;
    panes.function.appendChild(ui);
    const item = document.createElement("div");
    item.innerHTML = `<div class="setting-section-title">${md("gift")}<span>28 种道具百科与图标管理</span></div><div id="itemEncyclopediaList"></div>`;
    panes.items.appendChild(item);
    const fx = document.createElement("div");
    fx.innerHTML = `<div class="setting-section-title">${md("sound")}<span>道具系统音效</span></div><div id="itemFxSoundList"></div>`;
    panes.sound.appendChild(fx);
    const hidden = document.createElement("input");
    hidden.type = "file";
    hidden.accept = "image/*";
    hidden.id = "uiIconInput";
    hidden.style.display = "none";
    hidden.onchange = handleUiIcon;
    document.body.appendChild(hidden);
    showSettingsTab("function");
  }
  if (typeof installClearItemsSetting === "function") {
    installClearItemsSetting();
  }
  if (typeof installSfxVolumeSlider === "function") {
    installSfxVolumeSlider();
  }
}
function showSettingsTab(which) {
  if (document.getElementById("uiSettingsShell")) {
    DesktopUI.selectSettings(which);
  } else {
    document
      .querySelectorAll(".legacy-settings-pane")
      .forEach((p) =>
        p.classList.toggle("active", p.id === "settingsPane_" + which),
      );
    document
      .querySelectorAll("#legacySettingsTabBar button")
      .forEach((b) => b.classList.toggle("active", b.dataset.settingsPane === which));
    const sc = document.querySelector("#view-settings .settings-scroll");
    if (sc) sc.scrollTop = 0;
    if (which === "sound") {
      renderBgmSlotList();
      renderFxSlotList();
      renderItemFxSoundList();
    }
    if (which === "items") renderItemEncyclopedia();
    if (which === "function") {
      installCommunismModeSetting();
      if (typeof currentView === "string" && currentView === "settings") {
        renderUiIconManager();
      }
    }
  }
  if (which === "data") {
    if (typeof installClearItemsSetting === "function") {
      installClearItemsSetting();
    }
    if (typeof refreshDrawCooldownInfo === "function") {
      refreshDrawCooldownInfo();
    }
  }
  if (which === "sound") {
    if (typeof installSfxVolumeSlider === "function") {
      installSfxVolumeSlider();
    }
  }
}
/* 禁止旧版 installSettingsTabs 再把内容全部放出来 */
function installSettingsTabs() {
  rebuildSettingsPanes();
}
function showSettingsSection(which) {
  showSettingsTab(
    which === "sound"
      ? "sound"
      : which === "data"
        ? "data"
        : which === "items"
          ? "items"
          : "function",
  );
}

/* 设置页标题也同步去掉“工程台” */
window.addEventListener("DOMContentLoaded", () => {
  const sub = document.querySelector("#view-settings .fullview-sub");
  if (sub) sub.textContent = "功能、音效与音乐、道具图标、学生名单及数据管理。";
  rebuildSettingsPanes();
  applyUiIcons();
});

/* ===== iOS / 手机浏览器 visualViewport 自适应 ===== */
let lastVisualViewportHeight = -1;
function syncVisualViewport() {
  const h =
    (window.visualViewport && window.visualViewport.height) ||
    window.innerHeight;
  if (h === lastVisualViewportHeight) return;
  lastVisualViewportHeight = h;
  document.documentElement.style.setProperty("--vvh", h + "px");
}
syncVisualViewport();
window.addEventListener("resize", syncVisualViewport, { passive: true });
window.addEventListener(
  "orientationchange",
  () => setTimeout(syncVisualViewport, 80),
  { passive: true },
);
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", syncVisualViewport, {
    passive: true,
  });
  window.visualViewport.addEventListener("scroll", syncVisualViewport, {
    passive: true,
  });
}

/* ===== 持久化修复与非浏览器原生警告窗 ===== */

/* normalizeGroup 在旧版启动时会把 inventory/itemEffect/itemStats/booShield 丢掉。
   已在 normalizeGroup 本体中保留它们；这里再做一次启动后的规范化并立即回写。 */
