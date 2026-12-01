let handEffectSuppress = false;
function captureScoreSnapshot() {
  return new Map(state.groups.map((g) => [g.id, Number(g.score) || 0]));
}
function showHandEffect(key, before, note = "") {
  const box = document.getElementById("handEffectCard"),
    overlay = document.getElementById("handEffectOverlay");
  if (!box || !overlay) return;
  const lines = [];
  state.groups.forEach((g) => {
    const old = before.get(g.id);
    if (old == null) return;
    const now = Number(g.score) || 0,
      delta = now - old;
    if (delta)
      lines.push(
        `<div class="hand-effect-line ${delta > 0 ? "pos" : "neg"}">${escapeHtml(g.name)}：${delta > 0 ? "+" : ""}${delta} 分</div>`,
      );
  });
  if (!lines.length)
    lines.push(
      `<div class="hand-effect-line neutral">${escapeHtml(note || "本次道具未造成直接分数变化")}</div>`,
    );
  box.innerHTML = `<div class="hand-effect-icon">${itemVisual(key)}</div>
    <div class="hand-effect-name">${escapeHtml(ITEM_DEFS[key]?.name || "道具")}</div>
    <div class="hand-effect-lines">${lines.join("")}</div>`;
  overlay.classList.add("active");
  clearTimeout(showHandEffect._timer);
  showHandEffect._timer = setTimeout(
    () => overlay.classList.remove("active"),
    2200,
  );
}
function handUseOne() {
  const g = state.groups.find((x) => x.id === handRaiseGroupId),
    it = g?.inventory?.[0];
  if (!g || !it) {
    showToast("该组当前没有主要道具");
    return;
  }
  const key = it.key,
    before = captureScoreSnapshot();
  // Using from the dock hand panel also plays the full-screen cinematic, the
  // same as the floating window's hand menu.
  globalThis.HandItemCinematic?.mark(g.id);
  const ok = useItem(g.id, 0);
  if (ok !== false) setTimeout(() => showHandEffect(key, before), 60);
  renderHandRewardControls();
}
function handUseAllTriple() {
  const g = state.groups.find((x) => x.id === handRaiseGroupId),
    it = g?.inventory?.[0];
  if (!g || !it || !TRIPLE_ITEM_KEYS.has(it.key)) {
    showToast("当前主要道具不是三重道具");
    return;
  }
  const key = it.key,
    before = captureScoreSnapshot();
  let left = Math.min(3, Number(it.charges) || 0);
  handEffectSuppress = true;
  // The first shot of a triple volley drives the cinematic; the rest just fire.
  globalThis.HandItemCinematic?.mark(g.id);
  const fire = () => {
    const live = state.groups.find((x) => x.id === handRaiseGroupId);
    if (!live?.inventory?.[0] || live.inventory[0].key !== key || left <= 0) {
      handEffectSuppress = false;
      showHandEffect(key, before, "连发结束");
      renderHandRewardControls();
      return;
    }
    useItem(live.id, 0);
    left--;
    setTimeout(fire, 520);
  };
  fire();
}
function renderHandRewardControls() {
  const box = document.getElementById("handRewardBox");
  const g = state.groups.find((x) => x.id === handRaiseGroupId);
  if (!box || !g) return;
  const main = g.inventory?.[0],
    triple = main && TRIPLE_ITEM_KEYS.has(main.key) && Number(main.charges) > 1;
  const drawDisabled = !eligibleForItems(g) || g.inventory.length >= 3;
  box.innerHTML = `<div class="hand-rewards">
    <b style="width:100%">回答正确 · 选择奖励</b>
    ${ClassroomFeedback.slotMarkup("hand")}
    <div class="cf-hand-custom"><input id="handCustomScore" type="number" step="1" placeholder="自由增减" aria-label="举手自由分值"><button class="btn btn-primary" onclick="ClassroomFeedback.customHand()">应用</button></div>
    <button class="btn btn-primary" onclick="handDrawItem()" ${drawDisabled ? "disabled" : ""}>${typeof GodpowerTheme !== "undefined" && typeof GodpowerTheme.icon === "function" ? GodpowerTheme.icon("gift") : ""}<span>抽取道具</span></button>
    <button class="btn btn-warning" onclick="handUseOne()" ${!main ? "disabled" : ""}>${main ? `使用 1 次：${escapeHtml(ITEM_DEFS[main.key]?.name || "道具")}` : "无主要道具"}</button>
    ${triple ? `<button class="btn btn-danger" onclick="handUseAllTriple()">连发剩余 ${main.charges} 次</button>` : ""}
  </div>`;
}
/* 正确判定后使用新版奖励栏 */
/* 抽完道具仍留在手动举手菜单；只保留“完成”，完成也不强制关窗。 */
/* ---------- 8. 道具百科重新排序 + 使用技巧 ---------- */
