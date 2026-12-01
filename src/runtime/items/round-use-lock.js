/* ===== ：答题阶段每组每题只能使用一次道具，且使用后禁止 All In =====
   规则：
   - 仅在 roundActive && !evaluated 的答题阶段生效；
   - 道具“真正成功使用”后才锁定，不把失败尝试算进去；
   - 若本组此前已 All In，成功使用道具时自动取消 All In；
   - 本题后续不能再次 All In；同一枚道具可继续消耗剩余次数，不能使用另一枚；
   - 下一题自动重置。 */

function resetRoundItemUseLocks() {
  state.groups.forEach((g) => {
    ItemRoundUse.reset(g);
  });
}

function refreshAllInMusicAfterItemUse() {
  try {
    const ratioMet = checkAllInRatio();
    if (ratioMet) {
      if (bgmEngine.state === "THINKING") bgmTransitionThinkingToBattle();
    } else {
      if (bgmEngine.state === "BATTLE" || bgmEngine.state === "TRANSITION") {
        bgmTransitionBattleToThinking();
      }
    }
  } catch (e) {}
}

function markItemUsedThisRound(groupOrId, item) {
  if (!state.roundActive || state.evaluated) return;

  const g =
    groupOrId && typeof groupOrId === "object"
      ? state.groups.includes(groupOrId)
        ? groupOrId
        : null
      : state.groups.find((x) => x.id === groupOrId);
  if (!g) return;

  ItemRoundUse.mark(g, item);

  /* 如果先 All In 后用道具，成功使用道具时撤销 All In。 */
  if (g.allIn) {
    g.allIn = false;
    refreshAllInMusicAfterItemUse();
    showToast(`${g.name} 已使用道具，本题 All In 自动取消`);
  }

  // The enclosing item command owns validation, persistence and one refresh.
}

/* 最外层主动使用守门。无论卡片点击、详情窗口还是举手窗口，最后都会经过这里。 */

/* 使用过道具后，本题不能再开启 All In。 */
/* All In guard is now owned by application/answer-commands.js. */

/* Per-round item locks are reset inside the transactional start command. */

/* 卡片上的 All In 也直接禁用，而不是非得让用户点击之后才发现。
   顺便给主要道具小格一个视觉锁定状态。 */

/* 兼容旧存档：如果不是答题阶段，不应把上一题的锁永久带到下一次比赛。 */
try {
  if (!state.roundActive || state.evaluated) {
    state.groups.forEach((g) => {
      g.itemUsedThisRound = false;
    });
  } else {
    state.groups.forEach((g) => {
      g.itemUsedThisRound = !!g.itemUsedThisRound;
    });
  }
} catch (e) {}
