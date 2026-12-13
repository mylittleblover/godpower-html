/* Animal Island Group Passport ("岛民护照"):
   Optional backward-compatible group profile metadata (emblem, motto, featured honor,
   member roles, classroom stickers) and score trend sparkline. */
(function installGroupPassport(root) {
  "use strict";

  const EMBLEMS = Object.freeze([
    { id: "", label: "默认编号", svg: "" },
    {
      id: "leaf",
      label: "青叶",
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 C5 10 11 5 20 5 C20 14 15 19 5 19 Z"/><line x1="5" y1="19" x2="14" y2="10"/></svg>',
    },
    {
      id: "star",
      label: "星光",
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 3 14.9 8.9 21.4 9.8 16.7 14.4 17.8 20.9 12 17.8 6.2 20.9 7.3 14.4 2.6 9.8 9.1 8.9 12 3"/></svg>',
    },
    {
      id: "crown",
      label: "桂冠",
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18 L21 18 L19.5 8 L15 12 L12 6 L9 12 L4.5 8 Z"/></svg>',
    },
    {
      id: "shield",
      label: "盾徽",
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 L19 6 L19 11 C19 15.5 16 19.2 12 21 C8 19.2 5 15.5 5 11 L5 6 Z"/></svg>',
    },
    {
      id: "sail",
      label: "航帆",
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 4 19 15 12 15"/><polygon points="10 7 5 15 10 15"/><path d="M4 18 L20 18 L18 21 L6 21 Z"/></svg>',
    },
    {
      id: "sun",
      label: "暖阳",
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><line x1="12" y1="3" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="21"/><line x1="3" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="21" y2="12"/><line x1="5.6" y1="5.6" x2="7.1" y2="7.1"/><line x1="16.9" y1="16.9" x2="18.4" y2="18.4"/><line x1="18.4" y1="5.6" x2="16.9" y2="7.1"/><line x1="7.1" y1="16.9" x2="5.6" y2="18.4"/></svg>',
    },
    {
      id: "flame",
      label: "火炬",
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 C14.5 6 17 8.6 17 12 A5 5 0 1 1 7 12 C7 9.8 8.1 7.7 9.5 6 C9.7 7.6 10.5 8.5 11.5 8.8 C11.3 6.8 11.7 4.8 12 3 Z"/></svg>',
    },
    {
      id: "music",
      label: "乐符",
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="18" r="2.8"/><circle cx="17" cy="16" r="2.8"/><polyline points="10.8 18 10.8 6 19.8 4 19.8 16"/></svg>',
    },
  ]);

  const ROLES = Object.freeze(["成员", "组长", "发言人", "记录员", "督学"]);
  const PRESET_STICKERS = Object.freeze([
    "合作默契",
    "纪律满星",
    "创意发言",
    "笔记工整",
    "逆风担当",
    "全员投入",
  ]);

  const EMBLEM_MAP = new Map(EMBLEMS.map((e) => [e.id, e]));

  const esc = (text) =>
    typeof GodpowerUIModel !== "undefined" && GodpowerUIModel.escapeHtml
      ? GodpowerUIModel.escapeHtml(text)
      : String(text ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

  function ensureProfile(g) {
    if (!g) return { emblem: "", motto: "", badgeTitle: "", memberRoles: {}, stickers: [] };
    if (!g.profile || typeof g.profile !== "object" || Array.isArray(g.profile)) {
      g.profile = {
        emblem: "",
        motto: "",
        badgeTitle: "",
        memberRoles: {},
        stickers: [],
      };
    }
    if (typeof g.profile.emblem !== "string") g.profile.emblem = "";
    if (typeof g.profile.motto !== "string") g.profile.motto = "";
    if (typeof g.profile.badgeTitle !== "string") g.profile.badgeTitle = "";
    if (
      !g.profile.memberRoles ||
      typeof g.profile.memberRoles !== "object" ||
      Array.isArray(g.profile.memberRoles)
    ) {
      g.profile.memberRoles = {};
    }
    if (!Array.isArray(g.profile.stickers)) g.profile.stickers = [];
    return g.profile;
  }

  function emblemSvg(emblemId) {
    return EMBLEM_MAP.get(emblemId || "")?.svg || "";
  }

  function collectEarnedHonors(g) {
    const out = new Set();
    if (typeof getSettlementHistory === "function") {
      const archives = getSettlementHistory() || [];
      for (const rec of archives) {
        const list = Array.isArray(rec.honors) ? rec.honors : [];
        for (const h of list) {
          if (
            h?.title &&
            ((g.groupUid && h.groupUid === g.groupUid) ||
              h.name === g.name ||
              String(h.groupId) === String(g.id))
          ) {
            out.add(h.title);
          }
        }
        const grpList = Array.isArray(rec.groups) ? rec.groups : [];
        for (const ag of grpList) {
          if (
            ag?.honorTitle &&
            ((g.groupUid && ag.groupUid === g.groupUid) || ag.name === g.name)
          ) {
            out.add(ag.honorTitle);
          }
        }
      }
    }
    if (g.profile?.badgeTitle) out.add(g.profile.badgeTitle);
    return [...out];
  }

  function buildSparklineSvg(g) {
    const points = [];
    if (typeof historyStack !== "undefined" && Array.isArray(historyStack)) {
      const recent = historyStack.slice(-14);
      for (const snap of recent) {
        const found = (snap?.groups || []).find(
          (item) =>
            (g.groupUid && item?.groupUid === g.groupUid) ||
            String(item?.id) === String(g.id),
        );
        if (found) points.push(Number(found.score) || 0);
      }
    }
    points.push(Number(g.score) || 0);
    if (points.length < 2) {
      return '<div class="gp-passport-spark-empty">开始答题并计分后，这里会自动绘出本场走势曲线。</div>';
    }
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = Math.max(1, max - min);
    const w = 260;
    const h = 64;
    const padX = 10;
    const padY = 10;
    const coords = points.map((val, idx) => {
      const x = padX + (idx / (points.length - 1)) * (w - padX * 2);
      const y = h - padY - ((val - min) / span) * (h - padY * 2);
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    });
    const poly = coords.map(([x, y]) => `${x},${y}`).join(" ");
    const last = coords[coords.length - 1];
    const stroke = g.color || "#19c8b9";
    return `
      <div class="gp-passport-spark-wrap">
        <svg class="gp-passport-spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="本场积分走势">
          <polyline fill="none" stroke="${esc(stroke)}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />
          <circle cx="${last[0]}" cy="${last[1]}" r="4.5" fill="${esc(stroke)}" stroke="#fffdf7" stroke-width="2" />
        </svg>
        <div class="gp-passport-spark-meta">
          <span>起点 ${points[0]} 分</span>
          <span>峰值 ${max} 分</span>
          <span>当前 ${points[points.length - 1]} 分</span>
        </div>
      </div>
    `;
  }

  function countMemberPicks(memberName) {
    const hist = state?.itemGlobal?.pickerHistory;
    if (!Array.isArray(hist) || !memberName) return 0;
    let count = 0;
    for (let i = 0; i < hist.length; i++) {
      const entry = hist[i];
      const text = typeof entry === "string" ? entry : entry?.text || entry?.name || "";
      if (text && text.includes(memberName)) count++;
    }
    return count;
  }

  function renderPassportSection(g, disabled = "") {
    const profile = ensureProfile(g);
    const honors = collectEarnedHonors(g);
    const members = Array.isArray(g.members) ? g.members : [];
    const stickers = profile.stickers || [];

    return `
      <section class="group-detail-section gp-passport-section">
        <h4>岛民护照 · 小组文化与战绩画像</h4>
        <div class="gp-passport-block">
          <label class="gp-passport-label">小组矢量队徽</label>
          <div class="gp-emblem-grid" role="group" aria-label="小组队徽选择">
            ${EMBLEMS.map(
              (em) => `
              <button type="button" class="gp-emblem-btn ${profile.emblem === em.id ? "is-selected" : ""}" ${disabled} onclick="GroupPassport.setEmblem(${g.id},'${em.id}')" title="${esc(em.label)}">
                <span class="gp-emblem-glyph">${em.svg || esc(String(g.groupNo || "#"))}</span>
                <small>${esc(em.label)}</small>
              </button>
            `,
            ).join("")}
          </div>
        </div>

        <div class="gp-passport-row-two">
          <div class="group-detail-field">
            <label for="gpPassportMotto">小组口号 / 宣言</label>
            <input id="gpPassportMotto" type="text" maxlength="40" placeholder="例如：稳扎稳打，绝地翻盘" value="${esc(profile.motto)}" ${disabled} onchange="GroupPassport.setMotto(${g.id},this.value)" />
          </div>
          <div class="group-detail-field">
            <label for="gpPassportBadge">主看板佩戴荣誉称号</label>
            <select id="gpPassportBadge" ${disabled} onchange="GroupPassport.setBadge(${g.id},this.value)">
              <option value="">不佩戴</option>
              ${honors
                .map(
                  (h) =>
                    `<option value="${esc(h)}" ${profile.badgeTitle === h ? "selected" : ""}>${esc(h)}</option>`,
                )
                .join("")}
            </select>
          </div>
        </div>

        <div class="gp-passport-block">
          <label class="gp-passport-label">本场分数走势</label>
          ${buildSparklineSvg(g)}
        </div>

        ${
          members.length
            ? `<div class="gp-passport-block">
                <label class="gp-passport-label">成员角色分工（点击标签轮换职能）</label>
                <div class="gp-member-role-list">
                  ${members
                    .map((member) => {
                      const role = profile.memberRoles[member] || "成员";
                      const picks = countMemberPicks(member);
                      return `
                        <div class="gp-member-role-item">
                          <span class="gp-member-role-name">${esc(member)}</span>
                          <span class="gp-member-role-meta">${picks > 0 ? `点名 ${picks} 次` : "蓄力中"}</span>
                          <button type="button" class="gp-role-pill ${role !== "成员" ? "is-assigned" : ""}" ${disabled} onclick="GroupPassport.cycleMemberRole(${g.id},'${esc(member).replace(/'/g, "\\'")}')">${esc(role)}</button>
                        </div>
                      `;
                    })
                    .join("")}
                </div>
              </div>`
            : ""
        }

        <div class="gp-passport-block">
          <label class="gp-passport-label">随堂评价贴纸（点击即贴 / 再点移除）</label>
          <div class="gp-sticker-bar">
            ${PRESET_STICKERS.map(
              (st) => `
              <button type="button" class="gp-sticker-chip ${stickers.includes(st) ? "is-active" : ""}" ${disabled} onclick="GroupPassport.toggleSticker(${g.id},'${esc(st)}')">${stickers.includes(st) ? "★ " : "+ "}${esc(st)}</button>
            `,
            ).join("")}
          </div>
        </div>
      </section>
    `;
  }

  function mutateGroup(groupId, fn) {
    if (state?.isLocked) {
      if (typeof openPwdModal === "function") openPwdModal();
      return;
    }
    const g = (state?.groups || []).find((x) => String(x.id) === String(groupId));
    if (!g) return;
    const profile = ensureProfile(g);
    fn(profile, g);
    if (typeof saveState === "function") saveState();
    if (typeof renderAll === "function") renderAll();
    if (typeof renderItemWindow === "function") renderItemWindow();
  }

  function setEmblem(groupId, emblemId) {
    mutateGroup(groupId, (p) => {
      p.emblem = EMBLEM_MAP.has(emblemId) ? emblemId : "";
    });
  }

  function setMotto(groupId, value) {
    mutateGroup(groupId, (p) => {
      p.motto = String(value || "").trim().slice(0, 40);
    });
  }

  function setBadge(groupId, value) {
    mutateGroup(groupId, (p) => {
      p.badgeTitle = String(value || "").trim().slice(0, 24);
    });
  }

  function cycleMemberRole(groupId, memberName) {
    mutateGroup(groupId, (p) => {
      const current = p.memberRoles[memberName] || "成员";
      const next = ROLES[(ROLES.indexOf(current) + 1) % ROLES.length];
      if (next === "成员") delete p.memberRoles[memberName];
      else p.memberRoles[memberName] = next;
    });
  }

  function toggleSticker(groupId, sticker) {
    const text = String(sticker || "").trim().slice(0, 16);
    if (!text) return;
    mutateGroup(groupId, (p) => {
      const idx = p.stickers.indexOf(text);
      if (idx >= 0) p.stickers.splice(idx, 1);
      else if (p.stickers.length < 8) p.stickers.push(text);
    });
  }

  function cardHeadingExtras(g) {
    const p = g?.profile;
    if (!p || typeof p !== "object") return { emblemHtml: "", badgeHtml: "" };
    const svg = emblemSvg(p.emblem);
    const emblemHtml = svg
      ? `<span class="battle-group-emblem" aria-hidden="true">${svg}</span>`
      : "";
    const badgeHtml = p.badgeTitle
      ? `<span class="battle-honor-tag" title="${esc(p.motto || p.badgeTitle)}">${esc(p.badgeTitle)}</span>`
      : "";
    return { emblemHtml, badgeHtml };
  }

  root.GroupPassport = Object.freeze({
    EMBLEMS,
    ROLES,
    PRESET_STICKERS,
    ensureProfile,
    emblemSvg,
    renderPassportSection,
    cardHeadingExtras,
    setEmblem,
    setMotto,
    setBadge,
    cycleMemberRole,
    toggleSticker,
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
