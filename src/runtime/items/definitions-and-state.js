const ITEM_DEFS = {
  coin: {
    name: "金币",
    icon: "🪙",
    kind: "boost",
    charges: 1,
    desc: "立即按全班正分均值获得积分：取班级正分均值 8% 四舍五入（保底 +2 分，中后期随均分提升约 +4～+6 分）。",
  },
  mushroom: {
    name: "冲刺蘑菇",
    icon: "🍄",
    kind: "boost",
    charges: 1,
    desc: "自己 +1/3（保底 +2 分）；主要栏持有时，遭遇刺刺龟壳可选择主动消耗进行闪避。",
  },
  triple_mushroom: {
    name: "三重冲刺蘑菇",
    icon: "🍄³",
    kind: "boost",
    charges: 3,
    desc: "3 次使用，每次自己 +1/6（保底 +2 分）；主要栏持有时遭遇刺刺龟壳可逐次主动消耗闪避；答题期间首次使用后禁止 All In，但同一枚剩余次数仍可继续使用。",
  },
  coin_shell: {
    name: "黄金龟壳",
    icon: "🟡",
    kind: "boost",
    charges: 1,
    desc: "自己 +1/3（保底 +4 分），同时所有排名高于自己的小组各小额 +2 分，稳拿大头缩小分差。",
  },
  question: {
    name: "？砖块",
    icon: "❓",
    kind: "boost",
    charges: 1,
    desc: "自己 +1/4，同时所有排名低于自己的小组也 +1/4。",
  },
  item_box: {
    name: "道具箱",
    icon: "🎁",
    kind: "tactic",
    charges: 1,
    desc: "为所有符合条件的小组按其排名抽取一个道具；负分或库存已满者跳过。使用者先释放道具箱槽位，再参与分发。",
  },
  green: {
    name: "绿龟壳",
    icon: "🟢",
    kind: "attack",
    def: "green",
    charges: 1,
    desc: "随机攻击一个其他合法小组，扣除当前积分的 1/3（合法他组 ≥ 6 组时排除末两名，不足 6 组时面向全体合法他组）；主要栏可用于基础防御。",
  },
  triple_green: {
    name: "三重绿龟壳",
    icon: "🟢³",
    kind: "attack",
    def: "green",
    charges: 3,
    desc: "3 次绿龟壳；每次随机攻击一个其他合法小组 -1/3（合法他组 ≥ 6 组时排除末两名，不足 6 组时面向全体合法他组），也可逐次用于基础防御。",
  },
  red: {
    name: "红龟壳",
    icon: "🔴",
    kind: "attack",
    def: "red",
    charges: 1,
    desc: "攻击当前排名紧邻的上一组 -1/3；若没有上方排名，道具仍会消耗但不产生效果。",
  },
  triple_red: {
    name: "三重红龟壳",
    icon: "🔴³",
    kind: "attack",
    def: "red",
    charges: 3,
    desc: "3 次红龟壳；每一发都按发动时的最新排名重新寻找紧邻上一组；无上方排名时该发直接消耗。",
  },
  banana: {
    name: "香蕉皮",
    icon: "🍌",
    kind: "attack",
    def: "yellow",
    charges: 1,
    desc: "攻击当前排名紧邻的下一组 -1/4；若无合法下方目标允许主动弃置腾出主道具栏；主要栏可用于基础防御。",
  },
  triple_banana: {
    name: "三重香蕉皮",
    icon: "🍌³",
    kind: "attack",
    def: "yellow",
    charges: 3,
    desc: "3 次香蕉皮；每一发都按发动时的最新排名重新寻找紧邻下一组，无合法下方目标时允许弃置腾出主道具栏，也可逐次用于基础防御。",
  },
  horn: {
    name: "超级喇叭",
    icon: "📣",
    kind: "attack",
    def: "orange",
    charges: 1,
    desc: "攻击紧邻自己的上一组与下一组，各 -1/4；也可防御一次攻击。遭遇刺刺龟壳时会询问是否主动消耗超级喇叭。",
  },
  bomb: {
    name: "炸弹兵",
    icon: "💣",
    kind: "attack",
    charges: 1,
    desc: "随机攻击目标并波及其实际排名相邻组，各 -1/4（合法他组 ≥ 6 组时中心目标排除末两名，不足 6 组时面向全体合法他组）；主要栏还能防御龟壳，被摧毁或触发防御时会爆炸。",
  },
  hammer: {
    name: "锤子",
    icon: "🔨",
    kind: "attack",
    charges: 1,
    desc: "只从排名高于自己的合法小组中随机选择最多 3 组（合法他组 ≥ 6 组时排除末两名，不足 6 组时面向全体合法他组），各扣除当前积分的 1/4；无合法目标时允许弃置腾出主道具栏。",
  },
  spiny: {
    name: "刺刺龟壳",
    icon: "🔵",
    kind: "attack",
    charges: 1,
    desc: "攻击当前第一名并扣除其当前积分的 1/2；会先处理第一名主要栏的基础防御，特殊防御仍可能抵挡；若自己已是第一名等无合法目标时，允许主动弃置腾出主道具栏。",
  },
  fire_flower: {
    name: "火之花",
    icon: "🌼",
    kind: "attack",
    charges: 3,
    slots: 1,
    desc: "3 发火球；每次从合法其他小组中随机攻击一组（合法他组 ≥ 6 组时排除末两名，不足 6 组时面向全体合法他组），扣当前积分 1/4；未被防御的命中追加灼烧，接下来 2 轮答题后各扣 1～3 分（非负小组 0 分保底）。",
  },
  ice_flower: {
    name: "冰之花",
    icon: "❄️",
    kind: "attack",
    charges: 3,
    slots: 1,
    desc: "3 发冰球；每次从尚未冰冻的合法其他小组中随机攻击一组（合法他组 ≥ 6 组时排除末两名，不足 6 组时面向全体合法他组），扣当前积分 1/5 并施加冰冻：禁止 All In，仅压低基础答题正收益至 +1（不吞随机事件奖励）；2 轮答题或尝试用道具后解除（原道具不消耗，但计为本轮已用道具）；没有合法未冻结目标时不消耗次数。",
  },
  boomerang_flower: {
    name: "回旋镖花",
    icon: "🪃",
    kind: "attack",
    charges: 3,
    slots: 1,
    desc: "3 次回旋镖；每次攻击上下相邻小组，各扣当前积分 1/8 并附加眩晕（接下来 2 次定向攻击有 33% 概率反打自身，持续 2 次定向攻击或 3 轮答题后自然解除）；不再摧毁整组基础防御，可被主栏基础防御正常抵挡。",
  },
  kamek: {
    name: "卡美克",
    icon: "🔮",
    kind: "attack",
    charges: 1,
    desc: "从合法其他小组中随机选择 1～3 个不同小组（合法他组 ≥ 6 组时排除末两名，不足 6 组时面向全体合法他组），分别施加灼烧、冰冻、麻痹、中毒、眩晕中的一种随机状态；现有防御可抵挡。",
  },
  lightning: {
    name: "闪电",
    icon: "⚡",
    kind: "tactic",
    charges: 1,
    desc: "攻击所有排名高于自己的小组；成功命中后积分减半，并清除其道具及强力冲刺蘑菇状态；无敌星、巨大蘑菇、害羞幽灵及羽毛等特殊防御可抵挡。",
  },
  blooper: {
    name: "鱿鱿",
    icon: "🦑",
    kind: "tactic",
    charges: 1,
    desc: "全场比分遮蔽 2 分钟；积分、领奖台、图表与比赛页顶部排名预览均显示为 ???。",
  },
  boo: {
    name: "害羞幽灵",
    icon: "👻",
    kind: "tactic",
    charges: 1,
    desc: "偷取紧邻上方小组最新获得的道具；若无上方排名或上方没有道具，则自动获得一个冲刺蘑菇。使用后获得持续 3 次答题的攻击防护，受攻击不会消耗持续次数。",
  },
  feather: {
    name: "羽毛",
    icon: "🪶",
    kind: "tactic",
    charges: 1,
    slots: 1,
    desc: "自动闪避下一次来自外部的攻击（含闪电），触发后消失并额外获得 +2 分起跳抄近道奖励。",
  },
  star: {
    name: "无敌星",
    icon: "⭐",
    kind: "status",
    charges: 1,
    desc: "释放主道具栏并进入无敌状态，持续 2 轮答题；清除负面状态，免疫一切攻击（含刺刺龟壳与闪电），超车时破除被超组基础防御并压制 -1/4；常规答对获得基础 +4 再加当前总分 15%（封顶 +12，保底 +4），All In 答对免风险且总分 ×2（保底 +4），答错保分。",
  },
  mega: {
    name: "巨大蘑菇",
    icon: "🍄‍🟫",
    kind: "status",
    charges: 1,
    desc: "占据主道具栏并进入巨大化状态，持续 2 轮答题，到期后释放主栏；清除负面状态，可防常规攻击、刺刺龟壳与闪电，超车时破除被超组基础防御并压制 -1/4；常规答对固定 +4 分，不提供 All In 零风险保分或总分翻倍。",
  },
  bullet: {
    name: "炮弹刺客",
    icon: "🚀",
    kind: "instant",
    charges: 1,
    desc: "向前冲刺并跃升至前方第 max(1, floor(总组数 / 4)) 组积分 +1（前方组数不足时追至第一名 +1；已第一名则 +1），冲刺后保留已有羽毛闪避。",
  },
  power: {
    name: "强力冲刺蘑菇",
    icon: "🌟🍄",
    kind: "status",
    charges: 1,
    desc: "占据主道具栏，持续 3 轮有效答题；常规答对时以答题前紧邻更高分组为目标，追至其常规结算后积分 +1（不蹭对方 All In 或无敌星翻倍，自然超过不降分，被冰冻或麻痹时不触发，多组发动不顺序连锁）。",
  },
};
let ITEM_KEYS = Object.keys(ITEM_DEFS);
// UI sorting must not change the cumulative weight order of existing draws.
const ITEM_DRAW_KEYS = Object.freeze([
  "green",
  "triple_green",
  "red",
  "triple_red",
  "spiny",
  "banana",
  "triple_banana",
  "horn",
  "bomb",
  "hammer",
  "coin",
  "coin_shell",
  "question",
  "mushroom",
  "triple_mushroom",
  "boo",
  "blooper",
  "lightning",
  "star",
  "mega",
  "bullet",
  "power",
  "feather",
  "fire_flower",
  "ice_flower",
  "boomerang_flower",
  "kamek",
  "item_box",
]);
globalThis.GodpowerItemCatalog = Object.freeze({
  list: () =>
    ITEM_KEYS.map((key) =>
      Object.freeze({
        key,
        name: ITEM_DEFS[key].name,
        desc: ITEM_DEFS[key].desc,
        kind: ITEM_DEFS[key].kind,
        charges: ITEM_DEFS[key].charges,
      }),
    ),
});
const ITEM_DEFENSE_KEYS = new Set([
  "green",
  "triple_green",
  "red",
  "triple_red",
  "banana",
  "triple_banana",
  "horn",
  "bomb",
]);
let activeItemGroupId = null,
  activeItemTab = "detail",
  itemDrawBusy = false,
  bulletTimer = null;

