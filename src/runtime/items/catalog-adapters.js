const ITEM_CATALOG_ORDER = [
  "coin",
  "mushroom",
  "triple_mushroom",
  "coin_shell",
  "question",
  "item_box",
  "green",
  "triple_green",
  "red",
  "triple_red",
  "banana",
  "triple_banana",
  "horn",
  "bomb",
  "hammer",
  "spiny",
  "fire_flower",
  "ice_flower",
  "boomerang_flower",
  "kamek",
  "lightning",
  "blooper",
  "boo",
  "feather",
  "star",
  "mega",
  "bullet",
  "power",
];

function catalogItemKeys() {
  return ITEM_CATALOG_ORDER.filter((k) => ITEM_DEFS[k]);
}

function itemAdminButton(k, gid) {
  const d = ITEM_DEFS[k];
  return `<button class="btn item-admin-add" onclick="godAddCatalogItem(${gid},'${k}')">${itemVisual(k)} <span>${escapeHtml(d.name)}</span></button>`;
}

function godAddCatalogItem(gid, key) {
  return godAddQueueItem(gid, key);
}

/* ===== ：撤销 临时追加式 UI，统一走原生 26 项 renderer ===== */
