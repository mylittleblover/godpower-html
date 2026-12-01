let pickerInfoTab = "history",
  handRaiseGroupId = null,
  pendingItemIconKey = null;
function ensureClassroomExtendedState() {
  ensureItemState();
  if (!state.itemGlobal.pickerHistory) state.itemGlobal.pickerHistory = [];
  if (!state.itemGlobal.handRaiseHistory)
    state.itemGlobal.handRaiseHistory = [];
  if (!state.itemGlobal.handRaiseTotal) state.itemGlobal.handRaiseTotal = 0;
  if (!state.itemGlobal.pkTotal) state.itemGlobal.pkTotal = 0;
  if (!state.itemGlobal.customIcons)
    state.itemGlobal.customIcons = STORAGE.getJSON("politics_item_icons", {});
  if (typeof ensureRandomEventState === "function") ensureRandomEventState();
}
ensureClassroomExtendedState();
const BUILTIN_ITEM_ICONS = {
  item_box: "@@RESOURCE:item_box.txt@@",
  kamek: "@@RESOURCE:kamek.txt@@",
  green: "@@RESOURCE:asset-000.txt@@",
  triple_green: "@@RESOURCE:asset-001.txt@@",
  red: "@@RESOURCE:asset-002.txt@@",
  triple_red: "@@RESOURCE:asset-003.txt@@",
  spiny: "@@RESOURCE:asset-004.txt@@",
  banana: "@@RESOURCE:asset-005.txt@@",
  triple_banana: "@@RESOURCE:asset-006.txt@@",
  horn: "@@RESOURCE:asset-007.txt@@",
  bomb: "@@RESOURCE:asset-008.txt@@",
  hammer: "@@RESOURCE:asset-009.txt@@",
  coin: "@@RESOURCE:asset-010.txt@@",
  coin_shell: "@@RESOURCE:asset-011.txt@@",
  question: "@@RESOURCE:asset-012.txt@@",
  mushroom: "@@RESOURCE:asset-013.txt@@",
  triple_mushroom: "@@RESOURCE:asset-014.txt@@",
  boo: "@@RESOURCE:asset-015.txt@@",
  blooper: "@@RESOURCE:asset-016.txt@@",
  lightning: "@@RESOURCE:asset-017.txt@@",
  star: "@@RESOURCE:asset-018.txt@@",
  mega: "@@RESOURCE:asset-019.txt@@",
  bullet: "@@RESOURCE:asset-020.txt@@",
  power: "@@RESOURCE:asset-021.txt@@",
  feather: "@@RESOURCE:asset-022.txt@@",
  fire_flower: "@@RESOURCE:asset-023.txt@@",
  ice_flower: "@@RESOURCE:asset-024.txt@@",
  boomerang_flower: "@@RESOURCE:asset-025.txt@@",
};
const BUILTIN_ITEM_BOX_ICON = "@@RESOURCE:asset-026.txt@@";
const ITEM_ICON_BLOB_MAX = 96;
const itemIconBlobUrlCache = new Map();
const BUILTIN_ICON_VALUES = new Set([
  ...Object.values(BUILTIN_ITEM_ICONS),
  BUILTIN_ITEM_BOX_ICON,
]);
function itemIconDisplayUrl(raw) {
  if (
    typeof raw !== "string" ||
    raw.length <= 4096 ||
    !raw.startsWith("data:image/") ||
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function" ||
    typeof Blob === "undefined" ||
    typeof atob !== "function"
  ) {
    return raw;
  }
  const cached = itemIconBlobUrlCache.get(raw);
  if (cached) {
    itemIconBlobUrlCache.delete(raw);
    itemIconBlobUrlCache.set(raw, cached);
    return cached;
  }
  const comma = raw.indexOf(",");
  if (comma < 0) return raw;
  const header = raw.slice(5, comma);
  if (!header.endsWith(";base64")) return raw;
  const mime = header.slice(0, -7) || "application/octet-stream";
  try {
    const bin = atob(raw.slice(comma + 1));
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    if (itemIconBlobUrlCache.size >= ITEM_ICON_BLOB_MAX) {
      let evicted = false;
      for (const [evictRaw, evictUrl] of itemIconBlobUrlCache) {
        if (!BUILTIN_ICON_VALUES.has(evictRaw)) {
          itemIconBlobUrlCache.delete(evictRaw);
          try {
            URL.revokeObjectURL?.(evictUrl);
          } catch (_) {}
          evicted = true;
          break;
        }
      }
      if (!evicted) {
        const oldest = itemIconBlobUrlCache.entries().next().value;
        if (oldest) {
          itemIconBlobUrlCache.delete(oldest[0]);
          if (!BUILTIN_ICON_VALUES.has(oldest[0])) {
            try {
              URL.revokeObjectURL?.(oldest[1]);
            } catch (_) {}
          }
        }
      }
    }
    itemIconBlobUrlCache.set(raw, url);
    return url;
  } catch (_) {
    return raw;
  }
}
const itemIconPresentationCache = new Map();
function itemIconPresentation(key) {
  const d = ITEM_DEFS[key],
    custom = state.itemGlobal?.customIcons?.[key],
    builtin = BUILTIN_ITEM_ICONS[key];
  let entry = itemIconPresentationCache.get(key);
  if (
    !entry ||
    entry.custom !== custom ||
    entry.builtin !== builtin ||
    entry.name !== d.name
  ) {
    entry = {
      custom,
      builtin,
      name: d.name,
      src: Reliability.safeImage(custom) || builtin,
    };
    if (itemIconPresentationCache.size >= 128)
      itemIconPresentationCache.clear();
    itemIconPresentationCache.set(key, entry);
  }
  return entry;
}
function itemIconDisplaySrc(key) {
  const entry = itemIconPresentation(key);
  if (!entry.src) return "";
  if (entry.displaySrc === undefined) {
    entry.displaySrc = itemIconDisplayUrl(entry.src);
  }
  return entry.displaySrc;
}
function itemVisual(key, cls = "") {
  const entry = itemIconPresentation(key);
  if (!entry.src) return ITEM_DEFS[key].icon;
  if (entry.displaySrc === undefined) {
    entry.displaySrc = itemIconDisplayUrl(entry.src);
  }
  if (entry.escapedSrc === undefined)
    entry.escapedSrc = escapeHtml(entry.displaySrc);
  if (entry.escapedName === undefined)
    entry.escapedName = escapeHtml(entry.name);
  return `<img class="${escapeHtml(cls)}" src="${entry.escapedSrc}" alt="${entry.escapedName}">`;
}
/* Raw icon for surfaces outside this document (the native reveal window). */
function itemIconDataUrl(key) {
  return itemIconPresentation(key).src || "";
}
function itemBoxVisual(cls = "") {
  if (!BUILTIN_ITEM_BOX_ICON) return "❔";
  const src = itemIconDisplayUrl(BUILTIN_ITEM_BOX_ICON);
  return `<img class="${escapeHtml(cls)}" src="${escapeHtml(src)}" alt="道具箱">`;
}
function setPickerInfoTab(tab) {
  pickerInfoTab = tab;
  document
    .getElementById("pickerStatsBtn")
    ?.classList.toggle("active", tab === "stats");
  document
    .getElementById("pickerHistoryBtn")
    ?.classList.toggle("active", tab === "history");
  renderPickerInfo();
}
function renderPickerInfo() {
  ensureClassroomExtendedState();
  const box = document.getElementById("pickerInfoBox");
  if (!box) return;
  if (pickerInfoTab === "stats") {
    const a = state.groups.reduce(
      (n, g) => n + (g.itemStats?.correct || 0) + (g.itemStats?.wrong || 0),
      0,
    );
    box.innerHTML = `<div class="guide-block"><b>课堂作答</b><br>${a} 次</div><div class="guide-block"><b>答题轮次</b><br>${state.itemGlobal.pkTotal || 0} 轮</div><div class="guide-block"><b>全局道具发放</b><br>${state.itemGlobal.totalDraws || 0} 件</div><div class="guide-block"><b>手动举手</b><br>${state.itemGlobal.handRaiseTotal || 0} 次</div>`;
  } else {
    const arr = state.itemGlobal.pickerHistory || [];
    box.innerHTML = arr.length
      ? arr
          .slice(-30)
          .reverse()
          .map(
            (x) =>
              `<div class="picker-log">${escapeHtml(x.text)}<br><small>${new Date(x.time).toLocaleTimeString()}</small></div>`,
          )
          .join("")
      : "暂无抽签记录";
  }
}
function syncPickerScoreTarget() {
  const el = document.getElementById("pickerScoreTarget"),
    w = slotEngine.chosenResult;
  if (!el) return;
  if (typeof DesktopUI !== "undefined") DesktopUI.pickerChanged();
  if (!w) {
    el.textContent = "抽中学生或小组后，可直接给所属小组赋分。";
    return;
  }
  const g = state.picker.mode === "group" ? w : w.group;
  el.innerHTML = `<b style="color:${g.color}">${escapeHtml(g.name)}</b>${state.picker.mode === "group" ? "" : `<br>${typeof studentLabelHTML === "function" ? studentLabelHTML(w.memberName, g) : escapeHtml(w.memberName)}`}<br>当前 ${g.score} 分`;
}
function pickerTargetGroup() {
  const w = slotEngine.chosenResult;
  if (!w) return null;
  return state.picker.mode === "group" ? w : w.group;
}
function scorePickerTarget(n) {
  const g = pickerTargetGroup();
  if (!g) {
    showToast("请先完成一次抽签");
    return;
  }
  applyScoreDelta(g.id, n);
  syncPickerScoreTarget();
}
function scorePickerCustom() {
  const n = Math.round(
    Number(document.getElementById("pickerCustomScore")?.value),
  );
  if (!Number.isFinite(n) || n === 0) return;
  scorePickerTarget(n);
}

