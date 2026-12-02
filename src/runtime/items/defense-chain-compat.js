/* ===== ：基础防御道具破坏 / 炸弹连锁 / 百科重构 ===== */

const ITEM_BASIC_DEFENSE_KEYS = new Set([
  "green",
  "triple_green",
  "red",
  "triple_red",
  "banana",
  "triple_banana",
  "bomb",
]);
const ITEM_SHELL_ATTACK_KEYS = new Set([
  "green",
  "triple_green",
  "red",
  "triple_red",
]);

/* 炸弹被摧毁时，按当前真实排名炸到持有者的上下相邻组；不伤持有者自己。 */
function explodeDestroyedBomb(
  holder,
  sourceId = null,
  reason = "炸弹兵被摧毁",
) {
  if (!holder) return [];
  const r = ranking();
  const i = r.findIndex((x) => x.id === holder.id);
  if (i < 0) return [];
  const targets = [r[i - 1], r[i + 1]].filter(
    (t) => t && t.id !== holder.id && eligibleForItems(t),
  );
  if (!targets.length) {
    tinyDefenseToast(`${holder.name} 的炸弹兵爆炸，但附近没有可波及的小组`);
    return [];
  }

  tinyDefenseToast(`${holder.name} 的炸弹兵被摧毁并爆炸`);
  targets.forEach((t, n) => {
    const loss = roundQuarter(t.score);
    if (loss > 0) applyItemScore(t, -loss, sourceId ?? holder.id, "bomb");
    try {
      setTimeout(() => flashBomb(t.id), 40 + n * 80);
    } catch (e) {}
  });
  return targets;
}

/* 直接摧毁“当前主要栏”的基础防御道具。三重道具也是整组摧毁，不只扣 1 次耐久。 */
function destroyPrimaryDefenseSlot(
  target,
  sourceId = null,
  reason = "特殊攻击",
) {
  const main = target?.inventory?.[0];
  if (!main || !ITEM_BASIC_DEFENSE_KEYS.has(main.key)) return null;

  const destroyedKey = main.key;
  target.inventory.splice(0, 1);
  const name = ITEM_DEFS[destroyedKey]?.name || "基础防御道具";
  tinyDefenseToast(`${target.name} 的主要道具「${name}」被${reason}摧毁`);

  if (destroyedKey === "bomb") {
    explodeDestroyedBomb(target, sourceId, reason);
  }
  return destroyedKey;
}

/* 刺刺龟壳：在真正进行伤害判定之前，先摧毁目标当前主要基础防御。
   随后才继续走原防御系统，因此星星、巨大蘑菇、害羞幽灵、喇叭等仍有效。 */

/* 星星 / 巨大蘑菇超越：
   保留原 -1/4 压制，并在结算前直接摧毁被超组当前主要基础防御。
   如果摧毁炸弹，爆炸可能反过来波及附近小组，包括超车者。 */
function detectOvertakePunish(actorId, beforeOrder) {
  const actor = state.groups.find((g) => g.id === actorId);
  if (
    !actor ||
    !actor.itemEffect ||
    !["star", "mega"].includes(actor.itemEffect.type)
  )
    return;

  const after = ranking().map((g) => g.id);
  const beforeIdx = beforeOrder.indexOf(actorId),
    afterIdx = after.indexOf(actorId);
  if (afterIdx < 0 || beforeIdx < 0 || afterIdx >= beforeIdx) return;

  const passed = beforeOrder
    .slice(afterIdx, beforeIdx)
    .filter((id) => id !== actorId);
  passed.forEach((id) => {
    const t = state.groups.find((g) => g.id === id);
    if (!t || !eligibleForItems(t)) return;

    destroyPrimaryDefenseSlot(
      t,
      actorId,
      actor.itemEffect.type === "star" ? "无敌星超车" : "巨大蘑菇超车",
    );

    /* 继续保留旧版超车 -1/4 压制。 */
    if (!tryDefend(t, "normal")) {
      const loss = roundQuarter(t.score);
      t.score -= loss;
      t.displayScore = t.score;
      if (loss > 0) {
        globalThis.LessonSession?.recordItemScoreDelta(state, t, -loss);
      }
    }
  });
}

