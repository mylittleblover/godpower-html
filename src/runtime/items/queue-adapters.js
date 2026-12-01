/* 队列规则：无敌星不再属于“卡手持续道具”；巨大蘑菇与强力蘑菇保持原样。 */
function isQueuePersistentActive(g, it = null) {
  const main = it || g?.inventory?.[0];
  if (!g?.itemEffect?.type || !main) return false;
  return (
    ["mega", "power"].includes(g.itemEffect.type) &&
    main.key === g.itemEffect.type
  );
}

function queueRoleText(index) {
  return index === 0 ? "主要道具" : `次要道具 ${index}`;
}

function queueUseState(g, index) {
  const it = g?.inventory?.[index];
  if (!it) return { usable: false, label: "空道具槽" };
  if (index !== 0)
    return { usable: false, label: "等待主要道具", icon: "lock" };
  if (globalThis.ItemModules && !ItemModules.canUse(it.key))
    return { usable: false, label: "设置中已关闭主动使用" };
  if (isQueuePersistentActive(g, it))
    return { usable: false, label: "生效中 · 等待结束", icon: "history" };
  if (!eligibleForItems(g)) return { usable: false, label: "负分保护" };
  if (state.isLocked) return { usable: false, label: "请先解锁管理口令" };
  const reason = Reliability.validateItem(state, g, index, isCommunismMode());
  if (reason) return { usable: false, label: reason };
  if (g.itemEffect?.iceLock || CompetitionEffects.has(g, "freeze"))
    return { usable: true, label: "解除冻结（本次不发动）" };
  return {
    usable: true,
    label:
      state.roundActive && !state.evaluated && ItemRoundUse.canContinue(g, it)
        ? `继续使用（剩余 ${it.charges}）`
        : "使用主要道具",
  };
}

/* 最终主动使用守门：即使旧 DOM、历史页面或脚本直接传入 index 1/2，也不能越过主要道具。 */

/* 管理员添加也只会排到队尾，不允许插队。 */
function godAddQueueItem(gid, key) {
  const g = state.groups.find((x) => x.id === gid);
  if (!g || !ITEM_DEFS[key]) return;
  if (g.inventory.length >= 3) {
    showToast("主要 + 次要三个道具栏均已占用");
    return;
  }
  if (!eligibleForItems(g)) {
    showToast("负分状态禁止获得道具");
    return;
  }
  recordHistory(`上帝模式：${g.name} 获得 ${ITEM_DEFS[key].name}`);
  if (addItemToGroup(g, key)) {
    saveState();
    renderAll();
    renderItemWindow();
    const role = g.inventory.length === 1 ? "主要道具" : "次要道具";
    showToast(`${ITEM_DEFS[key].name} 已加入${role}栏`);
  }
}
function godClearQueueItems(gid) {
  const g = state.groups.find((x) => x.id === gid);
  if (!g) return;
  recordHistory(`${g.name} 上帝模式清空道具队列`);
  g.inventory = [];
  g.itemEffect = null;
  g.competitionEffects = {};
  g.booShield = 0;
  g.booRoundsLeft = 0;
  saveState();
  renderAll();
  renderItemWindow();
}

/* 兼容旧管理员入口。 */
function godAddItem(id, k) {
  return godAddQueueItem(id, k);
}
function godClearItems(id) {
  return godClearQueueItems(id);
}

