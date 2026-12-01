/* ===== ：修复“道具栏偶发重复道具” =====
   1. 未知/损坏的旧道具 key 不再自动替换成 coin；
   2. 启动时清理同组重复道具，只保留最早的一件；
   3. pickItemForGroup 统一委托 ItemDrawBlocks.pick (Product.180)，不再堆叠覆写。 */

/* 再执行一次清洗，顺便修复旧存档里已经留下的重复金币/重复道具。 */
function repairDuplicateInventory() {
  let changed = false;
  state.groups.forEach((g) => {
    const before = JSON.stringify(g.inventory || []);
    g.inventory = normalizeGroupInventory(g.inventory);
    if (JSON.stringify(g.inventory) !== before) changed = true;
  });
  if (changed) {
    try {
      saveState();
    } catch (e) {}
    try {
      renderAll();
    } catch (e) {}
  }
}

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(repairDuplicateInventory, 20);
});
