/* ===== ：独立当前排名预览 + 道具不改变卡片排序 ===== */

let _rankPreviewLastSig = "";
function renderBattleRankPreview() {
  const blooper = Number(state.itemGlobal?.blooperUntil || 0) > Date.now();
  const box = document.getElementById("battleRankPreviewGrid");
  if (
    !box ||
    !state.resizerEnabled ||
    (typeof currentView === "string" && currentView !== "battle")
  ) {
    if (blooper && box) {
      box
        .querySelectorAll(".battle-rank-score")
        .forEach((el) => (el.textContent = "???"));
    }
    return;
  }

  let ranked = [];
  if (blooper) {
    ranked = state.groups
      .slice()
      .sort((a, b) => Number(a.groupNo || a.id) - Number(b.groupNo || b.id));
  } else {
    try {
      ranked =
        typeof ranking === "function"
          ? ranking()
          : state.groups
              .slice()
              .sort((a, b) => Number(b.score) - Number(a.score));
    } catch (e) {
      ranked = state.groups
        .slice()
        .sort((a, b) => Number(b.score) - Number(a.score));
    }
  }

  const sig =
    (blooper ? "1|" : "0|") +
    ranked
      .map((g) => {
        const no =
          typeof groupNoText === "function"
            ? groupNoText(g)
            : String(g.groupNo || g.id || "");
        return `${g.id}:${no}:${g.name}:${g.color}:${blooper ? "?" : g.score}`;
      })
      .join("|");
  if (sig === _rankPreviewLastSig && box.childElementCount === ranked.length) {
    if (blooper) {
      box
        .querySelectorAll(".battle-rank-score")
        .forEach((el) => (el.textContent = "???"));
    }
    return;
  }
  _rankPreviewLastSig = sig;

  const uiIcon = (name) =>
    window.GodpowerTheme?.icon ? window.GodpowerTheme.icon(name) : "";
  box.innerHTML = ranked
    .map((g, i) => {
      const rank = i + 1;
      const no =
        typeof groupNoText === "function"
          ? groupNoText(g)
          : String(g.groupNo || g.id || "");
      const medal = blooper
        ? `<span class="battle-rank-num">?</span>`
        : rank === 1
          ? `<span class="battle-rank-medal rank-gold" style="display:inline-flex;align-items:center;justify-content:center;gap:2px;color:var(--animal-warning-color-active, #dba90e)" aria-label="第 1 名">${uiIcon("crown")}<span>1</span></span>`
          : rank === 2
            ? `<span class="battle-rank-medal rank-silver" style="display:inline-flex;align-items:center;justify-content:center;gap:2px;color:var(--animal-text-color-muted-aa, #725d42)" aria-label="第 2 名">${uiIcon("medal")}<span>2</span></span>`
            : rank === 3
              ? `<span class="battle-rank-medal rank-bronze" style="display:inline-flex;align-items:center;justify-content:center;gap:2px;color:#e59266" aria-label="第 3 名">${uiIcon("medal")}<span>3</span></span>`
              : `<span class="battle-rank-num">${rank}</span>`;
      const scoreText = blooper ? "???" : `${g.score}分`;
      const titleText = blooper
        ? `${escapeHtml(g.name)} · 第 ${no} 组 · 墨汁遮挡中`
        : `第 ${rank} 名 · ${escapeHtml(g.name)} · 第 ${no} 组 · ${g.score} 分`;
      return `<div class="battle-rank-chip ${!blooper && rank <= 3 ? `rank-${rank}` : ""}" style="--rank-group-color:${g.color || "#19c8b9"}" title="${titleText}">
      <div class="battle-rank-no">${medal}</div>
      <div class="battle-rank-name">${escapeHtml(g.name)}</div>
      <div class="battle-rank-score">${scoreText}</div>
    </div>`;
    })
    .join("");
}

/* 排名预览跟随所有卡片刷新实时更新。 */

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    try {
      forceRankSort = false;
      renderBattleRankPreview();
    } catch (e) {}
  }, 80);
});
