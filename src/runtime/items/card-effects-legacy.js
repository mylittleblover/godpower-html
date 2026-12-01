const CARD_ITEM_FX_CLASS = {
  green_shell: "cfx-green",
  triple_green: "cfx-green",
  red_shell: "cfx-red",
  triple_red: "cfx-red",
  spiny_shell: "cfx-spiny",
  banana: "cfx-banana",
  triple_banana: "cfx-banana",
  super_horn: "cfx-horn",
  bob_omb: "cfx-bomb",
  hammer: "cfx-hammer",
  coin: "cfx-coin",
  coin_shell: "cfx-rise",
  question_block: "cfx-rise",
  mushroom: "cfx-mushroom",
  triple_mushroom: "cfx-mushroom",
  boo: "cfx-boo",
  blooper: "cfx-blooper",
  lightning: "cfx-lightning",
  star: "cfx-star",
  giant_mushroom: "cfx-giant",
  bullet_bill: "cfx-bullet",
  power_mushroom: "cfx-power",
  feather: "cfx-feather",
  fire_flower: "cfx-fireflower",
  ice_flower: "cfx-iceflower",
  boomerang_flower: "cfx-boomerang",
  green: "cfx-green",
  red: "cfx-red",
  spiny: "cfx-spiny",
  horn: "cfx-horn",
  bomb: "cfx-bomb",
  question: "cfx-rise",
  mega: "cfx-giant",
  bullet: "cfx-bullet",
  power: "cfx-power",
};
const CARD_HIT_COLOR = {
  green_shell: "#22c55e",
  triple_green: "#22c55e",
  red_shell: "#ef4444",
  triple_red: "#ef4444",
  spiny_shell: "#3b82f6",
  banana: "#eab308",
  triple_banana: "#eab308",
  super_horn: "#f97316",
  bob_omb: "#f97316",
  hammer: "#64748b",
  boo: "#8b5cf6",
  blooper: "#111827",
  lightning: "#facc15",
  fire_flower: "#f97316",
  ice_flower: "#38bdf8",
  boomerang_flower: "#3b82f6",
  green: "#22c55e",
  red: "#ef4444",
  spiny: "#2563eb",
  horn: "#f97316",
  bomb: "#ea580c",
};
function battleCard(id) {
  return (
    document.querySelector(
      `#view-battle .group-row-card[data-group-id="${id}"]`,
    ) || document.querySelector(`.group-row-card[data-group-id="${id}"]`)
  );
}
function clearCardFx(card) {
  if (!card) return;
  [...card.classList]
    .filter(
      (x) =>
        x.startsWith("cfx-") ||
        [
          "card-use-fx",
          "card-hit-fx",
          "card-defend-fx",
          "card-heal-fx",
        ].includes(x),
    )
    .forEach((x) => card.classList.remove(x));
  card.querySelectorAll(".card-fx-badge").forEach((x) => x.remove());
  card.style.removeProperty("--hitc");
}
const addPrevTarget = (r, i, add) => add(r[i - 1]);
const addNextTarget = (r, i, add) => add(r[i + 1]);
const addAheadTargets = (r, i, add) => {
  for (let j = 0; j < i; j++) add(r[j]);
};
const CARD_FX_TARGET_BY_KEY = {
  red_shell: addPrevTarget,
  triple_red: addPrevTarget,
  boo: addPrevTarget,
  banana: addNextTarget,
  triple_banana: addNextTarget,
  super_horn: (r, i, add) => {
    add(r[i - 1]);
    add(r[i + 1]);
  },
  spiny_shell: (r, _i, add) => add(r[0]),
  lightning: addAheadTargets,
  coin_shell: addAheadTargets,
  question_block: (r, i, add) => {
    for (let j = i + 1; j < r.length; j++) add(r[j]);
  },
};
function cardFxTargets(key, gid) {
  const r = ranking(),
    i = r.findIndex((g) => g.id === gid),
    ids = [],
    add = (g) => {
      if (g && g.id !== gid && !ids.includes(g.id)) ids.push(g.id);
    };
  CARD_FX_TARGET_BY_KEY[key]?.(r, i, add);
  return ids;
}

/* ===== ：持久化、设置页、窗口、菜单音乐、UI 图标、道具音效 ===== */

/* 1. 道具与历史跨关闭保存 */
