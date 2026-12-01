/* Read-only item reference and interactive 28-item sandbox; never invokes classroom commands. */
const GameplayItemDialog = (() => {
  let dialog,
    key = null,
    sandbox = null,
    releasePreviews = [],
    releasePage = null;

  function themeIcon(name) {
    return typeof window.GodpowerTheme?.icon === "function"
      ? window.GodpowerTheme.icon(name)
      : "";
  }

  function stopPreview() {
    while (releasePreviews.length) {
      const dispose = releasePreviews.pop();
      try {
        dispose();
      } catch (_) {}
    }
    if (dialog) {
      dialog.querySelectorAll(".bm-layer").forEach((node) => {
        node.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        node.remove();
      });
    }
  }

  function close() {
    if (!dialog?.open) return;
    stopPreview();
    DesktopUI.dismissWindow(dialog, () => {
      const release = releasePage;
      releasePage = null;
      if (release) release();
      else {
        dialog.close();
        key = null;
        sandbox = null;
      }
    });
  }

  function motionAllowed() {
    const p = DesktopUI.getPreferences();
    return (
      p.itemFx &&
      p.motion !== "off" &&
      !(
        p.systemMotion && matchMedia("(prefers-reduced-motion: reduce)").matches
      )
    );
  }

  function playOptionalAudio(soundSlots) {
    if (!Array.isArray(soundSlots) || !soundSlots.length) return;
    if (typeof playSound !== "function") return;
    try {
      playSound(soundSlots[0]);
    } catch (_) {}
  }

  function playStepMotion(result) {
    stopPreview();
    if (!key || !dialog?.open) return;
    const outcomes = Array.isArray(result?.outcomes) ? result.outcomes : [];
    let mountedAny = false;
    for (const outcome of outcomes) {
      const card = dialog.querySelector(
        `.gameplay-demo-card[data-demo-group-id="${CSS.escape(String(outcome.groupId))}"]`,
      );
      if (!card) continue;
      const motionKey = ITEM_DEFS[outcome.motionKey] ? outcome.motionKey : key;
      const dispose = BattleMotion.preview(card, motionKey, {
        kind: outcome.motionKind || "use",
        label: outcome.motionLabel || "",
      });
      releasePreviews.push(dispose);
      mountedAny = true;
    }
    if (!mountedAny) {
      const fallbackCard =
        dialog.querySelector(
          `.gameplay-demo-card[data-demo-group-id="${CSS.escape(String(result?.casterId ?? ""))}"]`,
        ) || dialog.querySelector(".gameplay-demo-card");
      if (fallbackCard) {
        releasePreviews.push(BattleMotion.preview(fallbackCard, key));
      }
    }
  }

  /* Graceful single-card fallback used only if ItemDemoSandbox is not loaded. */
  function buildFallbackCard(itemKey) {
    const card = document.createElement("div");
    card.className = "group-row-card battle-card gameplay-demo-card";
    card.style.setProperty("--group-color", "#19c8b9");
    card.style.setProperty("--group-contrast", "#fff");
    card.style.setProperty("--group-badge-color", "#19c8b9");
    const group = {
      id: -1,
      name: "演示小组",
      color: "#19c8b9",
      score: 100,
      displayScore: 100,
      members: [],
      inventory: [{ key: itemKey, charges: ITEM_DEFS[itemKey].charges || 1 }],
      selectedOpt: "",
      allIn: false,
      resultText: "效果示例",
      competitionEffects: {},
    };
    card.innerHTML = GodPowerBattleCardView.render(
      group,
      {
        roundActive: false,
        evaluated: true,
        isLocked: true,
        sortLabel: "编号",
      },
      {
        badge: { foreground: "#fff", background: "#19c8b9" },
        escapeHtml,
        itemVisual,
        itemName: (k) => ITEM_DEFS[k]?.name || "",
        groupNumber: () => "01",
      },
    );
    for (const node of [card, ...card.querySelectorAll("*")]) {
      for (const attribute of [...node.attributes])
        if (/^on/i.test(attribute.name) || attribute.name === "id")
          node.removeAttribute(attribute.name);
      if (node.matches("button,input,select")) node.disabled = true;
    }
    card.inert = true;
    return card;
  }

  function renderSandboxCard(g, snap, outcomeMap) {
    const card = document.createElement("div");
    const outcome = outcomeMap.get(g.id) || null;
    const isCaster = g.id === snap.casterId;
    card.className = "group-row-card battle-card gameplay-demo-card";
    if (isCaster) card.classList.add("is-caster");
    if (outcome) card.classList.add("is-affected");
    if (snap.blooperMasked) card.classList.add("is-masked");
    card.dataset.demoGroupId = String(g.id);

    const crest = (GodpowerUIModel.crestColors || GodpowerUIModel.badgeColors)(
      g.color,
    );
    const scorePalette = GodpowerUIModel.scoreColors(g.color);
    card.style.setProperty("--group-color", g.color);
    card.style.setProperty("--group-contrast", crest.foreground);
    card.style.setProperty("--group-badge-color", crest.background);

    const rankShift =
      g.rankDelta > 0
        ? `<span class="gameplay-demo-rank-shift" data-dir="up">↑${g.rankDelta}</span>`
        : g.rankDelta < 0
          ? `<span class="gameplay-demo-rank-shift" data-dir="down">↓${Math.abs(g.rankDelta)}</span>`
          : "";

    let roleBadge = "";
    if (isCaster) {
      const roleLabel =
        snap.scenario.mode === "defense" ? "受袭防守组" : "发动组";
      roleBadge = `<span class="gameplay-demo-role" data-role="caster">${escapeHtml(roleLabel)}</span>`;
    } else if (g.note) {
      roleBadge = `<span class="gameplay-demo-role" data-role="note">${escapeHtml(g.note)}</span>`;
    }

    const negAttr =
      !snap.blooperMasked && Number(g.score) < 0 ? ' data-negative="true"' : "";
    const scoreText = snap.blooperMasked ? "???" : `${g.score}分`;
    const deltaHtml = outcome?.badgeText
      ? `<span class="gameplay-demo-delta" data-tone="${escapeHtml(outcome.badgeTone || "neutral")}">${outcome.badgeTone === "defense" ? `<span class="gameplay-demo-inline-icon">${themeIcon("shield")}</span>` : ""}${escapeHtml(outcome.badgeText)}</span>`
      : "";

    const slotsHtml = [0, 1, 2]
      .map((slotIndex) => {
        const it = g.inventory?.[slotIndex];
        const slotRoleClass = slotIndex === 0 ? "is-primary" : "is-secondary";
        const lockedClass = slotIndex === 0 && g.slotLocked ? " is-locked" : "";
        if (!it) {
          return `<div class="gameplay-demo-slot ${slotRoleClass} is-empty" title="${slotIndex === 0 ? "主栏（空）" : "次要栏（空）"}"><span>＋</span></div>`;
        }
        const name = ITEM_DEFS[it.key]?.name || it.key;
        const lockNote =
          slotIndex === 0 && g.slotLocked ? "（状态锁定中）" : "";
        const chargeHtml =
          Number(it.charges) > 1
            ? `<span class="gameplay-demo-charges">${it.charges}</span>`
            : "";
        return `<div class="gameplay-demo-slot ${slotRoleClass}${lockedClass}" title="${escapeHtml(name + lockNote)}">${itemVisual(it.key)}${chargeHtml}</div>`;
      })
      .join("");

    const statusPills = [
      ...(g.statusLabels || []).map(
        (label) =>
          `<span class="gameplay-demo-status-pill" data-tone="status">${escapeHtml(label)}</span>`,
      ),
      ...(g.extraBadges || []).map(
        (badge) =>
          `<span class="gameplay-demo-status-pill" data-tone="${escapeHtml(badge.key)}">${escapeHtml(badge.label)}</span>`,
      ),
    ].join("");

    card.innerHTML = `
      <div class="gameplay-demo-card-top">
        <div class="gameplay-demo-rank-box">
          <span class="gameplay-demo-rank" data-rank="${g.rank}">#${g.rank}</span>
          ${rankShift}
        </div>
        <div class="gameplay-demo-no">${escapeHtml(g.no)}</div>
        <div class="gameplay-demo-identity">
          <div class="gameplay-demo-name-row">
            <strong class="gameplay-demo-name">${escapeHtml(g.name)}</strong>
            ${roleBadge}
          </div>
        </div>
        <div class="gameplay-demo-score-wrap">
          <span class="gameplay-demo-score score-capsule"${negAttr} style="--score-capsule-bg:${scorePalette.background || g.color}">${escapeHtml(scoreText)}</span>
          ${deltaHtml}
        </div>
      </div>
      <div class="gameplay-demo-card-bottom">
        <div class="gameplay-demo-slots" aria-label="道具栏">${slotsHtml}</div>
        <div class="gameplay-demo-statuses">${statusPills}</div>
      </div>
    `;

    (g.activeAuras || []).forEach((aura, index) => {
      const ring = document.createElement("div");
      ring.className = `persistent-aura aura-${aura}${index ? " aura-stacked" : ""}`;
      ring.style.inset = `${-4 - index * 5}px`;
      card.append(ring);
    });

    return card;
  }

  function renderSandbox(lastStep = null) {
    const Sandbox = globalThis.ItemDemoSandbox;
    const host = dialog.querySelector("[data-item-demo-host]");
    const playBtn = dialog.querySelector("[data-item-preview-play]");
    const motionHint = dialog.querySelector("[data-item-motion-hint]");
    const hasMotion = motionAllowed();

    if (motionHint) {
      motionHint.hidden = hasMotion;
    }

    if (!Sandbox || !sandbox) {
      host.replaceChildren(buildFallbackCard(key));
      playBtn.disabled = false;
      playBtn.textContent = "重播卡片效果";
      return;
    }

    const snap = Sandbox.snapshot(sandbox);
    const scenarios = Sandbox.listScenarios(key);
    const stepData = lastStep || snap.lastResult;
    const displayGroups =
      stepData && Array.isArray(stepData.after) ? stepData.after : snap.groups;
    const outcomeMap = new Map(
      (stepData?.outcomes || []).map((o) => [o.groupId, o]),
    );

    playBtn.disabled = false;
    if (snap.canStep) {
      if (snap.stepCount === 0) {
        const baseText =
          snap.scenario.mode === "defense" ? "触发敌方来袭" : "发动演示";
        playBtn.innerHTML = `<span class="gameplay-demo-btn-icon">${themeIcon("play")}</span><span>${
          snap.remainingCharges > 1
            ? `${baseText} (共${snap.remainingCharges}次)`
            : baseText
        }</span>`;
      } else {
        const contText =
          snap.scenario.mode === "defense" ? "继续受击防御" : "继续发射";
        playBtn.innerHTML = `<span class="gameplay-demo-btn-icon">${themeIcon("play")}</span><span>${contText} (剩${snap.remainingCharges}次)</span>`;
      }
    } else {
      playBtn.innerHTML = `<span class="gameplay-demo-btn-icon">${themeIcon("restart")}</span><span>重新演示</span>`;
    }

    const rerollBtn = dialog.querySelector("[data-demo-reroll]");
    if (rerollBtn) {
      rerollBtn.hidden = !Sandbox.isRandomItem(key);
    }

    const mkwBadge = dialog.querySelector("[data-demo-mkw-badge]");
    if (mkwBadge) {
      const mkwLabel = stepData?.mkwParam?.label || "";
      mkwBadge.hidden = !mkwLabel;
      mkwBadge.textContent = mkwLabel;
    }

    const scenarioHost = dialog.querySelector("[data-demo-scenarios]");
    if (scenarioHost) {
      scenarioHost.innerHTML = `
        <div class="gameplay-demo-scenario-pills">
          ${scenarios
            .map(
              (sc) =>
                `<button type="button" class="btn btn-sm gameplay-demo-scenario-btn${sc.id === snap.scenarioId ? " is-active" : ""}" data-demo-scenario="${escapeHtml(sc.id)}" aria-pressed="${sc.id === snap.scenarioId}">${escapeHtml(sc.label)}</button>`,
            )
            .join("")}
        </div>
        <p class="gameplay-demo-scenario-note">${escapeHtml(snap.scenario.summary)}</p>
      `;
    }

    const followUpHost = dialog.querySelector("[data-demo-followups]");
    if (followUpHost) {
      if (snap.actions.length) {
        followUpHost.hidden = false;
        followUpHost.innerHTML = `
          <span class="gameplay-demo-followup-label">互动演练：</span>
          <div class="gameplay-demo-followup-btns">
            ${snap.actions
              .map(
                (act) =>
                  `<button type="button" class="btn btn-sm gameplay-demo-followup-btn" data-demo-followup="${escapeHtml(act.id)}" data-tone="${escapeHtml(act.tone || "neutral")}" title="${escapeHtml(act.hint || "")}">${escapeHtml(act.label)}</button>`,
              )
              .join("")}
          </div>
        `;
      } else {
        followUpHost.hidden = true;
        followUpHost.innerHTML = "";
      }
    }

    const arenaWrap = document.createElement("div");
    arenaWrap.className = "gameplay-demo-stage";

    if (snap.blooperMasked && snap.blooperInfo) {
      const veilBanner = document.createElement("div");
      veilBanner.className = "gameplay-demo-ink-banner";
      veilBanner.innerHTML = `<strong>墨汁遮蔽生效中</strong><span>MKW Rank ${snap.blooperInfo.rank} · InkLevel ${snap.blooperInfo.inkLevel} · 持续 ${snap.blooperInfo.durationSec}s（三档：120s / 90s / 60s）· 沙盒 6 组比分已隐藏为 ???</span>`;
      arenaWrap.append(veilBanner);
    }

    const arena = document.createElement("div");
    arena.className = "gameplay-demo-arena";
    if (snap.blooperMasked) arena.classList.add("is-blooper-masked");
    for (const g of displayGroups) {
      arena.append(renderSandboxCard(g, snap, outcomeMap));
    }
    arenaWrap.append(arena);

    const logBox = document.createElement("div");
    logBox.className = "gameplay-demo-log";
    const entries =
      stepData &&
      Array.isArray(stepData.logEntries) &&
      stepData.logEntries.length
        ? stepData.logEntries
        : [
            `就绪状态：点击上方「${snap.scenario.mode === "defense" ? "触发敌方来袭" : "发动演示"}」，观察真实分数公式、排名变化、防御判定与状态结算。`,
          ];
    const stepTag = stepData
      ? `第 ${Math.max(1, stepData.stepCount || snap.stepCount)} 步 · ${stepData.actionLabel}`
      : "初始局势 · 待发动";
    logBox.innerHTML = `
      <div class="gameplay-demo-log-head">
        <strong>效果实录</strong>
        <span class="gameplay-demo-log-step">${escapeHtml(stepTag)}</span>
      </div>
      <ul class="gameplay-demo-log-list">
        ${entries.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
      </ul>
    `;
    arenaWrap.append(logBox);

    host.replaceChildren(arenaWrap);
  }

  function executePrimaryStep({ playAudio = false } = {}) {
    if (!key || !dialog?.open) return;
    const Sandbox = globalThis.ItemDemoSandbox;
    if (!Sandbox || !sandbox) {
      stopPreview();
      const card = dialog.querySelector(".gameplay-demo-card");
      if (card) releasePreviews.push(BattleMotion.preview(card, key));
      return;
    }
    const result = Sandbox.step(sandbox, { autoReset: true });
    renderSandbox(result);
    playStepMotion(result);
    if (playAudio) playOptionalAudio(result.soundSlots);
  }

  function executeFollowUp(actionId) {
    if (!key || !dialog?.open || !sandbox || !globalThis.ItemDemoSandbox)
      return;
    const result = globalThis.ItemDemoSandbox.runFollowUp(sandbox, actionId);
    renderSandbox(result);
    playStepMotion(result);
    playOptionalAudio(result.soundSlots);
  }

  function replay() {
    executePrimaryStep({ playAudio: false });
  }

  function mount() {
    if (dialog) return;
    dialog = document.createElement("dialog");
    dialog.id = "gameplayItemDialog";
    dialog.className = "gameplay-item-dialog";
    dialog.setAttribute("aria-labelledby", "gameplayItemTitle");
    const closeIcon = themeIcon("close") || "×";
    const restartIcon = themeIcon("restart");
    const diceIcon = themeIcon("casino");
    dialog.innerHTML = `
      <section class="ui-function-surface gameplay-item-surface">
        <header>
          <div class="item-reference-icon" data-item-dialog-icon></div>
          <div class="gameplay-item-title-block">
            <div class="gameplay-item-kicker-row">
              <span class="ui-muted">道具说明 · 真实机制沙盒</span>
              <span class="gameplay-item-category-chip" data-item-dialog-category></span>
            </div>
            <h3 id="gameplayItemTitle"></h3>
          </div>
          <button type="button" class="item-close ui-window-close" data-ui-window-close="true" data-item-dialog-close aria-label="关闭道具说明">${closeIcon}</button>
        </header>

        <div class="gameplay-item-rules-grid">
          <section class="gameplay-item-section gameplay-item-rule-card">
            <h4>实际效果</h4>
            <p data-item-dialog-effect></p>
          </section>
          <section class="gameplay-item-section gameplay-item-rule-card">
            <h4>使用技巧</h4>
            <p data-item-dialog-tip></p>
            <p class="ui-muted gameplay-item-funny" data-item-dialog-funny></p>
          </section>
        </div>

        <section class="gameplay-item-section gameplay-demo-section">
          <div class="gameplay-demo-heading">
            <div class="gameplay-demo-heading-copy">
              <div class="gameplay-demo-heading-title">
                <h4>真实效果交互沙盒</h4>
                <span class="gameplay-demo-mkw-badge" data-demo-mkw-badge hidden></span>
              </div>
              <p class="ui-muted">6 组真实规则演算，不影响课堂正式积分、库存与历史。<span class="gameplay-demo-motion-hint" data-item-motion-hint hidden>（动效已关闭，规则演算仍可交互）</span></p>
            </div>
            <div class="gameplay-demo-toolbar">
              <button type="button" class="btn btn-primary gameplay-demo-play" data-item-preview-play>发动演示</button>
              <button type="button" class="btn btn-sm gameplay-demo-secondary" data-demo-reroll hidden><span class="gameplay-demo-btn-icon">${diceIcon}</span><span>换随机结果</span></button>
              <button type="button" class="btn btn-sm gameplay-demo-secondary" data-demo-reset><span class="gameplay-demo-btn-icon">${restartIcon}</span><span>重置沙盒</span></button>
            </div>
          </div>
          <div class="gameplay-demo-scenarios" data-demo-scenarios></div>
          <div class="gameplay-demo-followups" data-demo-followups hidden></div>
          <div data-item-demo-host></div>
        </section>
      </section>
    `;

    dialog.addEventListener("click", (event) => {
      const target = event.target.closest("button");
      if (!target || !dialog.contains(target)) return;
      if (target.hasAttribute("data-item-dialog-close")) {
        close();
        return;
      }
      if (target.hasAttribute("data-item-preview-play")) {
        executePrimaryStep({ playAudio: true });
        return;
      }
      if (target.hasAttribute("data-demo-reset")) {
        if (sandbox && globalThis.ItemDemoSandbox) {
          stopPreview();
          globalThis.ItemDemoSandbox.reset(sandbox);
          renderSandbox(null);
        }
        return;
      }
      if (target.hasAttribute("data-demo-reroll")) {
        if (sandbox && globalThis.ItemDemoSandbox) {
          stopPreview();
          globalThis.ItemDemoSandbox.reroll(sandbox);
          executePrimaryStep({ playAudio: true });
        }
        return;
      }
      if (target.hasAttribute("data-demo-scenario")) {
        const scenarioId = target.dataset.demoScenario;
        if (sandbox && globalThis.ItemDemoSandbox && scenarioId) {
          stopPreview();
          globalThis.ItemDemoSandbox.reset(sandbox, { scenarioId });
          renderSandbox(null);
        }
        return;
      }
      if (target.hasAttribute("data-demo-followup")) {
        const actionId = target.dataset.demoFollowup;
        if (actionId) executeFollowUp(actionId);
      }
    });

    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
    window.addEventListener("pagehide", () => {
      stopPreview();
      dialog.close();
    });
    document.body.append(dialog);
  }

  function open(itemKey) {
    if (!ITEM_DEFS[itemKey]) return;
    mount();
    DesktopUI.cancelWindowClose(dialog);
    stopPreview();
    key = itemKey;
    const entry = itemReferenceEntry(itemKey);
    dialog.querySelector("#gameplayItemTitle").textContent =
      entry.definition.name;
    dialog.querySelector("[data-item-dialog-icon]").innerHTML =
      itemVisual(itemKey);
    const catChip = dialog.querySelector("[data-item-dialog-category]");
    if (catChip) {
      catChip.textContent = entry.tag || "道具";
      if (
        typeof ITEM_UI_CATEGORY !== "undefined" &&
        ITEM_UI_CATEGORY[itemKey]
      ) {
        catChip.dataset.itemCategory = ITEM_UI_CATEGORY[itemKey];
      } else {
        delete catChip.dataset.itemCategory;
      }
    }
    dialog.querySelector("[data-item-dialog-effect]").textContent = entry.exact;
    dialog.querySelector("[data-item-dialog-tip]").textContent = entry.tip;
    dialog.querySelector("[data-item-dialog-funny]").textContent = entry.funny;

    const Sandbox = globalThis.ItemDemoSandbox;
    sandbox = Sandbox ? Sandbox.create(itemKey) : null;
    renderSandbox(null);

    if (!releasePage)
      releasePage =
        window.GodPowerPageLifecycle?.current()?.add(() => {
          releasePage = null;
          stopPreview();
          DesktopUI.cancelWindowClose(dialog);
          dialog.close();
          key = null;
          sandbox = null;
        }) || null;

    if (!dialog.open) dialog.showModal();
    const p = DesktopUI.getPreferences();
    const motion =
      p.motion !== "off" &&
      !(
        p.systemMotion && matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    if (motion && p.pageMotion) {
      const style = getComputedStyle(document.documentElement);
      dialog.querySelector(".gameplay-item-surface").animate(
        [
          { opacity: 0, translate: "0 20px" },
          { opacity: 1, translate: "0 0" },
        ],
        {
          duration: 240 / p.speed,
          easing: style.getPropertyValue("--motion-ease").trim(),
          fill: "backwards",
        },
      );
    }
  }

  return Object.freeze({ open, close, replay });
})();
