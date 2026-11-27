/* Archives achievement hall UI & non-blocking achievement unlock banner. */
const AchievementArchiveUI = (() => {
  const CAT_LABELS = Object.freeze({
    all: "全部 60",
    learning: "学习成长",
    competition: "竞技博弈",
    collection: "道具图鉴",
    tactics: "战术对抗",
    honors: "赛季荣誉",
    hidden: "隐藏挑战",
  });
  const CAT_ICONS = Object.freeze({
    learning: "book",
    competition: "trending_up",
    collection: "gift",
    tactics: "bolt",
    honors: "trophy",
    hidden: "lock",
  });

  let activeArchivesTab = "records";
  let selectedGroupUid = "__all__";
  let activeCategory = "all";
  let statusFilter = "all";
  let searchQuery = "";
  let revealHidden = false;
  let lastAchSwitchSig = "";
  let cachedTotalUnlocked = 0;
  let dirty = false;
  let lastKpiSig = "";
  let lastGroupOptionsSig = "";
  let searchTimer = null;

  let toastQueue = [];
  let toastActive = false;
  let toastTimer = null;

  const E = GodpowerUIModel.escapeHtml;

  const glyph = (name) =>
    globalThis.GodpowerTheme?.icon ? globalThis.GodpowerTheme.icon(name) : "";

  function isArchivesVisible() {
    return typeof currentView !== "string" || currentView === "archives";
  }

  function currentThemeId() {
    return globalThis.GodpowerTheme?.get?.() || "classic";
  }

  function readOnlyLedger() {
    const raw = state?.achievementLedger;
    if (
      raw &&
      typeof raw === "object" &&
      raw.groups &&
      typeof raw.groups === "object"
    )
      return raw;
    return { schemaVersion: 1, groups: {} };
  }

  function groupList() {
    return Array.isArray(state?.groups)
      ? state.groups.filter((g) => g && g.groupUid)
      : [];
  }

  function resolveUnlockStatus(progress, id) {
    if (!progress) return null;
    if (progress.permanentUnlocks?.[id]) {
      return {
        kind: "permanent",
        label: "已永久解锁",
        at: progress.permanentUnlocks[id].unlockedAt || "",
      };
    }
    if (progress.seasonUnlocks?.[id]) {
      const pending = progress.seasonUnlocks[id].status === "pending-archive";
      return {
        kind: pending ? "pending" : "archived",
        label: pending ? "本届待归档" : "本届已达成",
        at: progress.seasonUnlocks[id].unlockedAt || "",
      };
    }
    if (progress.archivedUnlocks?.[id]) {
      const c = Number(progress.archivedUnlocks[id].count) || 1;
      return {
        kind: "archived",
        label: `历届已归档 ×${c}`,
        at: progress.archivedUnlocks[id].firstUnlockedAt || "",
      };
    }
    return null;
  }

  function buildProgressMetrics(progress) {
    if (!progress) return null;
    const it = progress.itemProgress || {};
    const maxInst = Object.create(null);
    const byInst = it.byInstance;
    if (byInst && typeof byInst === "object") {
      for (const inst of Object.values(byInst)) {
        if (!inst || !inst.key) continue;
        const gain = Number(inst.gainUses) || 0;
        const gk = inst.key + ":gainUses";
        if (gain > (maxInst[gk] || 0)) maxInst[gk] = gain;
        const dmg = Number(inst.damageUses) || 0;
        const dk = inst.key + ":damageUses";
        if (dmg > (maxInst[dk] || 0)) maxInst[dk] = dmg;
      }
    }
    const maxDef = Object.create(null);
    const defMap = it.defensesByActivation;
    if (defMap && typeof defMap === "object") {
      for (const [k, v] of Object.entries(defMap)) {
        const colon = k.indexOf(":");
        if (colon <= 0) continue;
        const prefix = k.slice(0, colon);
        const num = Number(v) || 0;
        if (num > (maxDef[prefix] || 0)) maxDef[prefix] = num;
      }
    }
    return { progress, maxInst, maxDef };
  }

  function computeProgressRatio(metrics, id) {
    if (!metrics) return null;
    const progress = metrics.progress;
    const h = progress.historicalCounters || {};
    const s = progress.seasonProgress || {};
    const c = progress.competitionStats || {};
    const it = progress.itemProgress || {};
    const ho = progress.honorStats || {};
    let cur = 0;
    let target = 0;
    switch (id) {
      case "ACH-001":
        cur = h.correctAnswers || 0;
        target = 1;
        break;
      case "ACH-002":
        cur = h.correctAnswers || 0;
        target = 10;
        break;
      case "ACH-003":
        cur = h.correctAnswers || 0;
        target = 30;
        break;
      case "ACH-004":
        cur = h.correctAnswers || 0;
        target = 100;
        break;
      case "ACH-005":
        cur = s.correctStreak || 0;
        target = 3;
        break;
      case "ACH-006":
        cur = s.correctStreak || 0;
        target = 5;
        break;
      case "ACH-007":
        cur = s.correctStreak || 0;
        target = 10;
        break;
      case "ACH-008":
        cur = s.answeredStreak || 0;
        target = 10;
        break;
      case "ACH-009":
        cur = h.answeredRounds || 0;
        target = 50;
        break;
      case "ACH-010":
        cur = Math.min(10, s.answered || 0);
        target = 10;
        break;
      case "ACH-011":
        cur = Math.min(15, s.answered || 0);
        target = 15;
        break;
      case "ACH-013":
        cur = c.positiveGainSeason || 0;
        target = 10;
        break;
      case "ACH-014":
        cur = c.positiveGainLifetime || 0;
        target = 100;
        break;
      case "ACH-016":
        cur = c.top3In5PlusLifetime || 0;
        target = 10;
        break;
      case "ACH-020":
        cur = c.allInStreakSeason || 0;
        target = 3;
        break;
      case "ACH-023":
        cur = it.formalAcquires || 0;
        target = 1;
        break;
      case "ACH-024":
        cur = it.formalAcquires || 0;
        target = 20;
        break;
      case "ACH-025":
        cur = (progress.itemDiscovery || []).length;
        target = 13;
        break;
      case "ACH-026":
        cur = (progress.itemDiscovery || []).length;
        target = 28;
        break;
      case "ACH-031":
        cur = metrics.maxInst["triple_mushroom:gainUses"] || 0;
        target = 3;
        break;
      case "ACH-034":
        cur = metrics.maxInst["triple_green:damageUses"] || 0;
        target = 3;
        break;
      case "ACH-036":
        cur = metrics.maxInst["triple_red:damageUses"] || 0;
        target = 3;
        break;
      case "ACH-043":
        cur = metrics.maxDef.star || 0;
        target = 3;
        break;
      case "ACH-044":
        cur = metrics.maxDef.mega || 0;
        target = 3;
        break;
      case "ACH-045":
        cur = ho.championCount || 0;
        target = 1;
        break;
      case "ACH-046":
        cur = ho.championCount || 0;
        target = 3;
        break;
      case "ACH-047":
        cur = ho.championCount || 0;
        target = 10;
        break;
      case "ACH-048":
        cur = ho.runnerUpCount || 0;
        target = 1;
        break;
      case "ACH-049":
        cur = ho.top3Count || 0;
        target = 5;
        break;
      case "ACH-050":
        cur = ho.seasonsCompleted || 0;
        target = 5;
        break;
      case "ACH-058":
        cur = metrics.maxInst["fire_flower:damageUses"] || 0;
        target = 3;
        break;
      default:
        return null;
    }
    return {
      current: Math.min(cur, target),
      target,
      pct: Math.max(0, Math.min(100, Math.round((cur / target) * 100))),
    };
  }

  function classUnlockedIds(ledger, catalog) {
    const uids = Object.keys(ledger.groups || {});
    const out = new Set();
    for (const entry of catalog) {
      if (uids.some((uid) => resolveUnlockStatus(ledger.groups[uid], entry.id)))
        out.add(entry.id);
    }
    return out;
  }

  function formatTime(iso) {
    if (!iso || typeof iso !== "string") return "";
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function ensureHallShell(host) {
    if (host.dataset.achShell === "true") return;
    host.dataset.achShell = "true";
    const catButtons = Object.entries(CAT_LABELS)
      .map(
        ([key, label]) =>
          `<button type="button" class="btn btn-sm ${activeCategory === key ? "btn-primary" : ""}" data-ach-cat="${key}">${E(label)}</button>`,
      )
      .join("");
    host.innerHTML = `<div class="ui-overview ach-kpis" data-ach-kpis></div>
      <div class="ach-toolbar">
        <div class="ach-cat-pills" role="group" aria-label="成就分类" data-ach-cats>${catButtons}</div>
        <div class="ach-filter-right">
          <label class="ach-reveal-toggle"><input type="checkbox" id="achRevealHiddenCheck"><span>显示隐藏成就条件</span></label>
          <select id="achGroupSelect" aria-label="按小组筛选成就"></select>
          <select id="achStatusSelect" aria-label="解锁状态筛选">
            <option value="all">全部状态</option>
            <option value="unlocked">仅已解锁</option>
            <option value="locked">仅未解锁</option>
          </select>
          <input id="achHallSearch" type="search" placeholder="搜索成就名称或条件" aria-label="搜索成就">
        </div>
      </div>
      <div class="ach-grid" data-ach-grid></div>
      <div class="ui-empty" data-ach-empty hidden><strong>没有匹配的成就</strong><p class="ui-muted">尝试切换分类或调整筛选条件。</p></div>`;

    const grpSel = host.querySelector("#achGroupSelect");
    if (grpSel)
      grpSel.onchange = () => {
        selectedGroupUid = grpSel.value || "__all__";
        renderHall(true);
      };
    const catsEl = host.querySelector("[data-ach-cats]");
    if (catsEl)
      catsEl.onclick = (event) => {
        const btn = event.target.closest("[data-ach-cat]");
        if (!btn) return;
        activeCategory = btn.dataset.achCat || "all";
        for (const node of catsEl.querySelectorAll("[data-ach-cat]"))
          node.classList.toggle(
            "btn-primary",
            node.dataset.achCat === activeCategory,
          );
        renderHallCards(host);
      };
    const rev = host.querySelector("#achRevealHiddenCheck");
    if (rev)
      rev.onchange = () => {
        revealHidden = !!rev.checked;
        renderHallCards(host);
      };
    const stSel = host.querySelector("#achStatusSelect");
    if (stSel)
      stSel.onchange = () => {
        statusFilter = stSel.value || "all";
        renderHallCards(host);
      };
    const searchEl = host.querySelector("#achHallSearch");
    if (searchEl) {
      searchEl.oninput = (event) => {
        searchQuery = searchEl.value || "";
        if (searchTimer !== null) {
          clearTimeout(searchTimer);
          searchTimer = null;
        }
        const singleCharEdit =
          searchQuery.length > 0 &&
          ((event?.inputType === "insertText" &&
            (event.data?.length || 0) <= 1) ||
            event?.inputType === "deleteContentBackward" ||
            event?.inputType === "deleteContentForward");
        if (!singleCharEdit) {
          renderHallCards(host);
          return;
        }
        searchTimer = setTimeout(() => {
          searchTimer = null;
          renderHallCards(host);
        }, 120);
      };
      searchEl.onchange = () => {
        searchQuery = searchEl.value || "";
        if (searchTimer !== null) {
          clearTimeout(searchTimer);
          searchTimer = null;
        }
        renderHallCards(host);
      };
    }
  }

  function renderHallCards(host, precomputed = null) {
    if (!host || typeof AchievementCatalog === "undefined") return;
    const gridEl = host.querySelector("[data-ach-grid]");
    const emptyEl = host.querySelector("[data-ach-empty]");
    if (!gridEl) return;

    const ledger = precomputed?.ledger || readOnlyLedger();
    const groups = precomputed?.groups || groupList();
    const catalog = precomputed?.catalog || AchievementCatalog.list();
    const activeProgress =
      precomputed !== null
        ? precomputed.activeProgress
        : selectedGroupUid === "__all__"
          ? null
          : ledger.groups[selectedGroupUid] || null;
    const allUnlocked =
      precomputed?.allUnlocked || classUnlockedIds(ledger, catalog);

    const metricsByUid = new Map();
    if (selectedGroupUid !== "__all__") {
      metricsByUid.set(selectedGroupUid, buildProgressMetrics(activeProgress));
    } else {
      for (const g of groups)
        metricsByUid.set(
          g.groupUid,
          buildProgressMetrics(ledger.groups[g.groupUid]),
        );
    }

    const q = searchQuery.trim().toLowerCase();
    const filtered = catalog.filter((entry) => {
      if (activeCategory !== "all" && entry.category !== activeCategory)
        return false;
      const unlockedByFocus =
        selectedGroupUid === "__all__"
          ? allUnlocked.has(entry.id)
          : !!resolveUnlockStatus(activeProgress, entry.id);
      if (statusFilter === "unlocked" && !unlockedByFocus) return false;
      if (statusFilter === "locked" && unlockedByFocus) return false;
      if (q) {
        const masked = entry.hidden && !unlockedByFocus && !revealHidden;
        const hay = masked
          ? `${entry.id} ${entry.rarity} 隐藏`
          : `${entry.id} ${entry.name} ${entry.condition} ${entry.rarity}`;
        if (!hay.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      gridEl.innerHTML = "";
      gridEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    const activeMetrics =
      selectedGroupUid === "__all__"
        ? null
        : metricsByUid.get(selectedGroupUid) || null;

    gridEl.innerHTML = filtered
      .map((entry) => {
        const unlockedGroups = [];
        for (const g of groups) {
          const st = resolveUnlockStatus(ledger.groups[g.groupUid], entry.id);
          if (st) {
            unlockedGroups.push({
              name: g.name,
              color: g.color || "#19c8b9",
              status: st,
            });
          }
        }
        const focusStatus =
          selectedGroupUid === "__all__"
            ? unlockedGroups[0]?.status || null
            : resolveUnlockStatus(activeProgress, entry.id);
        const isUnlocked =
          selectedGroupUid === "__all__"
            ? unlockedGroups.length > 0
            : !!focusStatus;
        const masked = entry.hidden && !isUnlocked && !revealHidden;

        let ratio = null;
        if (selectedGroupUid !== "__all__") {
          ratio = computeProgressRatio(activeMetrics, entry.id);
        } else if (groups.length) {
          for (const g of groups) {
            const candidate = computeProgressRatio(
              metricsByUid.get(g.groupUid),
              entry.id,
            );
            if (candidate && (!ratio || candidate.current > ratio.current))
              ratio = candidate;
          }
        }

        const def = entry.itemKey && globalThis.ITEM_DEFS?.[entry.itemKey];
        const emblem =
          def && typeof itemVisual === "function"
            ? `<span class="ach-emblem ach-emblem-item">${itemVisual(entry.itemKey)}</span>`
            : `<span class="ach-emblem" data-ach-cat="${E(entry.category)}">${glyph(CAT_ICONS[entry.category] || "trophy")}</span>`;

        const badgeText = isUnlocked
          ? focusStatus?.label || "已解锁"
          : "未解锁";

        return `<article class="ui-panel ach-card ${isUnlocked ? "is-unlocked" : "is-locked"}" data-ach-id="${E(entry.id)}">
          <div class="ach-card-head">
            ${emblem}
            <div class="ach-card-titles">
              <div class="ach-title-line">
                <strong>${masked ? "隐藏挑战 · ???" : E(entry.name)}</strong>
                <span class="ach-badges-inline">
                  <span class="ach-rarity" data-rarity="${E(entry.rarity)}">${E(entry.rarity)}</span>
                  <span class="ach-status-pill ${isUnlocked ? "unlocked" : ""}">${E(badgeText)}</span>
                </span>
              </div>
            </div>
          </div>
          <p class="ach-condition">${masked ? "在课堂正式对战或特殊道具交互中满足隐藏条件即可解锁。" : E(entry.condition)}</p>
          ${
            ratio && (!entry.hidden || isUnlocked || revealHidden)
              ? `<div class="ach-progress-wrap">
                  <div class="ach-progress-track"><div class="ach-progress-fill" style="width:${ratio.pct}%"></div></div>
                  <span class="ach-progress-num">${ratio.current} / ${ratio.target}</span>
                </div>`
              : ""
          }
          ${
            selectedGroupUid === "__all__" && unlockedGroups.length
              ? `<div class="ach-earners">${unlockedGroups
                  .map(
                    (u) =>
                      `<span class="ach-earner-chip"><i style="background:${E(u.color)}"></i>${E(u.name)}</span>`,
                  )
                  .join("")}</div>`
              : focusStatus?.at
                ? `<div class="ach-time">达成时间：${E(formatTime(focusStatus.at))}</div>`
                : ""
          }
        </article>`;
      })
      .join("");
    gridEl.hidden = false;
    if (emptyEl) emptyEl.hidden = true;
  }

  function renderHall(force = false) {
    if (!force && !isArchivesVisible()) {
      dirty = true;
      return;
    }
    const host = document.getElementById("achievementHallHost");
    if (!host || typeof AchievementCatalog === "undefined") return;
    ensureHallShell(host);

    const ledger = readOnlyLedger();
    const groups = groupList();
    const catalog = AchievementCatalog.list();
    if (
      selectedGroupUid !== "__all__" &&
      !groups.some((g) => g.groupUid === selectedGroupUid) &&
      !ledger.groups[selectedGroupUid]
    ) {
      selectedGroupUid = "__all__";
    }

    const activeProgress =
      selectedGroupUid === "__all__"
        ? null
        : ledger.groups[selectedGroupUid] || null;
    const allUnlocked = classUnlockedIds(ledger, catalog);

    let permanentCount = 0;
    let pendingSeasonCount = 0;
    let hiddenUnlockedCount = 0;
    let totalUnlockedCount = 0;
    const ledgerGroupUids = Object.keys(ledger.groups || {});

    for (const entry of catalog) {
      let st = null;
      if (selectedGroupUid === "__all__") {
        for (const uid of ledgerGroupUids) {
          const found = resolveUnlockStatus(ledger.groups[uid], entry.id);
          if (found) {
            if (!st || found.kind === "permanent") st = found;
          }
        }
      } else {
        st = resolveUnlockStatus(activeProgress, entry.id);
      }
      if (st) {
        totalUnlockedCount++;
        if (st.kind === "permanent") permanentCount++;
        else if (st.kind === "pending") pendingSeasonCount++;
        if (entry.hidden) hiddenUnlockedCount++;
      }
    }

    const kpiSig = `${currentThemeId()}|${totalUnlockedCount}|${catalog.length}|${permanentCount}|${pendingSeasonCount}|${hiddenUnlockedCount}`;
    const kpiHost = host.querySelector("[data-ach-kpis]");
    if (kpiHost && kpiSig !== lastKpiSig) {
      lastKpiSig = kpiSig;
      kpiHost.innerHTML = `<div class="ui-panel"><span class="ui-muted">${glyph("trophy")}<span>总解锁进度</span></span><strong>${totalUnlockedCount} / ${catalog.length}</strong></div>
        <div class="ui-panel"><span class="ui-muted">${glyph("check")}<span>永久荣誉</span></span><strong>${permanentCount}</strong></div>
        <div class="ui-panel"><span class="ui-muted">${glyph("history")}<span>本届待归档</span></span><strong>${pendingSeasonCount}</strong></div>
        <div class="ui-panel"><span class="ui-muted">${glyph("lock")}<span>隐藏挑战</span></span><strong>${hiddenUnlockedCount} / 8</strong></div>`;
    }

    const groupEntries = groups.map((g) => {
      const p = ledger.groups[g.groupUid];
      let count = 0;
      if (p) {
        for (const e of catalog) if (resolveUnlockStatus(p, e.id)) count++;
      }
      return { uid: g.groupUid, name: g.name, count };
    });
    const groupOptionsSig = `${allUnlocked.size}/${catalog.length}|${groupEntries.map((g) => `${g.uid}:${g.name}:${g.count}`).join(",")}`;
    const grpSel = host.querySelector("#achGroupSelect");
    if (grpSel) {
      if (groupOptionsSig !== lastGroupOptionsSig) {
        lastGroupOptionsSig = groupOptionsSig;
        grpSel.innerHTML = [
          `<option value="__all__">全班总览 (${allUnlocked.size}/${catalog.length})</option>`,
          ...groupEntries.map(
            (g) =>
              `<option value="${E(g.uid)}">${E(g.name)} (${g.count}/${catalog.length})</option>`,
          ),
        ].join("");
      }
      grpSel.value = selectedGroupUid;
    }

    const rev = host.querySelector("#achRevealHiddenCheck");
    if (rev) rev.checked = revealHidden;
    const stSel = host.querySelector("#achStatusSelect");
    if (stSel) stSel.value = statusFilter;
    const searchEl = host.querySelector("#achHallSearch");
    if (searchEl && document.activeElement !== searchEl)
      searchEl.value = searchQuery;
    for (const btn of host.querySelectorAll("[data-ach-cat]"))
      btn.classList.toggle(
        "btn-primary",
        btn.dataset.achCat === activeCategory,
      );

    renderHallCards(host, {
      ledger,
      groups,
      catalog,
      activeProgress,
      allUnlocked,
    });
  }

  function syncSwitchButtons(force = false) {
    if (!force && !isArchivesVisible()) {
      dirty = true;
      return;
    }
    dirty = false;
    const catalog =
      typeof AchievementCatalog !== "undefined"
        ? AchievementCatalog.list()
        : [];
    const ledgerRef = state?.achievementLedger || null;
    const processedSig = ledgerRef?.groups
      ? Object.values(ledgerRef.groups)
          .map(
            (g) =>
              `${g?.processedEvents?.length || 0}:${Object.keys(g?.permanentUnlocks || {}).length}:${Object.keys(g?.seasonUnlocks || {}).length}:${Object.keys(g?.archivedUnlocks || {}).length}`,
          )
          .join(",")
      : "";
    if (processedSig !== lastAchSwitchSig) {
      lastAchSwitchSig = processedSig;
      const ledger = readOnlyLedger();
      cachedTotalUnlocked = catalog.length
        ? classUnlockedIds(ledger, catalog).size
        : 0;
    }
    const totalUnlocked = cachedTotalUnlocked;
    document.querySelectorAll("[data-archives-tab]").forEach((btn) => {
      const target = btn.dataset.archivesTab;
      const isActive = target === activeArchivesTab;
      btn.classList.toggle("btn-primary", isActive);
      btn.setAttribute("aria-selected", String(isActive));
      if (target === "achievements" && catalog.length) {
        const label = btn.querySelector("span:last-child");
        if (label)
          label.textContent = `成就与荣誉殿堂 (${totalUnlocked}/${catalog.length})`;
      }
    });
    const statsEl = document.getElementById("archiveClassStats");
    const filterEl = document.querySelector(
      "#view-archives .ui-archive-filter",
    );
    const recordsEl = document.getElementById("settlementHistoryContainer");
    const hallEl = document.getElementById("achievementHallHost");
    const showHall = activeArchivesTab === "achievements";
    if (statsEl) statsEl.hidden = showHall;
    if (filterEl) filterEl.hidden = showHall;
    if (recordsEl) recordsEl.hidden = showHall;
    if (hallEl) {
      hallEl.hidden = !showHall;
      if (showHall) renderHall(true);
    }
  }

  function switchTab(tab = "records") {
    activeArchivesTab = tab === "achievements" ? "achievements" : "records";
    syncSwitchButtons(true);
  }

  function openHall(groupUid = "__all__") {
    if (groupUid) selectedGroupUid = groupUid;
    if (typeof switchView === "function") switchView("archives");
    switchTab("achievements");
  }

  function flush() {
    if (!isArchivesVisible()) {
      dirty = true;
      return;
    }
    if (dirty || !lastAchSwitchSig) syncSwitchButtons(true);
  }

  function render() {
    syncSwitchButtons(false);
  }

  function ensureToastHost() {
    let el = document.getElementById("achievementUnlockToast");
    if (el) return el;
    el = document.createElement("aside");
    el.id = "achievementUnlockToast";
    el.className = "ach-unlock-toast";
    el.setAttribute("aria-live", "polite");
    el.hidden = true;
    document.body.appendChild(el);
    return el;
  }

  function resolveRarityRank(rarity) {
    return { 普通: 1, 进阶: 2, 史诗: 3, 传奇: 4 }[rarity] || 0;
  }

  function pumpToast() {
    const el = ensureToastHost();
    if (toastActive || !toastQueue.length) return;
    const item = toastQueue.shift();
    toastActive = true;
    const batch = Array.isArray(item?.batch) ? item.batch : [item];
    const resolved = batch
      .map((entryItem) => ({
        groupUid: entryItem?.groupUid || "",
        achievementId: entryItem?.achievementId || "",
        entry:
          typeof AchievementCatalog !== "undefined"
            ? AchievementCatalog.get(entryItem?.achievementId)
            : null,
      }))
      .filter((x) => x.entry);
    if (!resolved.length) {
      toastActive = false;
      pumpToast();
      return;
    }
    resolved.sort(
      (a, b) =>
        resolveRarityRank(b.entry.rarity) - resolveRarityRank(a.entry.rarity),
    );
    const lead = resolved[0];
    const uniqueAchievementIds = [
      ...new Set(resolved.map((x) => x.achievementId)),
    ];
    const uniqueGroupUids = [
      ...new Set(resolved.map((x) => x.groupUid).filter(Boolean)),
    ];
    const firstGroup =
      (state?.groups || []).find((g) => g.groupUid === lead.groupUid) || null;
    const isMulti = resolved.length > 1;
    const kicker =
      uniqueAchievementIds.length > 1
        ? `本轮成就达成 · 共 ${resolved.length} 项`
        : `成就解锁 · ${E(lead.entry.rarity)}`;
    const groupSummary =
      uniqueGroupUids.length > 1
        ? `${E(firstGroup?.name || "参赛小组")} 等 ${uniqueGroupUids.length} 组`
        : E(firstGroup?.name || "参赛小组");
    const titleText =
      uniqueAchievementIds.length > 1
        ? `${E(lead.entry.name)} 等 ${uniqueAchievementIds.length} 项成就`
        : E(lead.entry.name);
    const descText =
      isMulti && uniqueAchievementIds.length > 1
        ? `${uniqueGroupUids.length || 1} 个小组触发解锁，点击「殿堂」查看详情`
        : E(lead.entry.condition);
    const openTarget = uniqueGroupUids.length === 1 ? lead.groupUid : "__all__";

    el.innerHTML = `<div class="ach-toast-icon">${glyph("trophy")}</div>
      <div class="ach-toast-body">
        <div class="ach-toast-top"><span class="ach-toast-kicker">${kicker}</span><b>${groupSummary}</b></div>
        <div class="ach-toast-title">${titleText}</div>
        <div class="ach-toast-desc">${descText}</div>
      </div>
      <div class="ach-toast-actions">
        <button type="button" class="btn btn-sm btn-primary" data-ach-open="${E(openTarget)}">殿堂</button>
        <button type="button" class="btn btn-sm" data-ach-close aria-label="关闭成就提示">${glyph("close")}</button>
      </div>`;
    el.hidden = false;
    el.querySelector("[data-ach-open]").onclick = () => {
      clearTimeout(toastTimer);
      el.hidden = true;
      toastActive = false;
      openHall(openTarget);
    };
    el.querySelector("[data-ach-close]").onclick = () => {
      clearTimeout(toastTimer);
      el.hidden = true;
      toastActive = false;
      pumpToast();
    };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
      toastActive = false;
      pumpToast();
    }, 4200);
  }

  function notifyUnlocked(items) {
    if (!Array.isArray(items) || !items.length) return;
    const seen = new Set();
    const valid = [];
    for (const item of items) {
      if (!item?.achievementId) continue;
      const sig = `${item.groupUid || ""}:${item.achievementId}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      valid.push(item);
    }
    if (!valid.length) return;
    if (valid.length === 1) toastQueue.push(valid[0]);
    else toastQueue.push({ batch: valid });
    if (toastQueue.length > 6) toastQueue = toastQueue.slice(-6);
    pumpToast();
    if (activeArchivesTab === "achievements") {
      if (isArchivesVisible()) renderHall(true);
      else dirty = true;
    }
  }

  function init() {
    document.querySelectorAll("[data-archives-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.archivesTab));
    });
    window.addEventListener("godpower:domain-commit", (event) => {
      const unlocked = event.detail?.unlockedAchievements;
      if (Array.isArray(unlocked) && unlocked.length) notifyUnlocked(unlocked);
      syncSwitchButtons(false);
    });
    window.addEventListener("godpower:achievements-unlocked", (event) => {
      const unlocked = event.detail?.unlocked;
      if (Array.isArray(unlocked) && unlocked.length) notifyUnlocked(unlocked);
      syncSwitchButtons(false);
    });
    window.addEventListener("godpower:active-save-changed", () => {
      lastAchSwitchSig = "";
      lastGroupOptionsSig = "";
      syncSwitchButtons(false);
    });
    window.addEventListener("godpower:theme", () => {
      lastKpiSig = "";
      if (isArchivesVisible() && activeArchivesTab === "achievements")
        renderHall(true);
      else dirty = true;
    });
    syncSwitchButtons(false);
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else setTimeout(init, 0);

  return { render, flush, switchTab, openHall, notifyUnlocked };
})();
globalThis.AchievementArchiveUI = AchievementArchiveUI;
