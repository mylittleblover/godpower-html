/* Finite visual sessions: no scores, inventory or random results are calculated here. */
const BattleMotion = (() => {
  const sessions = new Map(),
    draws = new Map();
  const duration = 1700,
    fade = 600;
  function enabled(requireBattle = true) {
    const p = DesktopUI.getPreferences();
    return (
      (!requireBattle || currentView === "battle") &&
      p.itemFx &&
      p.motion !== "off" &&
      !(
        p.systemMotion && matchMedia("(prefers-reduced-motion: reduce)").matches
      )
    );
  }
  function mount(session, card, preview = false) {
    if (!card || !enabled(!preview)) return;
    const node = document.createElement("div");
    node.className = "bm-layer";
    node.dataset.bmKey = session.id;
    node.dataset.kind = session.kind;
    node.dataset.family = session.family;
    node.style.setProperty("--bm-color", session.color);
    const badge = document.createElement("div");
    badge.className = "bm-badge";
    badge.innerHTML = `<span>${ITEM_DEFS[session.key] ? itemVisual(session.key) : "✦"}</span><b>${escapeHtml(session.label)}</b>`;
    node.append(badge);
    const simple = DesktopUI.getPreferences().motion === "simple";
    // Keep multi-target hits inside their cards; only the caster gets four sparks.
    if (!simple && session.kind === "use") {
      const shards = document.createElement("i");
      shards.className = "bm-shards";
      for (let n = 0; n < 4; n++) {
        const shard = document.createElement("u");
        shard.style.setProperty("--a", `${n * 90}deg`);
        shards.append(shard);
      }
      node.append(shards);
    }
    card.append(node);
    node.animate(
      simple
        ? [
            { opacity: 0 },
            { opacity: 1, offset: 0.18 },
            { opacity: 1, offset: 0.64 },
            { opacity: 0 },
          ]
        : [
            { opacity: 0 },
            { opacity: 1, offset: 0.18 },
            { opacity: 1, offset: 0.64 },
            { opacity: 0 },
          ],
      { duration, easing: "cubic-bezier(.22,.7,.25,1)", fill: "both" },
    ).currentTime = Math.max(0, performance.now() - session.started);
    return node;
  }
  const FAMILY_RULES = [
    [/fire/, "fire"],
    [/ice/, "ice"],
    [/lightning/, "lightning"],
    [/green|red|spiny|shell/, "shell"],
    [/bomb/, "bomb"],
    [/boomerang/, "boomerang"],
    [/banana/, "banana"],
    [/horn/, "horn"],
    [/blooper/, "ink"],
    [/boo/, "ghost"],
    [/hammer/, "hammer"],
    [/bullet/, "bullet"],
    [/kamek/, "kamek"],
    [/item_?box/, "box"],
    [/question/, "mystery"],
    [/star|mega|power|mushroom|feather|coin/, "buff"],
  ];
  const KEY_ALIASES = {
    green: "green_shell",
    red: "red_shell",
    spiny: "spiny_shell",
    horn: "super_horn",
    bomb: "bob_omb",
    mega: "giant_mushroom",
    power: "power_mushroom",
    bullet: "bullet_bill",
  };
  function styleFor(key, kind) {
    const family =
      FAMILY_RULES.find(([pattern]) => pattern.test(key))?.[1] || "pulse";
    const color =
      kind === "defend"
        ? "#249ad0"
        : kind === "heal"
          ? "#1caa73"
          : CARD_HIT_COLOR[key] ||
            CARD_HIT_COLOR[KEY_ALIASES[key]] ||
            (family === "buff" ? "#20a47a" : "#e97359");
    return { family, color };
  }
  function preview(card, key, options = {}) {
    if (!card || !ITEM_DEFS[key]) return () => {};
    const opts = options && typeof options === "object" ? options : {};
    const kind = typeof opts.kind === "string" && opts.kind ? opts.kind : "use";
    const defaultLabel =
      kind === "defend"
        ? "防御成功 · " + ITEM_DEFS[key].name
        : kind === "heal"
          ? "恢复 · " + ITEM_DEFS[key].name
          : kind === "hit"
            ? "受到 · " + ITEM_DEFS[key].name
            : ITEM_DEFS[key].name + " · 发动示例";
    const label =
      typeof opts.label === "string" && opts.label.trim()
        ? opts.label
        : defaultLabel;
    const node = mount(
      {
        id: "preview",
        key,
        kind,
        ...styleFor(key, kind),
        label,
        started: performance.now(),
      },
      card,
      true,
    );
    let disposed = false;
    const release = () => {
      if (disposed || !node) return;
      disposed = true;
      node.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      node.remove();
    };
    node
      ?.getAnimations()[0]
      ?.finished.catch(() => {})
      .finally(release);
    return release;
  }
  let lastCasterId = null;
  let lastCasterAt = 0;
  function show(kind, gid, key, label) {
    if (!enabled()) return;
    if (kind === "use") {
      lastCasterId = gid;
      lastCasterAt = performance.now();
    } else if (
      (kind === "hit" || kind === "defend") &&
      lastCasterId != null &&
      String(lastCasterId) !== String(gid) &&
      performance.now() - lastCasterAt < 2400 &&
      typeof IslandFx !== "undefined"
    ) {
      const fx = styleFor(key, kind);
      IslandFx.projectile(lastCasterId, gid, { color: fx.color, kind });
    }
    const id = String(gid) + ":" + kind,
      prior = sessions.get(id);
    if (prior) clearTimeout(prior.timer);
    document.querySelectorAll(".bm-layer").forEach((el) => {
      if (el.dataset.bmKey === id) {
        el.getAnimations().forEach((a) => a.cancel());
        el.remove();
      }
    });
    const { family, color } = styleFor(key, kind);
    const session = {
      id,
      gid,
      key,
      kind,
      family,
      color,
      label:
        label ||
        (kind === "use"
          ? "发动 · "
          : kind === "defend"
            ? "防御成功 · "
            : kind === "heal"
              ? "恢复 · "
              : "受到 · ") + (ITEM_DEFS[key]?.name || "状态变化"),
      started: performance.now(),
    };
    session.timer = setTimeout(() => {
      if (sessions.get(id) !== session) return;
      sessions.delete(id);
      document.querySelectorAll(".bm-layer").forEach((el) => {
        if (el.dataset.bmKey === id) el.remove();
      });
    }, duration + 40);
    sessions.set(id, session);
    mount(
      session,
      document.querySelector(
        `#groupList [data-group-id="${CSS.escape(String(gid))}"]`,
      ),
    );
  }
  function restore(card, gid) {
    for (const session of sessions.values())
      if (
        String(session.gid) === String(gid) &&
        performance.now() - session.started < duration
      )
        mount(session, card);
    const draw = draws.get(String(gid));
    if (draw && !draw.isConnected && currentView === "battle") {
      card.classList.add("item-draw-spinning");
      card.classList.toggle("bm-draw-fading", draw.dataset.fading === "true");
      card.append(draw);
    }
  }
  function event(type, detail) {
    if (type === "ITEM_USE_START") show("use", detail.groupId, detail.key);
    else if (type === "ITEM_EFFECT_EXPIRED")
      show("expired", detail.groupId, detail.key, "持续状态已解除");
    else if (type === "ITEM_EFFECT_APPLIED")
      show("applied", detail.groupId, detail.key, "持续状态已更新");
    else if (type === "ITEM_QUEUE_PROMOTED")
      show("queue", detail.groupId, detail.key, "次要道具晋升主要队列");
  }
  function clear() {
    for (const s of sessions.values()) clearTimeout(s.timer);
    sessions.clear();
    document.querySelectorAll(".bm-layer").forEach((el) => {
      el.getAnimations().forEach((a) => a.cancel());
      el.remove();
    });
    for (const node of draws.values()) {
      node.parentElement?.classList.remove(
        "item-draw-spinning",
        "bm-draw-fading",
      );
      node.remove();
    }
    draws.clear();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clear();
  });
  const api = {
    preview,
    show,
    restore,
    event,
    clear,
    duration,
    fade,
    enterDrawContent: (node) => {
      if (!node || !enabled()) return;
      node.animate(
        [
          { opacity: 0, translate: "0 7px" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 380, easing: "cubic-bezier(.18,.75,.25,1)" },
      );
    },
    trackDraw: (id, node) => {
      draws.set(String(id), node);
      if (enabled()) {
        node.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 380,
          easing: "cubic-bezier(.18,.75,.25,1)",
        });
        node.querySelectorAll(".r-icon,.r-name,.r-hint").forEach((el, i) =>
          el.animate(
            [
              { opacity: 0, translate: "0 5px" },
              { opacity: 1, translate: "0 0" },
            ],
            {
              duration: 400,
              delay: 60 + i * 60,
              fill: "backwards",
              easing: "cubic-bezier(.18,.75,.25,1)",
            },
          ),
        );
      }
    },
    fadeDraw: (node, preReadOpacity) => {
      const opacity =
        preReadOpacity !== undefined
          ? preReadOpacity
          : getComputedStyle(node).opacity;
      node.dataset.fading = "true";
      node.parentElement?.classList.add("bm-draw-fading");
      node.getAnimations().forEach((a) => a.cancel());
      node.style.setProperty("animation", "none", "important");
      if (enabled())
        node.animate([{ opacity }, { opacity: 0 }], {
          duration: 620,
          easing: "cubic-bezier(.22,.7,.25,1)",
          fill: "forwards",
        });
      else node.style.opacity = "0";
    },
    fadeDraws: (nodes) => {
      const list = Array.from(nodes || []).filter(Boolean);
      if (!list.length) return;
      // Pure READ pass: sample computed opacity across all overlays before adding bm-draw-fading.
      const opacities = new Array(list.length);
      for (let i = 0; i < list.length; i++) {
        opacities[i] = getComputedStyle(list[i]).opacity;
      }
      // Pure WRITE pass: invoke api.fadeDraw so external hooks on BattleMotion.fadeDraw stay intact.
      for (let i = 0; i < list.length; i++) {
        api.fadeDraw(list[i], opacities[i]);
      }
    },
    releaseDraw: (id, node) => {
      if (draws.get(String(id)) === node) draws.delete(String(id));
    },
    activeCount: () => sessions.size,
  };
  return api;
})();
