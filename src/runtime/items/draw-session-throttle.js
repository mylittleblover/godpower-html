/* ===== ：修复闪电 / 鱿鱿冷却计数单位 =====
   的问题：
   “全局抽取一次”会给很多小组各发 1 个道具，但旧逻辑把“每个小组拿到 1 个道具”
   都计成一次抽取。因此 16 组一次全局抽取里，冷却序号会连续 +16，
   闪电 / 鱿鱿甚至可能在同一轮全局抽取里重新解禁。

   新规则：
   - 点一次“全局道具抽取” = 1 个全局抽取轮次；
   - 点一次“举手奖励抽取” = 1 个全局抽取轮次；
   - 闪电 / 鱿鱿被抽中后，接下来 4 个“抽取轮次”完全禁用；
   - 到第 5 个抽取轮次才重新开放；
   - 同一个全局抽取轮次内，闪电 / 鱿鱿各最多出现 1 次。
*/

function ensureDrawSessionThrottle() {
  ensureItemState();

  if (
    !state.itemGlobal.drawSessionThrottle ||
    typeof state.itemGlobal.drawSessionThrottle !== "object"
  ) {
    state.itemGlobal.drawSessionThrottle = {
      sessionNo: 0,
      nextEligibleSession: { lightning: 0, blooper: 0 },
    };
  }

  const t = state.itemGlobal.drawSessionThrottle;
  t.sessionNo = Math.max(0, Math.floor(Number(t.sessionNo) || 0));

  if (!t.nextEligibleSession || typeof t.nextEligibleSession !== "object") {
    t.nextEligibleSession = { lightning: 0, blooper: 0 };
  }
  ["lightning", "blooper"].forEach((k) => {
    t.nextEligibleSession[k] = Math.max(
      0,
      Math.floor(Number(t.nextEligibleSession[k]) || 0),
    );
  });

  return t;
}

let activeGlobalDrawSession = null;

function beginDrawSession(kind) {
  const t = ensureDrawSessionThrottle();
  t.sessionNo += 1;

  activeGlobalDrawSession = {
    no: t.sessionNo,
    kind,
    selectedGlobalUnique: new Set(),
  };

  /* 状态在动画开始时就存下来，刷新页面也不会把轮次吃掉。 */
  try {
    saveState();
  } catch (e) {}
  return activeGlobalDrawSession;
}

function sessionRestrictedWeights(g) {
  const r = ranking();
  const pos = Math.max(1, r.findIndex((x) => x.id === g.id) + 1);
  const W = { ...itemDropWeights(pos, r.length) };

  const t = ensureDrawSessionThrottle();
  const sessionNo = activeGlobalDrawSession?.no || t.sessionNo;

  for (const key of ["lightning", "blooper"]) {
    const next = Math.max(0, Number(t.nextEligibleSession[key]) || 0);

    /* 还没到重新开放的轮次。 */
    if (sessionNo < next) {
      W[key] = 0;
      continue;
    }

    /* 同一轮全局抽取里已经有人拿过，就绝不再出现第二个。 */
    if (activeGlobalDrawSession?.selectedGlobalUnique?.has(key)) {
      W[key] = 0;
    }
  }

  /* 原有场上唯一性仍继续生效。 */
  if (itemExistsOnField("lightning")) W.lightning = 0;
  if (itemExistsOnField("blooper")) W.blooper = 0;

  return W;
}

function commitSessionDraw(g, key) {
  const t = ensureDrawSessionThrottle();
  const sessionNo = activeGlobalDrawSession?.no || t.sessionNo;

  if (GLOBAL_COOLDOWN_ITEMS.has(key)) {
    /* 本轮抽中后，第 1~4 个后续轮次禁用，第 5 个后续轮次恢复。
       例如第 10 轮抽中，则 11~14 禁用，第 15 轮重新开放。 */
    t.nextEligibleSession[key] = sessionNo + 5;

    if (activeGlobalDrawSession) {
      activeGlobalDrawSession.selectedGlobalUnique.add(key);
    }
  }
}

/* 最终挑选器再次接管。
   现已统一收口至 ItemDrawBlocks.pick / ItemDrawPolicy，此处仅保留设置页冷却说明同步。 */

/* 最外层全局抽取包装：
   只有确实具备可抽取小组、且不是正在抽取时，才开始计一个“抽取轮次”。 */

/* 举手奖励同样算一个抽取轮次。 */

/* 数据页说明改成“Product.180 + 抽取轮次”，避免再把“发了几个道具”误认为“抽了几次”。 */
function refreshDrawCooldownInfo() {
  const host = document.getElementById("drawCooldownInfo");
  if (!host) return;

  const t = ensureDrawSessionThrottle();
  const cfg = globalThis.ItemDrawPolicy?.normalizeConfig?.(
    state.itemGlobal?.drawConfig,
  );
  const modeSpec = cfg && globalThis.ItemDrawPolicy?.modeSpec?.(cfg.mode);

  const text = (key, label) => {
    const next = Number(t.nextEligibleSession[key] || 0);
    if (!next || t.sessionNo >= next) return `${label}：当前可抽取`;
    return `${label}：第 ${next} 个抽取轮次重新开放（当前第 ${t.sessionNo} 轮）`;
  };

  host.innerHTML = `
    <b>抽取冷却规则（MKWorld Product.180）</b>
    <span>当前模式：${modeSpec ? modeSpec.name : "24 车标准赛"} · 预设：${cfg ? cfg.switchPreset : "ALL"} · 计时：${cfg?.timingMode === "rounds" ? "按抽取轮次" : "实时帧/秒"}</span>
    <span>闪电 / 鱿鱿 / 刺刺龟壳均受全局开启延迟、间隔冷却与场上数量上限约束。</span>
    <small>当前全局抽取轮次：${t.sessionNo}</small>
    <small>${text("lightning", "闪电")}</small>
    <small>${text("blooper", "鱿鱿")}</small>
  `;
  if (typeof updateSpinyCooldownLine === "function") {
    updateSpinyCooldownLine();
  }
}

/* 旧抽取序号和单组强力禁抽记录不参与现行候选判定。 */
setTimeout(() => {
  try {
    refreshDrawCooldownInfo();
  } catch (e) {}
}, 300);
