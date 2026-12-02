const DOCK_HUMOR_COPY = {
  roundStatusBadge: {
    name: "战况播报",
    copy: "负责告诉你现在到底是在答题、结算，还是全班集体等待某个人终于按下按钮。",
  },
  correctAnswer: {
    name: "标准答案投票站",
    copy: "A、B、C、D 四选一。请谨慎决定，毕竟按错以后最先怀疑人生的通常不是学生，是老师。",
  },
  btnTransportPlayStop: {
    name: "上课 / 强制停止",
    copy: "点一下播放正式开课答题；进行中再点方块即可当场叫停，像遥控器一样干脆利落。",
  },
  btnMainAction: {
    name: "判定结算",
    copy: "选好标准答案后一键批改全班。对的加分，All In 的听天由命，绝不手软。",
  },
  btnNextRound: {
    name: "下一题",
    copy: "这一题的恩怨到此为止。点一下切入下一题，新的知识与新的红龟壳已在路上。",
  },
  btnForceEnd: {
    name: "到此为止",
    copy: "当场面已经不值得继续等下去时使用。教育工作偶尔也需要一个“别磨蹭了”的按钮。",
  },
  btnEndClass: {
    name: "下课 · 单节荣誉",
    copy: "展示本节课积分榜与单节之星，保留所有积分与道具，方便下节课接着开战。",
  },
  btnFinalSettlement: {
    name: "封神榜",
    copy: "把整场比赛正式结算。有人登顶，有人陪跑，还有人终于发现刚才那个 All In 真的不该按。",
  },
  dockItemDraw: {
    name: "道具抽取 · 全局 / 单组",
    copy: "点开可选择全员同时转盘，或聚光灯点名指定小组单独抽取。命运批发与定向空投自由切换。",
  },
  globalItemDraw: {
    name: "命运批发部",
    copy: "给所有符合条件的小组统一抽道具。公平地把随机性分发给每一个人，听起来甚至有点庄严。",
  },
  handRaise: {
    name: "举手办案处",
    copy: "谁举手、谁答对、谁拿奖励，都在这里处理。课堂参与度从此拥有了可点击界面。",
  },
  picker: {
    name: "天选之人",
    copy: "随机点名。算法没有私人恩怨，所以被抽到时请不要盯着屏幕看，它也不会心虚。",
  },
  about: {
    name: "规则与冷知识",
    copy: "功能说明、道具百科以及一些本来没人会主动阅读，但出了问题大家都会回来找的东西。",
  },
  memberSearch: {
    name: "人肉搜索（文明版）",
    copy: "按姓名或学号找人。放心，只查课堂名单，不会顺着网线去翻对方十年前的空间动态。",
  },
  undo: {
    name: "时间倒流",
    copy: "撤销上一步。人类文明最伟大的发明之一，仅次于“保存”和“我刚才没看见”。",
  },
  godMode: {
    name: "上帝模式",
    copy: "解锁后可以修改那些正常比赛不该随便碰的东西。既然叫上帝模式，自然要先输入密码证明神迹合法。",
  },
  addGroup: {
    name: "扩编",
    copy: "再增加一个小组。班级规模不够大没关系，软件可以先替现实膨胀。",
  },
  zoomIn: {
    name: "看仔细点",
    copy: "放大界面。适合后排看不清，或者单纯想确认某组到底是不是只剩 1 分。",
  },
  zoomOut: {
    name: "看全一点",
    copy: "缩小界面。组太多的时候，人类终于承认屏幕面积是一种有限资源。",
  },
  zoomReset: {
    name: "当我没缩放过",
    copy: "恢复默认比例。把刚才所有放大缩小的艺术探索一键送回现实。",
  },
  quickPerson: {
    name: "精准撒币",
    copy: "按学号、姓名首字母或小组筛人，然后批量加分。撒分可以，至少至少这次账目清清楚楚。",
  },
};

let dockHumorTip = null;
let dockHumorShowTimer = null;
let dockHumorLastHideAt = 0;
let dockHumorVisible = false;
const DOCK_TIP_DELAY_MS = 200;
const DOCK_TIP_INSTANT_MS = 380;

function ensureDockHumorTip() {
  if (dockHumorTip) return dockHumorTip;
  const el = document.createElement("div");
  el.className = "dock-humor-tip";
  document.body.appendChild(el);
  dockHumorTip = el;
  return el;
}

function hideDockHumorTip(resetInstant = false) {
  if (dockHumorShowTimer !== null) {
    clearTimeout(dockHumorShowTimer);
    dockHumorShowTimer = null;
  }
  if (dockHumorVisible) {
    dockHumorLastHideAt = resetInstant ? 0 : Date.now();
    dockHumorVisible = false;
  } else if (resetInstant) {
    dockHumorLastHideAt = 0;
  }
  if (dockHumorTip) {
    dockHumorTip.classList.remove("show");
    delete dockHumorTip.dataset.instant;
  }
}

