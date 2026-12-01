let handItemDrawTimer = null,
  handItemDrawFinishTimer = null,
  handItemDrawGroupId = null,
  handItemPendingKey = null,
  handItemDrawStartedAt = 0;

function cancelHandItemDraw(silent = false) {
  if (typeof stopActiveDrawAudio === "function") {
    stopActiveDrawAudio("cancel-hand");
  }
  if (handItemDrawFinishTimer) {
    clearTimeout(handItemDrawFinishTimer);
    handItemDrawFinishTimer = null;
  }
  const wasPending = handItemDrawGroupId != null && handItemPendingKey == null;
  handItemDrawTimer = null;
  handItemDrawGroupId = null;
  handItemPendingKey = null;
  handItemDrawStartedAt = 0;
  if (wasPending && !silent) showToast("本次道具抽取已取消");
}

/* Floating-window hand reward: same pool, throttle and eligibility rules as
   handDrawItem, but the presentation belongs to the caller's own surface. */
function drawHandRewardForPort(group, context) {
  if (!group || handItemDrawTimer || itemDrawBusy) return null;
  if (!eligibleForItems(group)) return null;
  if (!Array.isArray(group.inventory) || group.inventory.length >= 3)
    return null;
  if (typeof beginDrawSession === "function")
    beginDrawSession("hand");
  const previousGroup = handItemDrawGroupId,
    previousKey = handItemPendingKey;
  handItemDrawGroupId = group.id;
  handItemPendingKey = null;
  try {
    const key = pickItemForGroup(group, new Set());
    if (!key || !addItemToGroup(group, key)) return null;
    const acquired = group.inventory[group.inventory.length - 1];
    context.emit(
      "ITEM_ACQUIRED",
      { type: "group", id: group.groupUid },
      {
        seasonId: state.seasonId,
        itemKey: key,
        itemInstanceId: acquired?.itemInstanceId || null,
        source: "hand-raise-reward",
      },
    );
    return { key, name: ITEM_DEFS[key]?.name || key };
  } finally {
    handItemDrawGroupId = previousGroup;
    handItemPendingKey = previousKey;
  }
}

/* Picker item draw: same pool, throttle and eligibility rules as
   drawHandRewardForPort, with formal "draw" acquisition provenance. */
function drawPickerItemForPort(group, context) {
  if (!group || handItemDrawTimer || itemDrawBusy) return null;
  if (typeof isCommunismMode === "function" && !isCommunismMode()) return null;
  if (!eligibleForItems(group)) return null;
  if (!Array.isArray(group.inventory) || group.inventory.length >= 3)
    return null;
  if (typeof beginDrawSession === "function")
    beginDrawSession("picker");
  const key = pickItemForGroup(group, new Set());
  if (!key || !addItemToGroup(group, key)) return null;
  const acquired = group.inventory[group.inventory.length - 1];
  context.emit(
    "ITEM_ACQUIRED",
    { type: "group", id: group.groupUid },
    {
      seasonId: state.seasonId,
      itemKey: key,
      itemInstanceId: acquired?.itemInstanceId || null,
      source: "draw",
    },
  );
  return { key, name: ITEM_DEFS[key]?.name || key };
}

function finishHandItemReward() {
  handItemDrawGroupId = null;
  handItemPendingKey = null;
  handItemDrawStartedAt = 0;
  const box = document.getElementById("handRewardBox");
  if (box)
    box.innerHTML =
      '<div class="hand-rewards"><b>奖励已发放并存入道具槽。</b></div>';
}

function handUseNewItem() {
  const gid = handItemDrawGroupId;
  const g = state.groups.find((x) => x.id === gid);
  handItemDrawGroupId = null;
  handItemPendingKey = null;
  handItemDrawStartedAt = 0;
  if (!g) {
    showToast("新道具已不存在");
    return;
  }
  closeHandRaise();
  openItemWindow(g.id, "items");
  globalThis.HandItemCinematic?.mark(g.id);
  if (g.inventory.length > 1)
    showToast("新道具已进入次要道具栏，需要等待主要道具用完");
}

/* 道具视觉事件入口：这里只负责识别一次成功使用，具体演出由最终实现统一处理。 */
