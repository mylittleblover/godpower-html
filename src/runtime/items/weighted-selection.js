function heldItemKeys(g) {
  return new Set((g?.inventory || []).map((it) => it?.key).filter(Boolean));
}
function weightedPickNoRepeat(weights, blocked = new Set()) {
  const filtered = {};
  Object.entries(weights || {}).forEach(([k, w]) => {
    const n = Number(w) || 0;
    if (n > 0 && !blocked.has(k)) filtered[k] = n;
  });
  if (Object.keys(filtered).length) return weightedPick(filtered);
  return null;
}
function pickItemForGroup(g, batchUsed = new Set()) {
  if (typeof ItemDrawBlocks !== "undefined" && ItemDrawBlocks?.pick) {
    return ItemDrawBlocks.pick(g, batchUsed);
  }
  const r = ranking(),
    pos = Math.max(1, r.findIndex((x) => x.id === g.id) + 1);
  const weights = itemDropWeights(pos, r.length);
  const held = heldItemKeys(g);
  let k = weightedPickNoRepeat(weights, new Set([...batchUsed, ...held]));
  if (!k) k = weightedPickNoRepeat(weights, held);
  if (!k) k = weightedPick(weights);
  return k;
}

/* 重写全局抽取：保留 的平滑轮盘，只修改布局与最终防重复逻辑。 */

/* 举手抽取：同样避免抽到该组已持有的同种道具。 */
