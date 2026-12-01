/* ===== ：编号、卡片信息层级、动态排序、百科修复 ===== */
let forceRankSort = false;
let itemSortBusy = false;
let skipNextReorderAnimation = false;
let suppressReorderAnimation = false;
const CARD_REORDER_MS = 750;
const CARD_REORDER_SETTLE_MS = 790;

function ensureGroupNumbers(save = false) {
  const used = new Set();
  let maxNo = 0,
    changed = false;
  state.groups.forEach((g) => {
    let n = Number.parseInt(g.groupNo, 10);
    if (Number.isFinite(n) && n > 0 && !used.has(n)) {
      g.groupNo = n;
      used.add(n);
      maxNo = Math.max(maxNo, n);
    } else g.groupNo = null;
  });
  state.groups.forEach((g) => {
    if (g.groupNo != null) return;
    do {
      maxNo++;
    } while (used.has(maxNo));
    g.groupNo = maxNo;
    used.add(maxNo);
    changed = true;
  });
  if (changed && save) {
    try {
      saveState();
    } catch (e) {}
  }
  return changed;
}
function groupNoText(g) {
  const n = Math.max(1, Number.parseInt(g?.groupNo, 10) || 1);
  return String(n).padStart(2, "0");
}
function currentCardSortLabel() {
  return forceRankSort || !(state.roundActive && !state.evaluated)
    ? "排名"
    : "编号";
}

/* 全新的紧凑小组卡片。保留旧卡片尺寸，但只在正面放最常用信息。 */

/* ：答题期间卡片既然已经按编号排列，
   使用道具时就保持原位，不再为了发动道具临时切到排名顺序。
   当前排名改由顶部独立预览显示。 */

/* 页面加载与旧存档迁移。 */
window.addEventListener("DOMContentLoaded", () =>
  setTimeout(() => {
    ensureGroupNumbers(true);
    try {
      renderAll();
    } catch (e) {}
    try {
      renderItemEncyclopedia();
    } catch (e) {}
  }, 280),
);
