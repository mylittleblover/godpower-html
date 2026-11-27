/* ===== V2.17.31：小组信息状态 undefined 修复 ===== */
function normalizeItemEffectForStatusV21731(g) {
  if (!g || !g.itemEffect || typeof g.itemEffect !== "object") return false;

  const ef = g.itemEffect;
  let mutated = false;

  /* 非法/空 type 不再参与状态名显示。 */
  if (ef.type != null && !ITEM_DEFS[ef.type]) {
    delete ef.type;
    mutated = true;
  }

  /* 清理已经归零的临时字段。 */
  if (
    Object.prototype.hasOwnProperty.call(ef, "featherDodge") &&
    Number(ef.featherDodge || 0) <= 0
  ) {
    delete ef.featherDodge;
    mutated = true;
  }
  if (
    Object.prototype.hasOwnProperty.call(ef, "iceLock") &&
    Number(ef.iceLock || 0) <= 0
  ) {
    delete ef.iceLock;
    mutated = true;
  }

  if (ef.hitsLeft != null && Number(ef.hitsLeft) <= 0) {
    delete ef.hitsLeft;
    mutated = true;
  }
  if (ef.roundsLeft != null && Number(ef.roundsLeft) <= 0) {
    delete ef.roundsLeft;
    mutated = true;
  }

  /* 如果没有任何有效状态字段，就彻底还原为 null。 */
  let hasKey = false;
  for (const key in ef) {
    if (Object.prototype.hasOwnProperty.call(ef, key)) {
      hasKey = true;
      break;
    }
  }
  if (!hasKey) {
    g.itemEffect = null;
    mutated = true;
  }
  return mutated;
}

function repairAllItemEffectsV21731() {
  let changed = false;
  const groups = state.groups;
  for (let i = 0; i < groups.length; i++) {
    if (normalizeItemEffectForStatusV21731(groups[i])) changed = true;
  }
  if (changed) {
    try {
      saveState();
    } catch (e) {}
  }
  return changed;
}

const _v21731EnsureItemState = ensureItemState;
ensureItemState = function (...args) {
  const result = _v21731EnsureItemState.apply(this, args);
  try {
    repairAllItemEffectsV21731();
  } catch (e) {}
  return result;
};

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    try {
      const repaired = repairAllItemEffectsV21731();
      const grid = document.getElementById("groupList");
      if (repaired || (grid && grid.children.length !== state.groups.length)) {
        renderAll();
      }
    } catch (e) {}
  }, 100);
});