/* ：统一库存规范化。
   无效/旧版未知道具直接丢弃，不再错误替换成金币；
   同一小组同种道具只保留最早的一件。 */
function normalizeGroupInventory(inventory) {
  const seen = new Set();
  return (Array.isArray(inventory) ? inventory : [])
    .slice(0, 3)
    .filter((it) => {
      const key = it && it.key;
      if (!ITEM_DEFS[key] || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((it, i) => {
      const configuredCharges =
        Number.isInteger(it.configuredCharges) &&
        it.configuredCharges >= 1 &&
        it.configuredCharges <= 99
          ? it.configuredCharges
          : null;
      const maxCharges =
        configuredCharges ||
        Math.max(1, Number(ITEM_DEFS[it.key]?.charges) || 1);
      const storedCharges = Number(it.charges);
      const charges = Number.isFinite(storedCharges)
        ? Math.max(1, Math.min(maxCharges, Math.trunc(storedCharges)))
        : maxCharges;
      const acquiredAt = Number(it.acquiredAt) || Date.now() + i;
      const itemInstanceId = StableIdentity.isValidItemInstanceId(
        it.itemInstanceId,
      )
        ? it.itemInstanceId
        : StableIdentity.createItemInstanceId();
      const expectedKeys = 3 + 1 + (configuredCharges ? 1 : 0);
      if (
        Object.keys(it).length === expectedKeys &&
        it.charges === charges &&
        it.acquiredAt === acquiredAt &&
        it.itemInstanceId === itemInstanceId
      )
        return it;
      return {
        key: it.key,
        charges,
        acquiredAt,
        itemInstanceId,
        ...(configuredCharges ? { configuredCharges } : {}),
      };
    });
}

function ensureItemState() {
  state.groups.forEach((g) => {
    if (typeof CompetitionEffects !== "undefined")
      CompetitionEffects.normalize(g);
    if (!Array.isArray(g.inventory)) g.inventory = [];
    g.inventory = normalizeGroupInventory(g.inventory);
    if (!g.itemStats || typeof g.itemStats !== "object")
      g.itemStats = { correct: 0, wrong: 0, draws: 0, used: 0 };
    if (!g.itemEffect || typeof g.itemEffect !== "object") g.itemEffect = null;
    if (!Number.isFinite(g.booShield)) g.booShield = 0;
  });
  if (!state.itemGlobal || typeof state.itemGlobal !== "object")
    state.itemGlobal = { blooperUntil: 0, totalDraws: 0 };
  if (typeof ItemDrawPolicy !== "undefined") {
    state.itemGlobal.drawConfig = ItemDrawPolicy.normalizeConfig(
      state.itemGlobal.drawConfig,
    );
  }
  if (
    !state.itemGlobal.mkwState ||
    typeof state.itemGlobal.mkwState !== "object" ||
    Array.isArray(state.itemGlobal.mkwState)
  ) {
    state.itemGlobal.mkwState = {};
  }
  const mkw = state.itemGlobal.mkwState;
  if (
    !Number.isFinite(Number(mkw.matchStartedAt)) ||
    Number(mkw.matchStartedAt) <= 0
  )
    mkw.matchStartedAt = Date.now();
  if (
    !mkw.lastUsedAt ||
    typeof mkw.lastUsedAt !== "object" ||
    Array.isArray(mkw.lastUsedAt)
  )
    mkw.lastUsedAt = {};
  if (
    !mkw.lastUsedSession ||
    typeof mkw.lastUsedSession !== "object" ||
    Array.isArray(mkw.lastUsedSession)
  )
    mkw.lastUsedSession = {};
  try {
    if (typeof repairAllItemEffects === "function") repairAllItemEffects();
  } catch (e) {}
}
ensureItemState();