/* 比赛卡片三个小格也明确显示“主 / 次 / 次”，并突出当前主要道具。 */
const queueMainVisualCache = new Map();
function applyQueueCardItems(g, card) {
  if (!card) return;
  const main = g.inventory?.[0];
  const defColor =
    main && ITEM_DEFS[main.key]?.def ? ITEM_DEFS[main.key].def : "";
  const efType = g.itemEffect?.type || "";
  const isIce =
    g.itemEffect?.iceLock || CompetitionEffects.has(g, "freeze") ? 1 : 0;
  const isBoo = g.booShield > 0 ? 1 : 0;
  const auraSig = `${defColor}|${efType}|${isIce}|${isBoo}`;
  if (card.dataset.queueAuraSig !== auraSig) {
    card.dataset.queueAuraSig = auraSig;
    card.classList.remove(
      "item-def-green",
      "item-def-red",
      "item-def-yellow",
      "item-def-orange",
      "effect-star",
      "effect-mega",
      "effect-power",
      "effect-bullet",
      "effect-boo",
      "effect-ice",
    );
    if (defColor) card.classList.add("item-def-" + defColor);
    if (efType) card.classList.add("effect-" + efType);
    if (isIce) card.classList.add("effect-ice");
    if (isBoo) card.classList.add("effect-boo");
  }

  if (!card.querySelector(".item-slots")) {
    const head = card.querySelector(".card-header-row");
    if (head) {
      const slotsWrap = document.createElement("div");
      slotsWrap.className = "item-slots";
      slotsWrap.innerHTML =
        '<div class="item-slot empty">＋</div><div class="item-slot empty">＋</div><div class="item-slot empty">＋</div>';
      head.parentNode.insertBefore(slotsWrap, head.nextSibling);
    }
  }

  const customIcons = state.itemGlobal?.customIcons;
  let slotSig = "";
  for (let i = 0; i < 3; i++) {
    const it = g.inventory?.[i];
    if (!it) slotSig += i + "|";
    else {
      const active = isQueuePersistentActive(g, it) ? 1 : 0;
      const custom = customIcons?.[it.key];
      const customTag = custom ? `${custom.length}:${custom.slice(-16)}` : "";
      slotSig += `${it.key}:${it.charges || 1}:${active}:${customTag}|`;
    }
  }

  let mainSlot = null;
  if (card.dataset.queueSlotSig !== slotSig) {
    card.dataset.queueSlotSig = slotSig;
    const slots = card.querySelectorAll(".item-slot");
    mainSlot = slots[0] || null;
    for (let i = 0; i < 3; i++) {
      const slot = slots[i];
      if (!slot) continue;
      const it = g.inventory[i];
      slot.className = `item-slot ${i === 0 ? "queue-main-slot" : "queue-secondary-slot"} ${it ? "" : "empty"}`;
      if (it) {
        const active = isQueuePersistentActive(g, it);
        if (active) slot.classList.add("queue-persistent-active");
        slot.title = `${queueRoleText(i)}：${ITEM_DEFS[it.key].name}${i > 0 ? "（锁定，等待晋升）" : ""}`;
        slot.innerHTML = `<span class="queue-slot-role">${i === 0 ? "主" : "次"}</span>${itemVisual(it.key)}${it.charges > 1 ? `<span class="charges">${it.charges}</span>` : ""}`;
      } else {
        slot.title = queueRoleText(i) + "：空";
        slot.innerHTML = `<span class="queue-slot-role">${i === 0 ? "主" : "次"}</span><span class="queue-empty-plus">＋</span>`;
      }
    }
  }

  const currentMain = main ? `${main.key}:${main.acquiredAt || 0}` : "";
  const prev = queueMainVisualCache.get(g.id);
  if (prev !== undefined && prev !== currentMain && currentMain) {
    const slot0 = mainSlot || card.querySelector(".item-slot");
    if (slot0) {
      slot0.classList.add("queue-promoted");
      setTimeout(() => slot0.classList.remove("queue-promoted"), 1150);
    }
  }
  queueMainVisualCache.set(g.id, currentMain);
}

function enhanceItemCards(targets = state.groups, cardLookup = null) {
  ensureItemState();
  ensureClassroomExtendedState();
  const list = Array.isArray(targets) ? targets : state.groups;
  if (list.length) {
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      const card =
        cardLookup?.get(String(g.id)) ||
        document.querySelector(`.group-row-card[data-group-id="${g.id}"]`);
      applyQueueCardItems(g, card);
    }
  }
  applyBlooperMask();
}

/* 页面加载时旧数据直接按 inventory 原顺序解释：最早获得/数组最前 = 主要道具。 */
window.addEventListener("DOMContentLoaded", () =>
  setTimeout(() => {
    try {
      const grid = document.getElementById("groupList");
      if (
        grid &&
        Array.isArray(state?.groups) &&
        grid.children.length === state.groups.length
      ) {
        let upToDate = true;
        for (let i = 0; i < grid.children.length; i++) {
          if (grid.children[i].dataset?.queueSlotSig === undefined) {
            upToDate = false;
            break;
          }
        }
        if (upToDate) return;
      }
      renderAll();
    } catch (e) {}
  }, 220),
);
