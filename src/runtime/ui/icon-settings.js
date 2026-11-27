const UI_ICON_TARGETS = [
  ["nav_welcome", "欢迎", '[data-view="welcome"]', "home"],
  ["nav_battle", "比赛", '[data-view="battle"]', "battle"],
  ["nav_history", "历史", '[data-view="history"]', "history"],
  ["nav_archives", "档案", '[data-view="archives"]', "archive"],
  ["nav_plugins", "玩法", '[data-view="gameplay"]', "gift"],
  ["nav_settings", "设置", '[data-view="settings"]', "settings"],
  ["dock_item", "全局道具抽取", 'button[onclick="globalItemDraw()"]', "gift"],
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
let pendingUiIconV26 = null;
let uiIconsCacheV26 = null;
function uiIconsV26(forceReload = false) {
  if (!forceReload && uiIconsCacheV26 !== null) return uiIconsCacheV26;
  uiIconsCacheV26 = STORAGE.getJSON("politics_ui_icons_v26", {}) || {};
  return uiIconsCacheV26;
}
function applyUiIconsV26() {
  const map = uiIconsV26(true);
  UI_ICON_TARGETS.forEach(([id, label, sel]) => {
    const el = document.querySelector(sel);
    if (!el) return;
    if (!el.dataset.v26Original) el.dataset.v26Original = el.innerHTML;
    const data = Reliability.safeImage(map[id]);
    let nextHtml = el.dataset.v26Original;
    if (data) {
      const template = document.createElement("template");
      template.innerHTML = el.dataset.v26Original;
      template.content.querySelector("svg,.custom-ui-icon")?.remove();
      const text = template.innerHTML.trim() || escapeHtml(label);
      nextHtml = `<img class="custom-ui-icon" src="${data}" alt=""> ${text}`;
    }
    if (el.innerHTML !== nextHtml) el.innerHTML = nextHtml;
    if (el.getAttribute("aria-label") !== label)
      el.setAttribute("aria-label", label);
  });
}

function chooseUiIconV26(id) {
  pendingUiIconV26 = id;
  const f = document.getElementById("uiIconInputV26");
  f.value = "";
  f.click();
}
function handleUiIconV26(e) {
  const f = e.target.files?.[0];
  if (!f || !pendingUiIconV26) return;
  normalizeItemIconFile(f, (data) => {
    const m = { ...uiIconsV26(true) };
    m[pendingUiIconV26] = data;
    STORAGE.setJSON("politics_ui_icons_v26", m);
    uiIconsCacheV26 = m;
    applyUiIconsV26();
    renderUiIconManagerV26();
  });
}
function resetUiIconV26(id) {
  const m = { ...uiIconsV26(true) };
  delete m[id];
  STORAGE.setJSON("politics_ui_icons_v26", m);
  uiIconsCacheV26 = m;
  applyUiIconsV26();
  renderUiIconManagerV26();
}
function renderUiIconManagerV26() {
  const box = document.getElementById("uiIconManagerV26");
  if (!box) return;
  const m = uiIconsV26();
  box.innerHTML = `<div class="icon-custom-grid">${UI_ICON_TARGETS.map(([id, label, , fallback]) => `<div class="icon-custom-card"><div class="icon-preview">${m[id] ? `<img src="${m[id]}">` : typeof GodpowerTheme !== "undefined" && GodpowerTheme.icon ? GodpowerTheme.icon(fallback) : fallback}</div><div style="flex:1"><b>${label}</b><div style="font-size:11px;color:var(--animal-text-color-muted-aa, #725d42)">支持 PNG / JPG / WebP</div></div><button class="btn btn-sm btn-primary" onclick="chooseUiIconV26('${id}')">上传</button>${m[id] ? `<button class="btn btn-sm" onclick="resetUiIconV26('${id}')">还原</button>` : ""}</div>`).join("")}</div>`;
}

/* 5. 重建设置页标签，真正做到互斥显示 */
