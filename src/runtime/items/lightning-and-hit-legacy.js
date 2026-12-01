const ATTACK_HIT_CLASS = {
  green: "hit-green-shell",
  triple_green: "hit-green-shell",
  red: "hit-red-shell",
  triple_red: "hit-red-shell",
  spiny: "hit-spiny",
  banana: "hit-banana",
  triple_banana: "hit-banana",
  horn: "hit-horn",
  bomb: "hit-bomb",
  hammer: "hit-hammer",
  lightning: "hit-lightning",
  fire_flower: "hit-fire",
  ice_flower: "hit-ice",
  boomerang_flower: "hit-boomerang",
};
function attackHitClass(key) {
  return ATTACK_HIT_CLASS[key] || "hit-generic";
}

function clearAttackHitFx(card) {
  if (!card) return;
  [...card.classList]
    .filter((x) => x.startsWith("hit-"))
    .forEach((x) => card.classList.remove(x));
  card.classList.remove("card-defend-fx");
  card.style.removeProperty("--hitc");
}

function applyLightningHit(caster, target) {
  if (!target || !eligibleForItems(target)) return false;

  const execute = () => {
    if (tryDefendLightning(target)) return false;

    const before = Number(target.score) || 0;
    target.score =
      before -
      (globalThis.ItemModules
        ? ItemModules.scoreDelta("lightning", roundHalf(before))
        : roundHalf(before));
    target.displayScore = target.score;

    // 被劈中后所有背包道具直接消失。
    target.inventory = [];

    // 强力冲刺蘑菇的持续效果强制解除。
    if (target.itemEffect?.type === "power") {
      target.itemEffect = null;
    }

    setTimeout(
      () => playAttackTargetFx(target.id, "lightning", false),
      120,
    );
    return true;
  };

  if (typeof runWithAttackRenderGate === "function") {
    return runWithAttackRenderGate(execute);
  }
  return execute();
}

/* ：开发期奖池完整性检查，避免以后再新增道具却忘了接概率表。 */
(function validateItemPoolCoverage() {
  try {
    const sample = itemDropWeights(12, 24);
    const missing = Object.keys(ITEM_DEFS).filter((k) => !(k in sample));
    if (missing.length) console.warn("道具权重池缺失：", missing);
  } catch (e) {}
})();

/* ===== ：主要道具 / 次要道具队列系统 =====
   规则：
   1. inventory[0] 永远是主要道具，只允许主要道具被主动使用；
   2. inventory[1]/[2] 为次要道具，严格按获得顺序晋升；
   3. 三重道具必须 charges 全部耗尽后才释放主栏；
   4. 无敌星 / 巨大蘑菇 / 强力冲刺蘑菇激活后都属于“卡手”主要道具，
      持续状态彻底结束前，后续道具不得晋升或使用；
   5. 被动防御同样只允许主要道具参与，避免次要道具绕过队列。
*/
