const UI_ICON_TARGETS = [
  ["nav_welcome", "欢迎", '[data-view="welcome"]', "home"],
  ["nav_battle", "比赛", '[data-view="battle"]', "battle"],
  ["nav_history", "历史", '[data-view="history"]', "history"],
  ["nav_archives", "档案", '[data-view="archives"]', "archive"],
  ["nav_plugins", "玩法", '[data-view="gameplay"]', "gift"],
  ["nav_ai", "顶部导航：AI 助手", '.nav-tab[data-view="ai"]', "spark"],
  ["nav_settings", "设置", '[data-view="settings"]', "settings"],
  [
    "dock_item",
    "全局道具抽取",
    '#btnDockItemDraw, button[onclick="globalItemDraw()"]',
    "gift",
  ],
  ["dock_hand", "举手办案处", 'button[onclick="openHandRaise()"]', "hand"],
  ["dock_picker", "点名抽签", 'button[onclick="openPickerModal()"]', "casino"],
  ["dock_about", "关于", 'button[onclick="openAbout()"]', "info"],
  [
    "dock_search",
    "人肉搜索（文明版）",
    'button[onclick="openMemberSearchModal()"]',
    "search",
  ],
  ["dock_undo", "撤销", 'button[onclick="undoLast()"]', "undo"],
  ["dock_lock", "上帝模式", 'button[onclick="toggleLock()"]', "lock"],
  ["dock_add", "增加小组", 'button[onclick="addGroup()"]', "add"],
  ["dock_zoomin", "放大", 'button[onclick="zoomIn()"]', "zoom_in"],
  ["dock_zoomout", "缩小", 'button[onclick="zoomOut()"]', "zoom_out"],
  ["dock_zoomreset", "复位缩放", 'button[onclick="zoomReset()"]', "restart"],
];
let pendingUiIcon = null;
let uiIconsCache = null;
function readUiIcons(forceReload = false) {
  if (!forceReload && uiIconsCache !== null) return uiIconsCache;
  uiIconsCache = STORAGE.getJSON("politics_ui_icons_v26", {}) || {};
  return uiIconsCache;
}
function applyUiIcons() {
  const map = readUiIcons(true);
  UI_ICON_TARGETS.forEach(([id, label, sel]) => {
    const el = document.querySelector(sel);
    if (!el) return;
    if (!el.dataset.uiIconOriginal) el.dataset.uiIconOriginal = el.innerHTML;
    const data = Reliability.safeImage(map[id]);
    let nextHtml = el.dataset.uiIconOriginal;
    if (data) {
      const template = document.createElement("template");
      template.innerHTML = el.dataset.uiIconOriginal;
      template.content.querySelector("svg,.custom-ui-icon")?.remove();
      const text = template.innerHTML.trim() || escapeHtml(label);
      nextHtml = `<img class="custom-ui-icon" src="${data}" alt=""> ${text}`;
    }
    if (el.innerHTML !== nextHtml) el.innerHTML = nextHtml;
    if (el.getAttribute("aria-label") !== label)
      el.setAttribute("aria-label", label);
  });
}

function chooseUiIcon(id) {
  pendingUiIcon = id;
  const f = document.getElementById("uiIconInput");
  f.value = "";
  f.click();
}
function handleUiIcon(e) {
  const f = e.target.files?.[0];
  if (!f || !pendingUiIcon) return;
  normalizeItemIconFile(f, (data) => {
    const m = { ...readUiIcons(true) };
    m[pendingUiIcon] = data;
    STORAGE.setJSON("politics_ui_icons_v26", m);
    uiIconsCache = m;
    applyUiIcons();
    renderUiIconManager();
  });
}
function resetUiIcon(id) {
  const m = { ...readUiIcons(true) };
  delete m[id];
  STORAGE.setJSON("politics_ui_icons_v26", m);
  uiIconsCache = m;
  applyUiIcons();
  renderUiIconManager();
}
function renderUiIconManager() {
  const box = document.getElementById("uiIconManager");
  if (!box) return;
  const m = readUiIcons();
  box.innerHTML = `<div class="icon-custom-grid">${UI_ICON_TARGETS.map(([id, label, , fallback]) => `<div class="icon-custom-card"><div class="icon-preview">${m[id] ? `<img src="${m[id]}">` : typeof GodpowerTheme !== "undefined" && GodpowerTheme.icon ? GodpowerTheme.icon(fallback) : fallback}</div><div style="flex:1"><b>${label}</b><div style="font-size:11px;color:var(--animal-text-color-muted-aa, #725d42)">支持 PNG / JPG / WebP</div></div><button class="btn btn-sm btn-primary" onclick="chooseUiIcon('${id}')">上传</button>${m[id] ? `<button class="btn btn-sm" onclick="resetUiIcon('${id}')">还原</button>` : ""}</div>`).join("")}</div>`;
}

/* 5. 重建设置页标签，真正做到互斥显示 */
