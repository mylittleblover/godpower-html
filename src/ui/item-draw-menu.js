/* Dual-mode dock item draw popover and single-group spotlight mask picker. */
(function installItemDrawMenu(root) {
  "use strict";

  let popoverNode = null,
    popoverOpen = false,
    popoverAnchor = null,
    singlePickerActive = false,
    pickerOwner = 0,
    drawPending = false,
    shadeNode = null,
    shadeSvg = null,
    shadeMask = null,
    shadeSig = "",
    shadeFrame = null,
    mountFrame = null,
    oldFocus = null;
  const shadeHolePool = [];
  const cardAttributes = new Map();

  const icon = (name) =>
    typeof GodpowerTheme !== "undefined" &&
    typeof GodpowerTheme.icon === "function"
      ? GodpowerTheme.icon(name)
      : "";

  function resolveAnchor(anchorEl) {
    if (anchorEl && anchorEl.nodeType === 1) return anchorEl;
    return (
      document.getElementById("btnDockItemDraw") ||
      document.querySelector(
        '.bottom-dock button[onclick*="ItemDrawMenu"], .bottom-dock button[onclick*="globalItemDraw"]',
      )
    );
  }

  function isAnchorClick(target) {
    if (!(target instanceof Element)) return false;
    if (popoverAnchor && popoverAnchor.contains(target)) return true;
    return Boolean(
      target.closest(
        '#btnDockItemDraw, .bottom-dock button[onclick*="ItemDrawMenu"]',
      ),
    );
  }

  function checkItemDrawGuard() {
    if (typeof isCommunismMode === "function" && !isCommunismMode()) {
      if (typeof showToast === "function") showToast("共产主义模式已关闭");
      return false;
    }
    if (
      (typeof itemDrawBusy !== "undefined" && itemDrawBusy) ||
      (typeof handItemDrawTimer !== "undefined" && handItemDrawTimer)
    ) {
      if (typeof showToast === "function") showToast("正在抽取道具，请稍候");
      return false;
    }
    return true;
  }

  function buildReelIcons(finalKey, maxCount = 10) {
    if (typeof itemIconDataUrl !== "function") return [];
    const pool =
      typeof ITEM_KEYS !== "undefined" && Array.isArray(ITEM_KEYS)
        ? ITEM_KEYS.filter((k) => k && k !== finalKey)
        : [];
    const icons = [];
    const fallbackIcons = [];
    for (let i = 0; i < pool.length; i++) {
      const url = itemIconDataUrl(pool[i]);
      if (typeof url !== "string" || !url.startsWith("data:image/")) continue;
      if (url.length <= 160000) icons.push(url);
      else if (url.length <= 400000) fallbackIcons.push(url);
    }
    const merged = icons.length >= 8 ? icons : [...icons, ...fallbackIcons];
    if (merged.length <= maxCount) return merged;
    const step = Math.max(1, Math.floor(merged.length / maxCount));
    const sampled = [];
    for (let i = 0; i < merged.length && sampled.length < maxCount; i += step) {
      sampled.push(merged[i]);
    }
    return sampled;
  }

  function ensurePopoverNode() {
    if (!popoverNode) {
      popoverNode = document.createElement("div");
      popoverNode.id = "dockItemDrawPopover";
      popoverNode.className = "dock-item-popover";
      popoverNode.setAttribute("role", "menu");
      popoverNode.setAttribute("aria-label", "道具抽取方式");
      popoverNode.hidden = true;
      popoverNode.addEventListener("click", (event) => {
        const option = event.target.closest?.("[data-item-draw-mode]");
        if (!option) return;
        const mode = option.dataset.itemDrawMode;
        close();
        if (mode === "global") {
          if (typeof globalItemDraw === "function") globalItemDraw();
        } else if (mode === "single") {
          openSinglePicker();
        }
      });
    }
    popoverNode.innerHTML =
      `<button type="button" class="dock-item-popover-btn" role="menuitem" data-item-draw-mode="global">` +
      `<span class="dock-item-popover-icon" aria-hidden="true">${icon("gift")}</span>` +
      `<span class="dock-item-popover-copy"><strong>全局抽取</strong><small>所有未满格小组同时转盘抽取</small></span>` +
      `</button>` +
      `<button type="button" class="dock-item-popover-btn" role="menuitem" data-item-draw-mode="single">` +
      `<span class="dock-item-popover-icon" aria-hidden="true">${icon("spark")}</span>` +
      `<span class="dock-item-popover-copy"><strong>单组抽取</strong><small>点击高亮小组，为指定小组单独抽取</small></span>` +
      `</button>`;
    if (!popoverNode.isConnected) document.body.append(popoverNode);
    return popoverNode;
  }

  function positionPopover() {
    if (!popoverOpen || !popoverNode || popoverNode.hidden) return;
    const anchor = resolveAnchor(popoverAnchor);
    if (!anchor || !anchor.isConnected) {
      close();
      return;
    }
    const zoom = Number(getComputedStyle(document.body).zoom) || 1;
    const vw = root.innerWidth / zoom;
    const vh = root.innerHeight / zoom;
    const ar = anchor.getBoundingClientRect();
    const pr = popoverNode.getBoundingClientRect();
    const pw = pr.width / zoom;
    const ph = pr.height / zoom;
    const anchorCenterX = (ar.left + ar.width / 2) / zoom;
    const anchorTop = ar.top / zoom;
    const anchorBottom = ar.bottom / zoom;
    const margin = 10;
    const left = Math.max(
      margin,
      Math.min(vw - pw - margin, anchorCenterX - pw / 2),
    );
    let top = anchorTop - ph - margin;
    if (top < margin) {
      top = Math.min(vh - ph - margin, anchorBottom + margin);
    }
    popoverNode.style.left = `${Math.round(left)}px`;
    popoverNode.style.top = `${Math.round(Math.max(margin, top))}px`;
  }

  function close() {
    if (!popoverOpen && (!popoverNode || popoverNode.hidden)) return;
    popoverOpen = false;
    if (popoverAnchor) {
      popoverAnchor.setAttribute("aria-expanded", "false");
      popoverAnchor.classList.remove("is-menu-open");
    }
    popoverAnchor = null;
    if (popoverNode) {
      popoverNode.hidden = true;
      popoverNode.classList.remove("is-open");
    }
  }

  function toggle(anchorEl) {
    if (singlePickerActive) {
      closeSinglePicker();
      return false;
    }
    if (popoverOpen) {
      close();
      return false;
    }
    if (!checkItemDrawGuard()) return false;
    const anchor = resolveAnchor(anchorEl);
    if (!anchor) return false;
    document.querySelector(".ui-dock-menu")?.removeAttribute("open");
    document.querySelector(".dock-humor-tip")?.classList.remove("show");
    root.GodpowerTooltips?.dismiss?.();
    const node = ensurePopoverNode();
    popoverAnchor = anchor;
    popoverOpen = true;
    anchor.setAttribute("aria-haspopup", "menu");
    anchor.setAttribute("aria-controls", "dockItemDrawPopover");
    anchor.setAttribute("aria-expanded", "true");
    anchor.classList.add("is-menu-open");
    node.hidden = false;
    node.classList.add("is-open");
    positionPopover();
    return true;
  }

  function ensureShadeNode() {
    if (shadeNode) return shadeNode;
    shadeNode = document.createElement("div");
    shadeNode.id = "itemSelectShade";
    shadeNode.className = "hand-flow-shade item-select-shade";
    shadeNode.setAttribute("aria-hidden", "true");
    shadeNode.innerHTML =
      '<svg width="100%" height="100%" preserveAspectRatio="none"><defs><mask id="itemSelectShadeMask"><rect width="100%" height="100%" fill="white"/></mask></defs><rect width="100%" height="100%" fill="black" opacity=".66" mask="url(#itemSelectShadeMask)"/></svg>' +
      '<div class="hand-flow-hint"><span>点击要抽取道具的小组</span><button type="button" data-item-select-close aria-label="退出选组">退出选组 ×</button></div>';
    shadeSvg = shadeNode.querySelector("svg");
    shadeMask = shadeNode.querySelector("#itemSelectShadeMask");
    return shadeNode;
  }

  function updateShadeCutouts() {
    if (!singlePickerActive) return;
    const node = ensureShadeNode();
    if (!node.isConnected) document.body.append(node);
    const cards = document.querySelectorAll("#groupList > .group-row-card");
    const bounds = node.getBoundingClientRect();
    const rects = [];
    let sig = `${bounds.width},${bounds.height},${cards.length}`;
    for (let i = 0; i < cards.length; i++) {
      const r = cards[i].getBoundingClientRect();
      const x = r.x - bounds.x - 2;
      const y = r.y - bounds.y - 2;
      const w = r.width + 4;
      const h = r.height + 4;
      rects.push([x, y, w, h]);
      sig += `;${x},${y},${w},${h}`;
    }
    if (sig === shadeSig && shadeMask.childElementCount === rects.length + 1) {
      return;
    }
    shadeSig = sig;
    const viewBox = `0 0 ${bounds.width} ${bounds.height}`;
    if (shadeSvg.getAttribute("viewBox") !== viewBox) {
      shadeSvg.setAttribute("viewBox", viewBox);
    }
    while (shadeHolePool.length < rects.length) {
      const rect = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "rect",
      );
      rect.setAttribute("rx", "14");
      rect.setAttribute("fill", "black");
      shadeHolePool.push(rect);
    }
    const desiredCount = rects.length + 1;
    while (shadeMask.childElementCount > desiredCount) {
      shadeMask.lastElementChild.remove();
    }
    for (let i = 0; i < rects.length; i++) {
      const rect = shadeHolePool[i];
      const [x, y, w, h] = rects[i];
      rect.setAttribute("x", String(x));
      rect.setAttribute("y", String(y));
      rect.setAttribute("width", String(w));
      rect.setAttribute("height", String(h));
      if (rect.parentNode !== shadeMask) shadeMask.append(rect);
    }
  }

  function scheduleShade(event) {
    if (!singlePickerActive) return;
    if (event && event.type === "scroll") {
      const target = event.target;
      const groupList = document.getElementById("groupList");
      if (
        target !== document &&
        target !== root &&
        target !== document.documentElement &&
        target !== document.body &&
        target.id !== "view-battle" &&
        target !== groupList &&
        !target.contains?.(groupList)
      ) {
        return;
      }
    }
    if (shadeFrame !== null) return;
    shadeFrame = requestAnimationFrame(() => {
      shadeFrame = null;
      updateShadeCutouts();
    });
  }

  function decorateBattleCards() {
    for (const card of cardAttributes.keys()) {
      if (!card.isConnected) cardAttributes.delete(card);
    }
    for (const card of document.querySelectorAll(
      "#groupList > .group-row-card",
    )) {
      if (!cardAttributes.has(card)) {
        cardAttributes.set(card, {
          tabindex: card.getAttribute("tabindex"),
          role: card.getAttribute("role"),
          label: card.getAttribute("aria-label"),
        });
      }
      const groupLabel =
        card.querySelector(".battle-group-name, .group-name")?.textContent ||
        card.dataset.groupId ||
        "";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `选择抽取道具的小组：${groupLabel}`);
    }
  }

  function restoreBattleCards() {
    for (const [card, attributes] of cardAttributes) {
      for (const [key, attrName] of [
        ["tabindex", "tabindex"],
        ["role", "role"],
        ["label", "aria-label"],
      ]) {
        if (attributes[key] === null) card.removeAttribute(attrName);
        else card.setAttribute(attrName, attributes[key]);
      }
    }
    cardAttributes.clear();
  }

  function mountSinglePicker() {
    if (!singlePickerActive) return;
    shadeSig = "";
    updateShadeCutouts();
    document.body.dataset.itemSelectFlow = "SELECT_GROUP";
    decorateBattleCards();
    scheduleShade();
  }

  function closeSinglePicker() {
    if (!singlePickerActive) return;
    singlePickerActive = false;
    pickerOwner++;
    if (mountFrame !== null) {
      cancelAnimationFrame(mountFrame);
      mountFrame = null;
    }
    if (shadeFrame !== null) {
      cancelAnimationFrame(shadeFrame);
      shadeFrame = null;
    }
    shadeSig = "";
    document.getElementById("itemSelectShade")?.remove();
    delete document.body.dataset.itemSelectFlow;
    restoreBattleCards();
    if (oldFocus?.isConnected) oldFocus.focus({ preventScroll: true });
    oldFocus = null;
  }

  function openSinglePicker() {
    close();
    if (!checkItemDrawGuard()) return false;
    if (
      typeof ClassroomWriteBarrier !== "undefined" &&
      typeof ClassroomWriteBarrier.allow === "function" &&
      !ClassroomWriteBarrier.allow()
    ) {
      return false;
    }
    if (typeof HandFlowView !== "undefined") {
      if (typeof closeHandRaise === "function") closeHandRaise();
      else HandFlowView.close?.();
    }
    document.querySelector(".dock-humor-tip")?.classList.remove("show");
    root.GodpowerTooltips?.dismiss?.();
    const needsViewSwitch =
      typeof currentView !== "undefined" &&
      currentView !== "battle" &&
      typeof switchView === "function";
    if (needsViewSwitch) {
      switchView("battle");
    }
    singlePickerActive = true;
    const owner = ++pickerOwner;
    oldFocus = document.activeElement;
    if (needsViewSwitch) {
      if (mountFrame !== null) cancelAnimationFrame(mountFrame);
      mountFrame = requestAnimationFrame(() => {
        mountFrame = null;
        if (!singlePickerActive || owner !== pickerOwner) return;
        mountSinglePicker();
      });
    } else {
      mountSinglePicker();
    }
    return true;
  }

  async function drawForSingleGroup(groupId) {
    if (drawPending) return false;
    if (typeof ensureItemState === "function") ensureItemState();
    const g = state.groups.find((x) => x.id === groupId);
    if (!g) {
      closeSinglePicker();
      return false;
    }
    if (typeof eligibleForItems === "function" && !eligibleForItems(g)) {
      showToast(`${g.name} 处于负分保护中，暂不可抽取道具`);
      return false;
    }
    if (!Array.isArray(g.inventory) || g.inventory.length >= 3) {
      showToast(`${g.name} 道具槽已满（3/3），请选择其他小组`);
      return false;
    }
    if (!checkItemDrawGuard()) {
      closeSinglePicker();
      return false;
    }
    if (
      (typeof classroomCommands !== "undefined" &&
        typeof classroomCommands.isPending === "function" &&
        classroomCommands.isPending()) ||
      root.itemCommandActive
    ) {
      showToast("正在处理其他课堂操作，请稍候");
      return false;
    }
    if (
      typeof drawPickerItemForPort !== "function" ||
      typeof runClassroomCommand !== "function"
    ) {
      closeSinglePicker();
      showToast("当前无法执行单组抽取");
      return false;
    }

    closeSinglePicker();
    drawPending = true;
    const prevDrawSession =
      typeof activeGlobalDrawSession !== "undefined"
        ? activeGlobalDrawSession
        : null;
    let drawn = null;
    try {
      const accepted = runClassroomCommand(
        `${g.name} 单组抽取道具`,
        (context) => {
          drawn = drawPickerItemForPort(g, context);
          return !!drawn;
        },
        { retainOnPersistenceFailure: false, source: "manual" },
      );
      if (!accepted) {
        if (typeof activeGlobalDrawSession !== "undefined") {
          activeGlobalDrawSession = prevDrawSession;
        }
        showToast(drawn ? "单组抽取未能执行" : `${g.name} 当前不可抽取道具`);
        return false;
      }
      const completion =
        typeof classroomCommands !== "undefined" &&
        typeof classroomCommands.whenIdle === "function"
          ? await classroomCommands.whenIdle()
          : { ok: true };
      if (!completion?.ok || !drawn) {
        if (typeof activeGlobalDrawSession !== "undefined") {
          activeGlobalDrawSession = prevDrawSession;
        }
        if (typeof renderAll === "function") renderAll();
        showToast(completion?.error || "道具保存失败，未入库");
        return false;
      }
      const liveGroup = state.groups.find((x) => x.id === groupId) || g;
      if (typeof renderAll === "function") renderAll();
      const itemIcon =
        typeof itemIconDataUrl === "function" ? itemIconDataUrl(drawn.key) : "";
      const reelIcons = buildReelIcons(drawn.key, 10);
      let cinematicRan = false;
      try {
        if (typeof root.HandItemCinematic?.presentDraw === "function") {
          root.HandItemCinematic.presentDraw({
            group: liveGroup,
            key: drawn.key,
            itemName: drawn.name,
            icon: itemIcon,
            groupId: liveGroup.id,
            groupName: liveGroup.name,
            itemKey: drawn.key,
            itemIcon,
            reelIcons,
            sourceLabel: "单组抽取道具",
          });
          const eyebrow = document.querySelector(
            ".item-draw-cinematic .idc-eyebrow",
          );
          if (eyebrow) eyebrow.textContent = "ITEM DRAW · 单组抽取道具";
          cinematicRan = true;
        }
      } catch (error) {
        console.error("Single-group draw cinematic failed", error);
      }
      const prefs =
        typeof DesktopUI !== "undefined" &&
        typeof DesktopUI.getPreferences === "function"
          ? DesktopUI.getPreferences()
          : null;
      const reduced =
        prefs?.systemMotion &&
        typeof matchMedia === "function" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches;
      const nativeDrawFx =
        root.godpowerDesktop?.role === "main" &&
        typeof root.godpowerDesktop.showItemDrawFx === "function";
      const browserPlayedDrawAudio =
        cinematicRan &&
        !nativeDrawFx &&
        prefs?.itemFx !== false &&
        prefs?.motion !== "off" &&
        !reduced;
      if (!browserPlayedDrawAudio && typeof playSound === "function") {
        void playSound("item_draw_start");
      }
      showToast(`${liveGroup.name} 抽到了「${drawn.name}」并已存入道具栏`);
      return true;
    } finally {
      drawPending = false;
    }
  }

  document.addEventListener(
    "click",
    (event) => {
      if (popoverOpen && popoverNode) {
        if (
          !popoverNode.contains(event.target) &&
          !isAnchorClick(event.target)
        ) {
          close();
        }
      }
      if (!singlePickerActive) return;
      const closeBtn = event.target.closest?.("[data-item-select-close]");
      if (closeBtn || isAnchorClick(event.target)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeSinglePicker();
        return;
      }
      const card = event.target.closest?.("#groupList > .group-row-card");
      if (card) {
        event.preventDefault();
        event.stopImmediatePropagation();
        void drawForSingleGroup(Number(card.dataset.groupId));
        return;
      }
      if (event.target.closest?.(".hand-flow-hint")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      closeSinglePicker();
    },
    true,
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (popoverOpen && event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
        return;
      }
      if (!singlePickerActive) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeSinglePicker();
        return;
      }
      if (event.key === "Tab") {
        const focusables = [
          ...cardAttributes.keys(),
          shadeNode?.querySelector("[data-item-select-close]"),
        ].filter((el) => el?.isConnected);
        if (!focusables.length) return;
        event.preventDefault();
        const index = focusables.indexOf(document.activeElement);
        focusables[
          (index + (event.shiftKey ? -1 : 1) + focusables.length) %
            focusables.length
        ]?.focus({ preventScroll: true });
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        if (event.target.closest?.("[data-item-select-close]")) {
          event.preventDefault();
          event.stopImmediatePropagation();
          closeSinglePicker();
          return;
        }
        const card = event.target.closest?.("#groupList > .group-row-card");
        if (card) {
          event.preventDefault();
          event.stopImmediatePropagation();
          void drawForSingleGroup(Number(card.dataset.groupId));
        }
      }
    },
    true,
  );

  root.addEventListener("resize", () => {
    if (popoverOpen) positionPopover();
    scheduleShade();
  });
  document.addEventListener("scroll", scheduleShade, {
    capture: true,
    passive: true,
  });
  root.addEventListener("godpower:active-save-changed", () => {
    close();
    closeSinglePicker();
  });
  root.addEventListener(
    "pagehide",
    () => {
      close();
      closeSinglePicker();
    },
    { once: true },
  );

  root.ItemDrawMenu = Object.freeze({
    toggle,
    close,
    openSinglePicker,
    closeSinglePicker,
    isSinglePickerOpen: () => singlePickerActive,
  });
})(globalThis);
