/* 2-stage Animal Island Grand Settlement Hall of Fame ceremony UI.
   Stage 1: Champion spotlight + 2nd/3rd podium.
   Stage 2: Full-class unique honor title award wall. */
(function installGrandSettlementUI(root) {
  "use strict";

  const ICONS = Object.freeze({
    crown:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18z"/></svg>',
    trophy:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4 L17 4 L17 9 A5 5 0 0 1 7 9 Z"/><path d="M7 6 L4 6 L4 8 A3 3 0 0 0 7 11"/><path d="M17 6 L20 6 L20 8 A3 3 0 0 1 17 11"/><line x1="12" y1="14" x2="12" y2="19"/><line x1="8" y1="20" x2="16" y2="20"/></svg>',
    medal:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="14" r="5"/><path d="M9 3 L12 9 L15 3"/></svg>',
    target:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
    flame:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 C14.5 6 17 8.6 17 12 A5 5 0 1 1 7 12 C7 9.8 8.1 7.7 9.5 6 C9.7 7.6 10.5 8.5 11.5 8.8 C11.3 6.8 11.7 4.8 12 3 Z"/></svg>',
    book:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5 L10 5 A3 3 0 0 1 13 8 L13 20 A2 2 0 0 0 11 18 L4 18 Z"/><path d="M20 5 L14 5 A3 3 0 0 0 11 8 L11 20 A2 2 0 0 1 13 18 L20 18 Z"/></svg>',
    shield:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 L19 6 L19 11 C19 15.5 16 19.2 12 21 C8 19.2 5 15.5 5 11 L5 6 Z"/></svg>',
    trend:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 16 9 11 13 14 20 7"/><polyline points="15 7 20 7 20 12"/></svg>',
    mountain:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 19 L9.5 8 L14 15 L16.5 11.5 L21 19 Z"/></svg>',
    heart:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20 C12 20 5 15.5 5 10 A4 4 0 0 1 12 7.4 A4 4 0 0 1 19 10 C19 15.5 12 20 12 20 Z"/></svg>',
    gift:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/><rect x="3" y="7" width="18" height="3" rx="1"/><line x1="12" y1="7" x2="12" y2="20"/></svg>',
    spark:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"/></svg>',
    bolt:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 5 13 11 13 10 22 19 11 13 11 13 2"/></svg>',
    star:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3"/></svg>',
  });

  const esc = (text) =>
    typeof GodpowerUIModel !== "undefined" && GodpowerUIModel.escapeHtml
      ? GodpowerUIModel.escapeHtml(text)
      : String(text ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

  const iconSvg = (name) => ICONS[name] || ICONS.star;

  let currentStage = "champion";
  let keyBound = false;
  let burstParticles = [];
  let ceremonyData = null;

  function resolveAvatar(group) {
    if (!group || typeof ClassroomAvatarDisplay === "undefined") return "";
    return (
      ClassroomAvatarDisplay.ownGroupDataUrlCached?.(group) ||
      ClassroomAvatarDisplay.groupDataUrlCached?.(group) ||
      ""
    );
  }

  function spawnCelebrationBurst() {
    const canvas = document.getElementById("confettiCanvas");
    if (!canvas) return;
    const w = canvas.width || window.innerWidth;
    const h = canvas.height || window.innerHeight;
    const colors = [
      "#f5c31c",
      "#19c8b9",
      "#6fba2c",
      "#e59266",
      "#f8a6b2",
      "#b77dee",
      "#fffdf7",
    ];
    for (let i = 0; i < 48; i++) {
      const angle = (Math.PI * 2 * i) / 48 + Math.random() * 0.2;
      const speed = 3 + Math.random() * 7;
      burstParticles.push({
        x: w * 0.5,
        y: h * 0.34,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        size: 5 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 1,
        spin: (Math.random() - 0.5) * 0.24,
        angle: Math.random() * Math.PI * 2,
      });
    }
  }

  function renderChampionStage(data) {
    const hero = document.getElementById("grandChampionHero");
    const podium = document.getElementById("grandPodiumDeck");
    const sorted = data.sortedGroups || [];
    const honors = data.honors || [];
    const topOne = sorted[0];
    const topTwo = sorted[1];
    const topThree = sorted[2];
    const honorOne = honors[0];
    const honorTwo = honors[1];
    const honorThree = honors[2];

    if (hero) {
      if (topOne) {
        const avatarUrl = resolveAvatar(topOne);
        const members = Array.isArray(topOne.members) ? topOne.members : [];
        hero.style.setProperty("--champ-color", topOne.color || "#f5c31c");
        hero.innerHTML = `
          <div class="grand-champion-crown">${iconSvg("crown")}<span>第 1 名 · 本季总冠军</span></div>
          <div class="grand-champion-identity">
            <div class="grand-champion-avatar">
              ${avatarUrl ? `<img src="${esc(avatarUrl)}" alt="${esc(topOne.name)}">` : esc(String(topOne.groupNo || "1"))}
            </div>
            <div>
              <div class="grand-champion-name">${esc(topOne.name)}</div>
              <div class="grand-champion-score" id="grandChampionScoreNum">0 分</div>
            </div>
          </div>
          ${
            honorOne
              ? `<div class="grand-champion-seal">${iconSvg(honorOne.icon)}<span>${esc(honorOne.title)} · ${esc(honorOne.subtitle)}</span></div>
                 <p class="grand-champion-reason">${esc(honorOne.reason)}</p>`
              : ""
          }
          ${
            members.length
              ? `<div class="grand-champion-members">${members
                  .slice(0, 12)
                  .map((m) => `<span class="grand-member-chip">${esc(m)}</span>`)
                  .join("")}</div>`
              : ""
          }
        `;
        const scoreEl = document.getElementById("grandChampionScoreNum");
        if (scoreEl) {
          if (typeof MotionOrchestrator !== "undefined" && MotionOrchestrator.rollNumber) {
            MotionOrchestrator.rollNumber(scoreEl, Number(topOne.score) || 0, {
              suffix: " 分",
              duration: 520,
            });
          } else {
            scoreEl.textContent = `${topOne.score} 分`;
          }
        }
      } else {
        hero.innerHTML = `<div class="grand-champion-name">暂无小组数据</div>`;
      }
    }

    if (podium) {
      const slot = (rankClass, label, g, honor, delayMs) => `
        <div class="grand-podium-step ${rankClass}" style="--step-delay:${delayMs}ms">
          <span class="grand-podium-rank">${label}</span>
          <div class="grand-podium-name">${g ? esc(g.name) : "虚位以待"}</div>
          <div class="grand-podium-score" style="color:${g?.color || "var(--animal-text-color-muted-aa, #6e5a42)"}">${g ? `${esc(g.score)} 分` : "-"}</div>
          ${honor ? `<span class="grand-podium-honor">${esc(honor.title)}</span>` : ""}
        </div>
      `;
      podium.className = "grand-podium-grid";
      podium.innerHTML =
        slot("rank-two", "第 2 名 · 亚军", topTwo, honorTwo, 120) +
        slot("rank-one", "第 1 名 · 冠军", topOne, honorOne, 40) +
        slot("rank-three", "第 3 名 · 季军", topThree, honorThree, 200);
    }
  }

  function renderHonorsStage(data) {
    const banner = document.getElementById("grandHonorsBanner");
    const grid = document.getElementById("grandHonorGrid");
    const honors = data.honors || [];
    const uniqueCount = new Set(honors.map((h) => h.title)).size;
    if (banner) {
      banner.innerHTML = `
        <span>全班共 <b>${honors.length}</b> 个小组荣获专属封神称号（本场独立称号 <b>${uniqueCount}</b> 枚）</span>
        <span>已同步永久刻录至「封神档案」与 CSV 导出表</span>
      `;
    }
    if (grid) {
      grid.innerHTML = honors
        .map(
          (h, idx) => `
          <article class="grand-honor-card" data-tone="${esc(h.tone || "teal")}" style="--stagger:${Math.min(idx * 45, 540)}ms">
            <div class="grand-honor-top">
              <div class="grand-honor-group">
                <span class="grand-honor-rank" style="--group-dot:${esc(h.color || "#19c8b9")}">#${esc(h.rank)}</span>
                <span class="grand-honor-gname" title="${esc(h.name)}">${esc(h.name)}</span>
              </div>
              <span class="grand-honor-score">${esc(h.score)} 分</span>
            </div>
            <div class="grand-honor-seal-row">
              <span class="grand-honor-icon">${iconSvg(h.icon)}</span>
              <div class="grand-honor-title-wrap">
                <span class="grand-honor-title">${esc(h.title)}</span>
                <span class="grand-honor-sub">${esc(h.categoryLabel)} · ${esc(h.subtitle)}</span>
              </div>
            </div>
            <p class="grand-honor-reason">${esc(h.reason)}</p>
          </article>
        `,
        )
        .join("");
    }
  }

  function syncStageVisibility() {
    const champPanel = document.getElementById("grandStageChampion");
    const honorsPanel = document.getElementById("grandStageHonors");
    const stepChamp = document.getElementById("grandStepChampion");
    const stepHonors = document.getElementById("grandStepHonors");
    const btnNext = document.getElementById("grandBtnToHonors");
    const btnBack = document.getElementById("grandBtnBackChampion");
    const isChamp = currentStage === "champion";

    if (champPanel) champPanel.hidden = !isChamp;
    if (honorsPanel) honorsPanel.hidden = isChamp;
    if (stepChamp) {
      stepChamp.classList.toggle("is-active", isChamp);
      stepChamp.setAttribute("aria-selected", String(isChamp));
    }
    if (stepHonors) {
      stepHonors.classList.toggle("is-active", !isChamp);
      stepHonors.setAttribute("aria-selected", String(!isChamp));
    }
    if (btnNext) btnNext.hidden = !isChamp;
    if (btnBack) btnBack.hidden = isChamp;
  }

  function showStage(stageName, { silent = false } = {}) {
    const next = stageName === "honors" ? "honors" : "champion";
    if (next === currentStage && !silent) return;
    currentStage = next;
    syncStageVisibility();
    const viewport = document.getElementById("grandStageViewport");
    if (viewport) viewport.scrollTop = 0;
    if (!silent) {
      if (next === "honors") {
        if (typeof playSound === "function") void playSound("honor_reveal");
        spawnCelebrationBurst();
      } else if (typeof playSound === "function") {
        void playSound("ui_button_nav");
      }
    }
  }

  function onKeyDown(event) {
    const overlay = document.getElementById("grandModalOverlay");
    if (!overlay?.classList.contains("active")) return;
    if (event.key === "ArrowRight" || event.key === " ") {
      if (currentStage === "champion") {
        event.preventDefault();
        showStage("honors");
      }
    } else if (event.key === "ArrowLeft") {
      if (currentStage === "honors") {
        event.preventDefault();
        showStage("champion");
      }
    }
  }

  function open(data) {
    ceremonyData = data || {};
    const titleEl = document.getElementById("grandModalTitle");
    if (titleEl) titleEl.textContent = ceremonyData.title || "封神榜正式开奖";
    const subEl = document.getElementById("grandModalSubTitle");
    if (subEl) {
      subEl.textContent =
        "完整档案与全员荣誉称号已封存，当前课堂已按规则初始化。先瞻仰冠军王座，再揭晓全班封神册！";
    }
    renderChampionStage(ceremonyData);
    renderHonorsStage(ceremonyData);
    currentStage = "champion";
    syncStageVisibility();

    if (!keyBound && typeof document !== "undefined") {
      keyBound = true;
      document.addEventListener("keydown", onKeyDown);
    }
    const overlay = document.getElementById("grandModalOverlay");
    if (overlay) overlay.inert = false;
    if (typeof showClassroomWindow === "function") {
      showClassroomWindow(overlay);
    }
    spawnCelebrationBurst();
  }

  function drawExtraBursts(ctx) {
    if (!burstParticles.length) return;
    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const p = burstParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14;
      p.vx *= 0.985;
      p.angle += p.spin;
      p.life -= 0.018;
      if (p.life <= 0) {
        burstParticles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
      ctx.restore();
    }
  }

  function resetBursts() {
    burstParticles = [];
  }

  function goArchives() {
    if (typeof switchView === "function") switchView("archives");
    if (typeof closeGrandSettlementModal === "function")
      closeGrandSettlementModal();
  }

  function finish() {
    if (typeof closeGrandSettlementModal === "function")
      closeGrandSettlementModal();
  }

  root.GrandSettlementUI = Object.freeze({
    open,
    showStage,
    goArchives,
    finish,
    drawExtraBursts,
    resetBursts,
    currentStage: () => currentStage,
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
