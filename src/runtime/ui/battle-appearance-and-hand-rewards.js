/* 唯一主题入口。 */
function applyAnimalIslandBodyClass() {
  document.body.classList.add("animal-island");
  document.body.classList.remove("modern-flat");
}

function rankOfGroup(id) {
  const r = ranking();
  const i = r.findIndex((g) => g.id === id);
  return i >= 0 ? i + 1 : null;
}

/* 在 卡片的固定布局上补充实时排名，不增加卡片总体高度。 */

/* About 里的“道具百科”与设置里的图标管理彻底分离：只保留左图右文的百科结构。 */


/* Compatibility entry points delegate to the shared card flow. */
function updateHandScoreCompat() { globalThis.HandFlowView?.render(); }
function renderHandRewardControlsCompat() { globalThis.HandFlowView?.render(); }
function handUsePrimary() { return globalThis.HandFlowView?.reward("use"); }

/* 页面加载完成后启用 Animal Island 主题。 */
window.addEventListener("DOMContentLoaded", () =>
  setTimeout(() => {
    applyAnimalIslandBodyClass();
    try {
      renderGrid();
    } catch (e) {}
  }, 320),
);