/* 闪电防御：定时幽灵 -> 羽毛闪避(+2分) -> 无敌星 / 巨大蘑菇 -> 普通幽灵。 */
function tryDefendLightning(target) {
  const collector =
    typeof currentDefenseCollector === "function"
      ? currentDefenseCollector()
      : null;
  if (
    Number(target?.booRoundsLeft || 0) > 0 &&
    Number(target?.booShield || 0) > 0
  ) {
    if (typeof recordDefenseOutcome === "function")
      recordDefenseOutcome(collector, {
        defenderGroupUid: target.groupUid,
        defenderKey: "boo",
        attackerItemKey: "lightning",
      });
    tinyDefenseToast(
      `${target.name} 的害羞幽灵保护阻挡了闪电（剩余 ${target.booRoundsLeft} 次答题）`,
    );
    setTimeout(
      () => playAttackTargetFx(target.id, "lightning", true),
      120,
    );
    return true;
  }

  if (Number(target?.itemEffect?.featherDodge || 0) > 0) {
    target.itemEffect.featherDodge = Math.max(
      0,
      Number(target.itemEffect.featherDodge || 0) - 1,
    );
    if (target.itemEffect.featherDodge <= 0)
      delete target.itemEffect.featherDodge;
    if (Object.keys(target.itemEffect).length === 0) target.itemEffect = null;
    const bonus = globalThis.ItemModules
      ? ItemModules.scoreDelta("feather", 2)
      : 2;
    target.score = (Number(target.score) || 0) + bonus;
    target.displayScore = target.score;
    if (typeof recordDefenseOutcome === "function")
      recordDefenseOutcome(collector, {
        defenderGroupUid: target.groupUid,
        defenderKey: "feather",
        attackerItemKey: "lightning",
      });
    tinyDefenseToast(
      `${target.name} 使用羽毛跃起，闪避了闪电并反击 +${bonus} 分`,
    );
    setTimeout(
      () => playAttackTargetFx(target.id, "lightning", true),
      120,
    );
    return true;
  }

  const type = target?.itemEffect?.type;
  if (["star", "mega"].includes(type)) {
    if (typeof recordDefenseOutcome === "function")
      recordDefenseOutcome(collector, {
        defenderGroupUid: target.groupUid,
        defenderKey: type,
        effectActivationId: target?.itemEffect?.activationId || type,
        attackerItemKey: "lightning",
      });
    const name = ITEM_DEFS[type]?.name || "持续状态";
    // 防御按答题轮次计时，挡下闪电不消耗轮次。
    tinyDefenseToast(`${target.name} 的${name}阻挡了闪电`);
    setTimeout(() => playAttackTargetFx(target.id, "lightning", true), 120);
    return true;
  }

  if (Number(target?.booShield || 0) > 0) {
    target.booShield = Math.max(0, Number(target.booShield || 0) - 1);
    if (typeof recordDefenseOutcome === "function")
      recordDefenseOutcome(collector, {
        defenderGroupUid: target.groupUid,
        defenderKey: "boo",
        attackerItemKey: "lightning",
      });
    tinyDefenseToast(`${target.name} 的害羞幽灵保护阻挡了闪电`);
    setTimeout(
      () => playAttackTargetFx(target.id, "lightning", true),
      120,
    );
    return true;
  }

  return false;
}

/* 百科重新接管为固定左图 + 右文。 */



/* 已打开百科时即时刷新一次。 */
try {
  if (
    document.getElementById("aboutBackdrop")?.classList.contains("active") &&
    document.querySelector('[data-about="items"]')?.classList.contains("active")
  ) {
    renderAbout("items");
  }
} catch (e) {}