function showDockHumorTip(el, key, d, instant) {
  if (window.GodpowerTooltips?.isEnabled?.() === false) {
    hideDockHumorTip(true);
    return;
  }
  const r = el.getBoundingClientRect();
  const tip = ensureDockHumorTip();
  if (tip.dataset.humorKey !== key) {
    tip.dataset.humorKey = key;
    tip.innerHTML = `<b>${escapeHtml(d.name)}</b><span>${escapeHtml(d.copy)}</span>`;
  }
  if (instant) tip.dataset.instant = "true";
  else delete tip.dataset.instant;
  const tipWidth = tip.offsetWidth || tip.getBoundingClientRect().width;
  const tipHeight = tip.offsetHeight || tip.getBoundingClientRect().height;
  let left = r.left + r.width / 2 - tipWidth / 2;
  left = Math.max(8, Math.min(innerWidth - tipWidth - 8, left));
  let top = r.top - tipHeight - 9;
  const flipped = top < 8;
  if (flipped) top = r.bottom + 9;
  tip.dataset.placement = flipped ? "bottom" : "top";
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
  tip.classList.add("show");
  dockHumorVisible = true;
}

function bindDockHumor(el, key) {
  const d = DOCK_HUMOR_COPY[key];
  if (!el || !d || el.dataset.humorBound) return;
  el.dataset.humorBound = "1";
  el.removeAttribute("title");
  el.addEventListener("mouseenter", () => {
    if (dockHumorShowTimer !== null) {
      clearTimeout(dockHumorShowTimer);
      dockHumorShowTimer = null;
    }
    if (window.GodpowerTooltips?.isEnabled?.() === false) {
      hideDockHumorTip(true);
      return;
    }
    const isInstant =
      dockHumorVisible ||
      (dockHumorLastHideAt > 0 &&
        Date.now() - dockHumorLastHideAt < DOCK_TIP_INSTANT_MS);
    if (isInstant) {
      showDockHumorTip(el, key, d, true);
    } else {
      dockHumorShowTimer = setTimeout(() => {
        dockHumorShowTimer = null;
        showDockHumorTip(el, key, d, false);
      }, DOCK_TIP_DELAY_MS);
    }
  });
  el.addEventListener("mouseleave", () => hideDockHumorTip(false));
  el.addEventListener("click", () => hideDockHumorTip(true));
}

if (typeof window !== "undefined") {
  window.DockTooltip = Object.freeze({
    hide: () => hideDockHumorTip(true),
  });
  window.addEventListener("godpower:tooltips-changed", (event) => {
    if (event?.detail?.enabled === false) hideDockHumorTip(true);
  });
}

function applyDockHumor() {
  const dock = document.querySelector(".bottom-dock");
  if (!dock) return;

  bindDockHumor(
    document.getElementById("roundStatusBadge"),
    "roundStatusBadge",
  );

  const ansWrap = [...dock.querySelectorAll(".dock-left>div")].find((x) =>
    x.querySelector(".ans-btn"),
  );
  if (ansWrap) {
    bindDockHumor(ansWrap, "correctAnswer");
    const label =
      ansWrap.querySelector(".dock-answer-label") ||
      ansWrap.querySelector(":scope > span");
    if (label) label.textContent = "标准答案:";
    ansWrap
      .querySelectorAll(".ans-btn")
      .forEach((btn) => btn.removeAttribute("title"));
  }

  bindDockHumor(
    document.getElementById("btnTransportPlayStop"),
    "btnTransportPlayStop",
  );
  bindDockHumor(document.getElementById("btnMainAction"), "btnMainAction");
  bindDockHumor(document.getElementById("btnNextRound"), "btnNextRound");
  bindDockHumor(document.getElementById("btnForceEnd"), "btnForceEnd");
  bindDockHumor(document.getElementById("btnEndClass"), "btnEndClass");

  const finalBtn = document.getElementById("btnFinalSettlement");
  if (finalBtn) {
    if (!finalBtn.querySelector(".ui-icon")) {
      finalBtn.innerHTML =
        (typeof GodpowerTheme !== "undefined" &&
        typeof GodpowerTheme.icon === "function"
          ? GodpowerTheme.icon("trophy")
          : "") + "<span>封神榜</span>";
    }
    bindDockHumor(finalBtn, "btnFinalSettlement");
  }

  const byOnclick = (needle) =>
    [...dock.querySelectorAll("button")].find((b) =>
      (b.getAttribute("onclick") || "").includes(needle),
    );
  bindDockHumor(
    document.getElementById("btnDockItemDraw") ||
      byOnclick("ItemDrawMenu") ||
      byOnclick("globalItemDraw"),
    "dockItemDraw",
  );
  bindDockHumor(byOnclick("openHandRaise"), "handRaise");
  bindDockHumor(byOnclick("openPickerModal"), "picker");
  bindDockHumor(byOnclick("openAbout"), "about");
  bindDockHumor(byOnclick("openMemberSearchModal"), "memberSearch");
  bindDockHumor(document.getElementById("btnUndo"), "undo");
  bindDockHumor(document.getElementById("lockBtn"), "godMode");
  bindDockHumor(byOnclick("addGroup"), "addGroup");
  bindDockHumor(byOnclick("zoomIn"), "zoomIn");
  bindDockHumor(byOnclick("zoomOut"), "zoomOut");
  bindDockHumor(byOnclick("zoomReset"), "zoomReset");

  const qp = document.getElementById("quickPersonBtn");
  if (qp) bindDockHumor(qp, "quickPerson");
}

applyDockHumor();
setTimeout(applyDockHumor, 0);
setTimeout(applyDockHumor, 250);

/* ：移除会自触发的底栏 MutationObserver。
   底栏按钮本身是固定结构，初始化 + 延时补绑已经足够。 */
