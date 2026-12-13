/* Presentation only. Inputs are committed outcomes, never a second rule calculation. */
globalThis.HandItemCinematic = (() => {
  let origin = null,
    timer = null,
    spinTimer = null,
    revealTimer = null,
    dialog = null,
    priorFocus = null;
  function mark(id) {
    origin = id;
  }
  function take(id) {
    const result = origin === id;
    origin = null;
    return result;
  }
  function dismiss() {
    clearTimeout(timer);
    clearInterval(spinTimer);
    clearTimeout(revealTimer);
    timer = null;
    spinTimer = null;
    revealTimer = null;
    if (dialog) {
      dialog.close();
      dialog.remove();
      dialog = null;
    }
    if (priorFocus?.isConnected) priorFocus.focus();
    priorFocus = null;
  }
  /* The native reveal window cannot decode this document's DOM, so the
     cinematic travels as plain validated data. */
  function avatarFor(group) {
    if (!group?.groupUid) return "";
    const live = state.groups.find(
      (g) => g.id === group.id && g.groupUid === group.groupUid,
    );
    const url = live
      ? globalThis.ClassroomAvatarDisplay?.groupDataUrlCached(live) || ""
      : "";
    return url.length <= 180000 &&
      /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(url)
      ? url
      : "";
  }
  function avatarMarkup(url) {
    return url
      ? `<img class="hic-group-avatar" src="${escapeHtml(url)}" alt="小组头像">`
      : "";
  }
  function sampleReelKeys(finalKey, maxCount = 10) {
    const pool =
      typeof ITEM_KEYS !== "undefined" && Array.isArray(ITEM_KEYS)
        ? ITEM_KEYS.filter((k) => k && k !== finalKey)
        : [];
    if (!pool.length) return finalKey ? [finalKey] : [];
    const step = Math.max(1, Math.floor(pool.length / maxCount));
    const chosen = [];
    for (let i = 0; i < pool.length && chosen.length < maxCount; i += step) {
      chosen.push(pool[i]);
    }
    return chosen;
  }
  function sampleReelIcons(finalKey, maxCount = 10) {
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
  function drawVisualMarkup(key, fallbackIcon, altName) {
    if (
      typeof itemVisual === "function" &&
      typeof ITEM_DEFS !== "undefined" &&
      ITEM_DEFS[key]
    ) {
      return itemVisual(key);
    }
    if (fallbackIcon) {
      return `<img src="${escapeHtml(fallbackIcon)}" alt="${escapeHtml(altName || "道具")}">`;
    }
    return `<span>${escapeHtml(altName || "道具")}</span>`;
  }
  function payload(result) {
    const targets = result.targets?.length
      ? result.targets
      : [{ name: "无可用目标", delta: 0 }];
    return {
      key: result.key,
      caster: result.caster?.name || "",
      casterAvatarDataUrl: avatarFor(result.caster),
      itemName: ITEM_DEFS[result.key]?.name || result.key,
      icon:
        typeof itemIconDataUrl === "function"
          ? itemIconDataUrl(result.key)
          : "",
      targets: targets.slice(0, 16).map((target) => ({
        name: String(target.name || ""),
        avatarDataUrl: avatarFor(target),
        delta: Number.isSafeInteger(target.delta) ? target.delta : 0,
        blocked: !!target.blocked,
        effectChanged: !!target.effectChanged,
        status: String(target.status || ""),
      })),
    };
  }
  function present(result) {
    dismiss();
    if (
      result?.fromHand &&
      typeof playSound === "function" &&
      result?.key &&
      typeof ITEM_DEFS !== "undefined" &&
      ITEM_DEFS[result.key]
    ) {
      void playSound(`item_${result.key}`);
    }
    const p = DesktopUI.getPreferences();
    if (!p.itemFx || p.motion === "off" || !ItemModules.feedback(result.key))
      return;
    priorFocus = document.activeElement;
    // A docked main window may be hidden while the floating panel drives the
    // lesson, so the cinematic also runs on the native full-screen surface.
    if (
      window.godpowerDesktop?.role === "main" &&
      typeof window.godpowerDesktop.showItemFx === "function"
    ) {
      const data = payload(result);
      window.godpowerDesktop.showItemFx({
        ...data,
        effects: {
          style:
            typeof globalThis.randomEffectStyle === "function"
              ? globalThis.randomEffectStyle()
              : "aurora",
          duration: ClassroomFeedback.getOptions().duration,
        },
      });
      return;
    }
    dialog = document.createElement("dialog");
    dialog.className = "hand-item-cinematic";
    dialog.setAttribute("aria-label", "道具使用结果");
    const targets = result.targets.length
      ? result.targets
      : [{ name: "无可用目标", delta: 0 }];
    dialog.innerHTML = `<div class="hic-surface"><section class="hic-attacker"><small>攻击方 / 发动方</small>${avatarMarkup(avatarFor(result.caster))}<h2>${escapeHtml(result.caster.name)}</h2><div class="hic-icon">${itemVisual(result.key)}</div><strong>${escapeHtml(ITEM_DEFS[result.key].name)}</strong></section><span class="hic-arrow" aria-hidden="true">→</span><section class="hic-defender"><small>防守方 / 接收方</small><div class="hic-targets"></div></section></div><button class="btn ui-cinematic-skip">继续课堂 · 跳过特效</button>`;
    dialog.querySelector("button").onclick = dismiss;
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      dismiss();
    });
    document.body.append(dialog);
    const box = dialog.querySelector(".hic-targets");
    box.classList.add("hic-target-grid");
    box.innerHTML = targets
      .map((target) => {
        const label = target.blocked
          ? "防御成功"
          : target.delta
            ? `${target.delta > 0 ? "+" : ""}${target.delta} 分`
            : target.effectChanged
              ? "状态已施加"
              : result.key === "item_box"
                ? "获得道具"
                : "效果已结算";
        return `<article>${avatarMarkup(avatarFor(target))}<h2>${escapeHtml(target.name)}</h2><strong>${escapeHtml(label)}</strong><p>${escapeHtml(target.status || "")}</p></article>`;
      })
      .join("");
    dialog.showModal();
    timer = setTimeout(dismiss, ClassroomFeedback.getOptions().duration);
  }
  function presentDraw({ group, key, itemName, icon } = {}) {
    if (!group || !key) return;
    dismiss();
    const p = DesktopUI.getPreferences();
    if (!p.itemFx || p.motion === "off") return;
    const resolvedName =
      itemName ||
      (typeof ITEM_DEFS !== "undefined" ? ITEM_DEFS[key]?.name : "") ||
      key;
    const resolvedIcon =
      icon ||
      (typeof itemIconDataUrl === "function" ? itemIconDataUrl(key) : "");
    const holdDuration = ClassroomFeedback.getOptions().duration;
    priorFocus = document.activeElement;
    if (
      window.godpowerDesktop?.role === "main" &&
      typeof window.godpowerDesktop.showItemDrawFx === "function"
    ) {
      window.godpowerDesktop.showItemDrawFx({
        groupName: String(group.name || ""),
        groupAvatarDataUrl: avatarFor(group),
        key: String(key),
        itemName: String(resolvedName),
        icon: resolvedIcon,
        reelIcons: sampleReelIcons(key, 10),
        effects: {
          style:
            typeof globalThis.randomEffectStyle === "function"
              ? globalThis.randomEffectStyle()
              : "aurora",
          duration: holdDuration,
        },
      });
      return;
    }
    const reduced =
      p.systemMotion &&
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    dialog = document.createElement("dialog");
    dialog.className = "hand-item-cinematic item-draw-cinematic";
    dialog.setAttribute("aria-label", "道具抽取结果");
    dialog.innerHTML = `<div class="idc-surface"><small class="idc-eyebrow">ITEM DRAW · 点名抽道具</small><div class="idc-group">${avatarMarkup(avatarFor(group))}<h2>${escapeHtml(group.name || "")}</h2></div><div class="idc-reel${reduced ? " revealed" : ""}" aria-live="polite"></div><strong class="idc-name">${reduced ? escapeHtml(resolvedName) : "正在抽取道具…"}</strong><p class="idc-sub">${reduced ? "已存入道具栏" : "命运转盘滚动中"}</p></div><button type="button" class="btn ui-cinematic-skip">继续课堂 · 跳过特效</button>`;
    dialog.querySelector(".ui-cinematic-skip").onclick = dismiss;
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      dismiss();
    });
    document.body.append(dialog);
    const reel = dialog.querySelector(".idc-reel");
    const nameNode = dialog.querySelector(".idc-name");
    const subNode = dialog.querySelector(".idc-sub");
    const revealFinal = () => {
      clearInterval(spinTimer);
      spinTimer = null;
      if (!dialog) return;
      reel.innerHTML = drawVisualMarkup(key, resolvedIcon, resolvedName);
      reel.classList.add("revealed");
      nameNode.textContent = resolvedName;
      subNode.textContent = "已存入道具栏";
      if (typeof playSound === "function") void playSound("item_draw_reveal");
      timer = setTimeout(dismiss, holdDuration);
    };
    dialog.showModal();
    if (reduced) {
      revealFinal();
      return;
    }
    const spinKeys = sampleReelKeys(key, 10);
    let idx = 0;
    reel.innerHTML = drawVisualMarkup(
      spinKeys[0] || key,
      resolvedIcon,
      resolvedName,
    );
    if (typeof playSound === "function") void playSound("item_draw_start");
    if (spinKeys.length > 1) {
      spinTimer = setInterval(() => {
        idx = (idx + 1) % spinKeys.length;
        if (dialog) reel.innerHTML = drawVisualMarkup(spinKeys[idx], "", "");
      }, 85);
    }
    revealTimer = setTimeout(() => {
      revealTimer = null;
      revealFinal();
    }, 900);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) dismiss();
  });
  Reliability.onDefenseInvalidation(dismiss);
  return { mark, take, present, presentDraw, dismiss, payload };
})();

