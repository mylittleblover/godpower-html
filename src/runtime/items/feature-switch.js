const COMMUNISM_MODE_KEY = "politics_communism_mode";
function isCommunismMode() {
  return STORAGE.getJSON(COMMUNISM_MODE_KEY, true) !== false;
}
function setCommunismMode(enabled) {
  STORAGE.setJSON(COMMUNISM_MODE_KEY, !!enabled);
  applyCommunismMode();
  showToast(enabled ? "共产主义模式已开启" : "共产主义模式已关闭");
}
function applyCommunismMode() {
  const on = isCommunismMode();
  document.body.classList.toggle("items-disabled", !on);

  // Hide/show item-only dock controls and tabs whose legacy markup has no stable class.
  document
    .querySelectorAll('button,[role="button"],.dock-btn,.nav-btn')
    .forEach((el) => {
      const t = (el.textContent || "").trim();
      const oc = el.getAttribute("onclick") || "";
      const itemOnly =
        el.id === "btnDockItemDraw" ||
        /道具抽取|抽取道具|道具百科|道具与图标/.test(t) ||
        /globalItemDraw|openItemEncyclopedia|ItemDrawMenu/.test(oc);
      if (itemOnly) {
        el.dataset.itemFeature = "1";
        el.style.display = on ? "" : "none";
      }
    });

  // Group cards: inventory/slots are handled by CSS; close item window if feature gets disabled.
  if (!on) {
    try {
      globalThis.ItemDrawMenu?.close?.();
      globalThis.ItemDrawMenu?.closeSinglePicker?.();
    } catch (e) {}
    try {
      if (typeof closeItemWindow === "function") closeItemWindow();
      else
        document
          .getElementById("itemModalBackdrop")
          ?.classList.remove("active");
    } catch (e) {}
  }
}

/* Hard guard: even stale buttons/hotkeys cannot invoke item functions while disabled. */

/* Add the switch to Function Settings using the same setting-card language. */
function installCommunismModeSetting() {
  /* UI moved to the built-in gameplay plugin; legacy key remains authoritative. */
  document.getElementById("communismModeSetting")?.remove();
}
window.addEventListener("DOMContentLoaded", () =>
  setTimeout(() => {
    installCommunismModeSetting();
    applyCommunismMode();
  }, 160),
);

/* ===== 大数显示辅助 ===== */