let pickerItemActionBusy = false;
const PICKER_ITEM_ERROR_TEXT = {
  BUSY: "当前有操作正在进行，请稍候",
  LOCKED: "课堂已锁定，请先解锁管理口令",
  STALE_RESULT: "请先完成一次抽签",
  ITEMS_DISABLED: "当前已关闭道具系统",
  NO_DRAW: "该组当前不可抽取道具（负分保护或道具槽已满）",
  NO_ITEM: "该组当前没有可立即使用的主要道具",
  ITEM_NOT_USED: "道具未能发动，请检查当前条件",
  COMMAND_REJECTED: "操作被拒绝，请检查课堂状态",
  SETTLEMENT_RECOVERY: "课堂正在恢复结算状态，请稍候",
  SAVE_FAILED: "保存未完成，操作已回退",
};
function setPickerActionButtonLabel(btn, text) {
  if (!btn) return;
  const labelSpan = btn.querySelector(
    "[data-picker-btn-label], span:not([data-md3-icon]):not(.btn-icon)",
  );
  if (labelSpan) labelSpan.textContent = text;
  else btn.textContent = text;
}
function syncPickerItemActions() {
  const container = document.getElementById("pickerItemActions");
  const drawBtn = document.getElementById("btnPickerDrawItem");
  const useBtn = document.getElementById("btnPickerUseItem");
  const meta = document.getElementById("pickerItemMeta");
  if (!container && !drawBtn && !useBtn && !meta) return;
  const snap = window.GodpowerPicker?.getSnapshot?.() || null;
  const itemsEnabled =
    snap && typeof snap.itemsEnabled === "boolean"
      ? snap.itemsEnabled
      : typeof isCommunismMode === "function"
        ? !!isCommunismMode()
        : true;
  if (container) container.hidden = !itemsEnabled;
  if (!itemsEnabled) {
    if (drawBtn) drawBtn.disabled = true;
    if (useBtn) useBtn.disabled = true;
    if (meta) meta.textContent = "";
    return;
  }
  const revealed = snap
    ? snap.phase === "revealed" && !!snap.result
    : !!pickerTargetGroup() && !slotEngine.isSpinning;
  const res = revealed ? snap?.result : null;
  if (!revealed || !res) {
    if (drawBtn) {
      drawBtn.disabled = true;
      setPickerActionButtonLabel(drawBtn, "抽取道具");
      drawBtn.title = "抽中后可用";
    }
    if (useBtn) {
      useBtn.disabled = true;
      setPickerActionButtonLabel(useBtn, "使用道具");
      useBtn.title = "抽中后可用";
    }
    if (meta) meta.textContent = "抽中后可抽取或使用道具";
    return;
  }
  if (drawBtn) {
    drawBtn.disabled = pickerItemActionBusy || !res.canDraw;
    setPickerActionButtonLabel(drawBtn, "抽取道具");
    drawBtn.title = res.canDraw
      ? "为当前小组抽取 1 件道具"
      : res.drawReason || "当前不可抽取道具";
  }
  if (useBtn) {
    useBtn.disabled = pickerItemActionBusy || !res.canUse;
    setPickerActionButtonLabel(
      useBtn,
      res.mainItemName ? `使用：${res.mainItemName}` : "使用道具",
    );
    useBtn.title = res.useLabel || "使用主要道具";
  }
  if (meta) {
    const invText = `道具栏 ${res.inventoryCount}/3`;
    const mainText = res.mainItemName
      ? `主道具：${res.mainItemName}${res.mainItemCharges > 1 ? ` ×${res.mainItemCharges}` : ""}`
      : "暂无道具";
    const reasonText =
      !res.canDraw && res.drawReason ? ` · ${res.drawReason}` : "";
    meta.textContent = `${invText} · ${mainText}${reasonText}`;
  }
}
async function runPickerItemAction(action) {
  if (pickerItemActionBusy) return { ok: false, error: "BUSY" };
  const snap = window.GodpowerPicker?.getSnapshot?.();
  if (!snap || snap.phase !== "revealed" || !snap.result?.id) {
    showToast("请先完成一次抽签");
    return { ok: false, error: "STALE_RESULT" };
  }
  pickerItemActionBusy = true;
  syncPickerItemActions();
  try {
    const res = await window.GodpowerPicker.command(action, {
      resultId: snap.result.id,
    });
    if (!res?.ok) {
      showToast(
        PICKER_ITEM_ERROR_TEXT[res?.error] ||
          res?.reason ||
          res?.error ||
          "操作未能完成",
      );
    } else if (action === "pickerDraw" && res.itemName) {
      showToast(`抽到「${res.itemName}」并已存入道具栏`);
    }
    return res;
  } finally {
    pickerItemActionBusy = false;
    syncPickerItemActions();
  }
}
function pickerDrawTargetItem() {
  return runPickerItemAction("pickerDraw");
}
function pickerUseTargetItem() {
  return runPickerItemAction("pickerUse");
}
window.syncPickerItemActions = syncPickerItemActions;
window.pickerDrawTargetItem = pickerDrawTargetItem;
window.pickerUseTargetItem = pickerUseTargetItem;

/* 手动举手 */
function openHandRaise() {
  return globalThis.HandFlowView?.toggle();
}
function closeHandRaise() {
  cancelHandItemDraw(true);
  return globalThis.HandFlowView?.close();
}
function renderHandRaise() {
  return globalThis.HandFlowView?.render();
}
function selectHandGroup(id) {
  return globalThis.HandFlowView?.select(id);
}
function judgeHandRaise(correct) {
  return globalThis.HandFlowView?.judge(correct);
}
function handQuickScore(n) {
  return globalThis.HandFlowView?.score(n);
}
function handUseItem() {
  const g = state.groups.find((x) => x.id === handRaiseGroupId);
  if (!g || !g.inventory.length) {
    showToast("该组没有可用道具");
    return;
  }
  closeHandRaise();
  openItemWindow(g.id, "items");
  globalThis.HandItemCinematic?.mark(g.id);
}

/* 全局抽取：直接在比赛卡片内部滚动，不再弹窗 */

/* 道具图鉴与自定义图标 */