globalThis.ScoreCardMotion = (() => {
  const sessions = new Map();
  const duration = 1900;
  function enabled() {
    const p = DesktopUI.getPreferences();
    return (
      currentView === "battle" &&
      p.motion !== "off" &&
      !(
        p.systemMotion && matchMedia("(prefers-reduced-motion: reduce)").matches
      )
    );
  }
  function remove(session) {
    session.nodes?.forEach((n) => n.remove());
    session.hidden?.classList.remove("score-motion-hidden");
    session.nodes = null;
    session.hidden = null;
  }
  function measure(card) {
    const score = card?.querySelector(".row-score");
    if (!score) return null;
    const cardRect = card.getBoundingClientRect(),
      scoreRect = score.getBoundingClientRect();
    return {
      card,
      x:
        scoreRect.left +
        scoreRect.width / 2 -
        cardRect.left -
        cardRect.width / 2,
      y:
        scoreRect.top +
        scoreRect.height / 2 -
        cardRect.top -
        cardRect.height / 2,
    };
  }
  function mount(session, card, measured) {
    remove(session);
    if (!card) return;
    const score = card.querySelector(".row-score");
    if (!score) return;
    const point = measured?.card === card ? measured : measure(card);
    if (!point) return;
    const { x, y } = point;
    const layer = document.createElement("div");
    layer.className = "score-card-wash";
    const number = document.createElement("div");
    number.className = "score-card-number";
    layer.style.background = session.color;
    number.style.color = session.ink;
    number.innerHTML = "<span></span><small></small>";
    number.firstChild.textContent = `${session.to}分`;
    number.lastChild.textContent = `${session.to - session.from > 0 ? "+" : ""}${session.to - session.from}`;
    score.classList.add("score-motion-hidden");
    session.hidden = score;
    session.nodes = [layer, number];
    card.append(layer, number);
    const elapsed = Math.max(0, performance.now() - session.started);
    const wash = layer.animate(
      [
        { opacity: 0, transform: "scale(.96)" },
        { opacity: 0.9, transform: "scale(1)", offset: 0.23 },
        { opacity: 0.9, transform: "scale(1)", offset: 0.78 },
        { opacity: 0, transform: "scale(.96)" },
      ],
      { duration, fill: "both", easing: "ease-in-out" },
    );
    const move = number.animate(
      [
        {
          transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(.6)`,
          opacity: 0,
        },
        {
          transform: "translate(-50%,-50%) scale(1)",
          opacity: 1,
          offset: 0.25,
        },
        {
          transform: "translate(-50%,-50%) scale(1)",
          opacity: 1,
          offset: 0.76,
        },
        {
          transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(.6)`,
          opacity: 0,
        },
      ],
      { duration, fill: "both", easing: "ease-in-out" },
    );
    wash.currentTime = elapsed;
    move.currentTime = elapsed;
    // The exact result and signed delta stay readable; no per-frame text writes.
  }

  function finish(session) {
    if (sessions.get(String(session.id)) !== session) return;
    sessions.delete(String(session.id));
    remove(session);
    const g = state.groups.find((g) => g.id === session.id);
    if (g) g.displayScore = g.score;
    const score = document.getElementById("score-val-" + session.id);
    if (score && g) score.textContent = g.score + "分";
    itemScoreDisplayHold.delete(String(session.id));
    // A multi-target attack completes as one visual batch.
    if (!sessions.size) {
      renderChart();
      renderDashboard();
      updateHeaderStats();
    }
    session.done?.();
  }
  function play(updates, done) {
    let left = updates.length;
    if (!left) {
      done?.();
      return;
    }
    // Read all layout once before any card gets an animated overlay.
    const positions = new Map();
    if (enabled())
      for (const update of updates) {
        if (update.start === update.target) continue;
        const point = measure(
          document.querySelector(
            `#groupList [data-group-id="${update.groupId}"]`,
          ),
        );
        if (point) positions.set(update.groupId, point);
      }
    for (const update of updates) {
      const g = state.groups.find((g) => g.id === update.groupId);
      if (typeof IslandFx !== "undefined" && update.target !== update.start) {
        IslandFx.scorePopup(update.groupId, update.target - update.start);
      }
      if (!g || !enabled() || update.start === update.target) {
        if (g) {
          const prior = sessions.get(String(g.id));
          if (prior) {
            clearTimeout(prior.timer);
            finish(prior);
          }
          g.displayScore = g.score;
          itemScoreDisplayHold.delete(String(g.id));
          const score = document.getElementById("score-val-" + g.id);
          if (score) score.textContent = g.score + "分";
        }
        if (--left === 0) done?.();
        continue;
      }
      const prior = sessions.get(String(g.id));
      if (prior) {
        clearTimeout(prior.timer);
        remove(prior);
        prior.done?.();
      }
      const color = (
        GodpowerUIModel.crestColors || GodpowerUIModel.scoreColors
      )(g.color);
      const session = {
        id: g.id,
        from: update.start,
        to: update.target,
        color: color.background,
        ink: color.foreground,
        started: performance.now(),
        done: () => {
          if (--left === 0) done?.();
        },
      };
      sessions.set(String(g.id), session);
      g.displayScore = update.start;
      itemScoreDisplayHold.set(String(g.id), update.start);
      const point = positions.get(g.id);
      mount(
        session,
        point?.card.isConnected
          ? point.card
          : document.querySelector(`#groupList [data-group-id="${g.id}"]`),
        point,
      );
      session.timer = setTimeout(() => finish(session), duration + 40);
    }
  }
  function restore(card, id) {
    const session = sessions.get(String(id));
    if (session) mount(session, card);
  }
  function restoreBatch(pairs) {
    if (!Array.isArray(pairs) || !pairs.length || !sessions.size) return;
    const active = [];
    for (let i = 0; i < pairs.length; i++) {
      const pair = pairs[i];
      const session = pair && sessions.get(String(pair.id));
      if (session && pair.card) active.push({ session, card: pair.card });
    }
    if (!active.length) return;
    for (let i = 0; i < active.length; i++) remove(active[i].session);
    // Pure READ pass: measure all card/score rects before mounting overlays.
    const measured = new Array(active.length);
    for (let i = 0; i < active.length; i++) {
      measured[i] = measure(active[i].card);
    }
    // Pure WRITE pass: mount overlays with pre-measured offsets.
    for (let i = 0; i < active.length; i++) {
      mount(active[i].session, active[i].card, measured[i]);
    }
  }
  function cancel() {
    for (const session of [...sessions.values()]) {
      clearTimeout(session.timer);
      finish(session);
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancel();
  });
  return { play, restore, restoreBatch, measure, mount, cancel };
})();
