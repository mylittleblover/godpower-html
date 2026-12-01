/* 七种状态的说明改成与道具卡片同构的列表：图标位 + 名称/标签 + 实际效果 + 使用要点。
   文案只保留规则要点，不再复述通用解释。 */
function competitionStatusGuideMarkup() {
  const rows = [
    {
      key: "burn",
      name: "灼烧",
      tag: "持续扣分",
      exact:
        "接下来 2 轮答题结算后各扣 1～3 分；不会将非负小组扣至负分（0 分保底）。",
      tip: "同一时间只能有一种状态，因此不会被中毒叠加，也无法在已有状态时施加。",
    },
    {
      key: "freeze",
      name: "冰冻",
      tag: "限制 All In",
      exact:
        "持续 2 轮答题：禁止 All In，仅压低基础答题正收益至 +1（不吞随机事件奖励）。",
      tip: "2 轮答题后自动解除；若中途尝试使用道具，本次使用作废并立刻解冻（原道具不消耗，但计为本轮已用道具）。",
    },
    {
      key: "paralysis",
      name: "麻痹",
      tag: "收益减半",
      exact:
        "持续 2 轮答题：禁止 All In，且常规答对时有 50% 概率使本次正向答题收益减半（至少 +1，不再直接归零）。",
      tip: "仅影响常规答对收益与 All In 资格；与中毒等其他负面状态互斥。",
    },
    {
      key: "poison",
      name: "中毒",
      tag: "稳定掉分",
      exact:
        "接下来 3 轮答题结算后各扣 2 分；不会将非负小组扣至负分（0 分保底）。",
      tip: "持续最久，适合在对手追分阶段施加。",
    },
    {
      key: "dizziness",
      name: "眩晕",
      tag: "目标反转",
      exact:
        "持续 2 次定向攻击使用或 3 轮答题后自然解除；期间每次定向攻击有 33% 概率反打自身。",
      tip: "仅对定向攻击道具生效，非定向与全局道具不触发；即使不用道具，3 轮答题后也会自然解除。",
    },
    {
      key: "invincible",
      name: "无敌",
      tag: "无敌星",
      exact:
        "持续 2 轮答题：免疫一切攻击（含刺刺龟壳与闪电）并超车压制 -1/4；常规答对获得基础 +4 再加当前总分 15%（封顶 +12，保底 +4），All In 答对免风险且总分 ×2（保底 +4），答错保分。",
      tip: "使用后立即释放主道具栏并清空已有负面状态；按答题轮次计时，与是否被攻击无关。",
    },
    {
      key: "mega",
      name: "巨大化",
      tag: "巨大蘑菇",
      exact:
        "持续 2 轮答题：防常规攻击、刺刺龟壳与闪电并超车压制 -1/4；常规答对固定 +4 分，不提供 All In 零风险保分或总分翻倍。",
      tip: "按答题轮次计时并清空已有负面状态；期间占用主要道具栏，到期后自动释放。",
    },
  ];
  return `<section class="competition-status-guide">
    <h3>七种状态效果</h3>
    <p class="competition-status-guide-sub">同一时间只能有一种状态：已有状态时不会再叠加新的状态；同种状态重复施加只刷新剩余时间。负面状态按答题轮次递减（眩晕同时受 2 次定向攻击或 3 轮答题上限约束），无敌与巨大化均按 2 轮答题计时。</p>
    <div class="item-reference-list competition-status-list">
      ${rows
        .map(
          (row) => `<div class="item-reference-row">
        <div class="item-reference-icon status-icon-${row.key}"><span>${statusGuideGlyph(row.key)}</span></div>
        <div class="item-reference-copy">
          <div class="item-reference-name">${escapeHtml(row.name)} <span class="item-reference-tag">${escapeHtml(row.tag)}</span></div>
          <div class="item-reference-tip"><b>实际效果：</b>${escapeHtml(row.exact)}</div>
          <div class="item-reference-tip item-reference-tactic"><b>使用要点：</b>${escapeHtml(row.tip)}</div>
        </div>
      </div>`,
        )
        .join("")}
    </div>
  </section>`;
}
function statusGuideGlyph(key) {
  return (
    {
      burn: "🔥",
      freeze: "❄",
      paralysis: "⚡",
      poison: "☠",
      dizziness: "💫",
      invincible: "⭐",
      mega: "🍄",
    }[key] || "◆"
  );
}
