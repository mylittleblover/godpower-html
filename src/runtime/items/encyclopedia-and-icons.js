function openItemEncyclopedia() {
  openAbout();
  renderAbout("items");
}
/* 百科重绘：圆底图标永远固定尺寸，右侧承载文字信息。 */
function renderItemEncyclopedia() {
  ensureClassroomExtendedState();
  const box = document.getElementById("itemEncyclopediaList");
  if (!box || (typeof currentView === "string" && currentView !== "settings"))
    return;
  box.innerHTML = `<div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:9px">
    <button class="btn btn-primary btn-sm" onclick="exportItemIconPack()">导出图标包</button>
    <button class="btn btn-primary btn-sm" onclick="document.getElementById('itemPackInput').click()">导入图标包</button>
    <button class="btn btn-sm" onclick="resetAllItemIcons()">恢复全部默认图标</button>
  </div><div class="item-ency-grid">${ITEM_KEYS.map((k) => {
    const d = ITEM_DEFS[k];
    return `<div class="item-encyclopedia-card">
    <div class="item-encyclopedia-icon-disc">${itemVisual(k, "item-encyclopedia-img")}</div>
    <div class="item-encyclopedia-info"><div class="item-encyclopedia-name">${escapeHtml(d.name)}</div><div class="item-encyclopedia-desc">${escapeHtml(d.desc)}</div></div>
    <div class="item-encyclopedia-actions"><button class="btn btn-sm btn-primary" onclick="chooseItemIcon('${k}')">上传图片</button><button class="btn btn-sm" onclick="resetItemIcon('${k}')">恢复默认</button></div>
  </div>`;
  }).join("")}</div>`;
}
function chooseItemIcon(k) {
  pendingItemIconKey = k;
  document.getElementById("itemIconInput").value = "";
  document.getElementById("itemIconInput").click();
}
function handleItemIconUpload(e) {
  const f = e.target.files?.[0];
  if (!f || !pendingItemIconKey) return;
  normalizeItemIconFile(f, (data) => {
    ensureClassroomExtendedState();
    state.itemGlobal.customIcons[pendingItemIconKey] = data;
    STORAGE.setJSON("politics_item_icons", state.itemGlobal.customIcons);
    saveState();
    renderItemEncyclopedia();
    renderAll();
    showToast("道具图片已自动适配为统一图标尺寸");
  });
}
function resetItemIcon(k) {
  ensureClassroomExtendedState();
  delete state.itemGlobal.customIcons[k];
  STORAGE.setJSON("politics_item_icons", state.itemGlobal.customIcons);
  saveState();
  renderItemEncyclopedia();
  renderAll();
}
function resetAllItemIcons() {
  ensureClassroomExtendedState();
  state.itemGlobal.customIcons = {};
  STORAGE.setJSON("politics_item_icons", {});
  saveState();
  renderItemEncyclopedia();
  renderAll();
}
function exportItemIconPack() {
  ensureClassroomExtendedState();
  const blob = new Blob(
    [
      JSON.stringify(
        { version: 1, icons: state.itemGlobal.customIcons },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "道具图标包.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importItemIconPack(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const x = JSON.parse(rd.result);
      ensureClassroomExtendedState();
      state.itemGlobal.customIcons = {
        ...state.itemGlobal.customIcons,
        ...(x.icons || {}),
      };
      STORAGE.setJSON("politics_item_icons", state.itemGlobal.customIcons);
      saveState();
      renderItemEncyclopedia();
      renderAll();
      showToast("道具图标包已导入");
    } catch {
      themeAlert("图标包格式无效");
    }
  };
  rd.readAsText(f);
}

/* 设置页三分区：保留原工程台，只重新组织入口 */
