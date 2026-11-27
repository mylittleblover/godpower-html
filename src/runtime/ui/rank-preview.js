/* ===== V2.17.21：独立当前排名预览 + 道具不改变卡片排序 ===== */

let _rankPreviewLastSig = "";
function renderBattleRankPreviewV21721() {
  const box = document.getElementById("battleRankPreviewGridV21721");
  if (!box || (typeof currentView === "string" && currentView !== "battle"))
    return;

  let ranked = [];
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

  const blooper = Number(state.itemGlobal?.blooperUntil || 0) > Date.now();
  const sig =
    (blooper ? "1|" : "0|") +
    ranked
      .map((g) => {
        const no =
          typeof groupNoTextV213 === "function"
            ? groupNoTextV213(g)
            : String(g.groupNo || g.id || "");
        return `${g.id}:${no}:${g.name}:${g.color}:${g.score}`;
      })
      .join("|");
  if (sig === _rankPreviewLastSig && box.childElementCount === ranked.length)
    return;
  _rankPreviewLastSig = sig;

  const uiIcon = (name) =>
    window.GodpowerTheme?.icon ? window.GodpowerTheme.icon(name) : "";
  box.innerHTML = ranked
    .map((g, i) => {
      const rank = i + 1;
      const no =
        typeof groupNoTextV213 === "function"
          ? groupNoTextV213(g)
          : String(g.groupNo || g.id || "");
      const medal =
        rank === 1
          ? `<span class="battle-rank-medal rank-gold" style="display:inline-flex;align-items:center;justify-content:center;gap:2px;color:var(--animal-warning-color-active, #dba90e)" aria-label="第 1 名">${uiIcon("crown")}<span>1</span></span>`
          : rank === 2
            ? `<span class="battle-rank-medal rank-silver" style="display:inline-flex;align-items:center;justify-content:center;gap:2px;color:var(--animal-text-color-muted-aa, #725d42)" aria-label="第 2 名">${uiIcon("medal")}<span>2</span></span>`
            : rank === 3
              ? `<span class="battle-rank-medal rank-bronze" style="display:inline-flex;align-items:center;justify-content:center;gap:2px;color:#e59266" aria-label="第 3 名">${uiIcon("medal")}<span>3</span></span>`
              : `<span class="battle-rank-num">${rank}</span>`;
      return `<div class="battle-rank-chip ${rank <= 3 ? `rank-${rank}` : ""}" style="--rank-group-color:${g.color || "#19c8b9"}" title="第 ${rank} 名 · ${escapeHtml(g.name)} · 第 ${no} 组 · ${g.score} 分">
      <div class="battle-rank-no">${medal}</div>
      <div class="battle-rank-name">${escapeHtml(g.name)}</div>
      <div class="battle-rank-score">${g.score}分</div>
    </div>`;
    })
    .join("");
}

/* 排名预览跟随所有卡片刷新实时更新。 */

/* 进入比赛页时也立刻刷新，避免第一次看到旧排名。 */
const _v21721SwitchView = typeof switchView === "function" ? switchView : null;
if (_v21721SwitchView) {
  switchView = function (name, ...args) {
    const result = _v21721SwitchView.call(this, name, ...args);
    if (name === "battle") {
      v213ForceRankSort = false;
      setTimeout(() => {
        try {
          renderBattleRankPreviewV21721();
        } catch (e) {}
      }, 0);
    }
    return result;
  };
}

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    try {
      v213ForceRankSort = false;
      renderBattleRankPreviewV21721();
    } catch (e) {}
  }, 80);
});
