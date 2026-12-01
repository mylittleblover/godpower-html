const quickPersonState = {
  selected: new Set(),
  bands: new Set(),
  groups: new Set(),
  letters: new Set(),
  cachedStudents: null,
  listBound: false,
};
function allQuickStudents() {
  if (quickPersonState.cachedStudents) return quickPersonState.cachedStudents;
  const out = [];
  state.groups.forEach((g) =>
    (g.members || []).forEach((member, index) => {
      const p = parseStudentEntry(member);
      out.push({
        key: `${g.id}__${index}__${member}`,
        group: g,
        member,
        p,
        initial: studentPinyinInitial(member),
      });
    }),
  );
  return out;
}
function studentNumberBand(n) {
  if (!Number.isFinite(n)) return null;
  if (n <= 9) return "1-9";
  const start = Math.floor(n / 10) * 10;
  return `${start}-${start + 9}`;
}
function openQuickPersonScore() {
  quickPersonState.selected.clear();
  quickPersonState.bands.clear();
  quickPersonState.groups.clear();
  quickPersonState.letters.clear();
  quickPersonState.cachedStudents = null;
  quickPersonState.cachedStudents = allQuickStudents();
  const q = document.getElementById("quickPersonSearch");
  if (q) q.value = "";
  renderQuickPersonFilters();
  renderQuickPersonList();
  showClassroomWindow(document.getElementById("quickPersonBackdrop"));
}
function closeQuickPersonScore() {
  quickPersonState.cachedStudents = null;
  hideClassroomWindow(document.getElementById("quickPersonBackdrop"));
}
function toggleQuickPersonFilter(type, val) {
  const set = quickPersonState[type];
  set.has(val) ? set.delete(val) : set.add(val);
  renderQuickPersonFilters();
  renderQuickPersonList();
}
function renderQuickPersonFilters() {
  const students = allQuickStudents();
  const bands = [
    ...new Set(students.map((s) => studentNumberBand(s.p.number)).filter(Boolean)),
  ].sort((a, b) => parseInt(a) - parseInt(b));
  const bandBox = document.getElementById("quickPersonNumberBands");
  if (bandBox)
    bandBox.innerHTML =
      bands
        .map(
          (x) =>
            `<button class="quick-person-chip ${quickPersonState.bands.has(x) ? "active" : ""}" onclick="toggleQuickPersonFilter('bands','${x}')">${x}</button>`,
        )
        .join(" ") ||
      '<span style="font-size:11px;color:var(--animal-text-color-muted-aa, #725d42)">名单未识别到学号</span>';

  const gb = document.getElementById("quickPersonGroupFilters");
  if (gb)
    gb.innerHTML = state.groups
      .map(
        (g) =>
          `<button class="quick-person-chip ${quickPersonState.groups.has(g.id) ? "active" : ""}" style="${quickPersonState.groups.has(g.id) ? `background:${g.color};border-color:${g.color}` : ""}" onclick="toggleQuickPersonFilter('groups',${g.id})">${escapeHtml(g.name)}</button>`,
      )
      .join(" ");

  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const lb = document.getElementById("quickPersonLetterFilters");
  if (lb)
    lb.innerHTML = letters
      .map(
        (x) =>
          `<button class="quick-person-chip quick-person-letter ${quickPersonState.letters.has(x) ? "active" : ""}" onclick="toggleQuickPersonFilter('letters','${x}')">${x}</button>`,
      )
      .join("");
}
function filteredQuickStudents() {
  const q = (document.getElementById("quickPersonSearch")?.value || "")
    .trim()
    .toLowerCase();
  return allQuickStudents().filter((s) => {
    if (q) {
      const qNum = q.replace(/\D/g, "");
      const hitName =
        s.p.name.toLowerCase().includes(q) ||
        String(s.member).toLowerCase().includes(q);
      const hitNum =
        qNum && s.p.number != null && String(s.p.number).includes(qNum);
      if (!hitName && !hitNum) return false;
    }
    if (
      quickPersonState.bands.size &&
      !quickPersonState.bands.has(studentNumberBand(s.p.number))
    )
      return false;
    if (quickPersonState.groups.size && !quickPersonState.groups.has(s.group.id))
      return false;
    if (quickPersonState.letters.size && !quickPersonState.letters.has(s.initial))
      return false;
    return true;
  });
}
function ensureQuickPersonListBinding(box) {
  if (!box || quickPersonState.listBound) return;
  quickPersonState.listBound = true;
  box.addEventListener("click", (event) => {
    const btn = event.target.closest?.(".quick-person-entry");
    if (!btn || !box.contains(btn)) return;
    const key = btn.dataset.qpKey;
    if (key != null) toggleQuickPerson(key, btn);
  });
}
function renderQuickPersonList() {
  const box = document.getElementById("quickPersonList");
  if (!box) return;
  ensureQuickPersonListBinding(box);
  const list = filteredQuickStudents();
  box.innerHTML = list.length
    ? list
        .map(
          (s) => `
    <button type="button" class="quick-person-entry ${quickPersonState.selected.has(s.key) ? "selected" : ""}" data-qp-key="${escapeHtml(s.key)}">
      ${s.p.number != null ? `<span class="student-no" style="background:${s.group.color}">${escapeHtml(s.p.numberText)}</span>` : '<span class="student-no" style="background:var(--animal-text-color-muted-aa, #725d42)">—</span>'}
      <span class="student-name">${escapeHtml(s.p.name)}</span>
      <span class="quick-person-group" title="${escapeHtml(s.group.name)}">${escapeHtml(s.group.name)}</span>
    </button>`,
        )
        .join("")
    : '<div class="member-search-empty">当前筛选条件下没有学生</div>';
  const c = document.getElementById("quickPersonSelectedCount");
  if (c) c.textContent = `已选择 ${quickPersonState.selected.size} 人`;
}
function toggleQuickPerson(key, btnEl = null) {
  let isSelected;
  if (quickPersonState.selected.has(key)) {
    quickPersonState.selected.delete(key);
    isSelected = false;
  } else {
    quickPersonState.selected.add(key);
    isSelected = true;
  }
  let targetBtn = btnEl;
  if (!targetBtn) {
    const box = document.getElementById("quickPersonList");
    if (box) {
      const buttons = box.querySelectorAll(".quick-person-entry");
      for (let i = 0; i < buttons.length; i++) {
        if (buttons[i].dataset.qpKey === key) {
          targetBtn = buttons[i];
          break;
        }
      }
    }
  }
  if (targetBtn) targetBtn.classList.toggle("selected", isSelected);
  const c = document.getElementById("quickPersonSelectedCount");
  if (c) c.textContent = `已选择 ${quickPersonState.selected.size} 人`;
}
function applyQuickPersonScore(points) {
  if (state.isLocked) {
    openPwdModal();
    return false;
  }
  points = Number(points);
  if (!Number.isSafeInteger(points) || points === 0) {
    showToast("请输入非零整数分值");
    return false;
  }
  const selected = allQuickStudents().filter((s) =>
    quickPersonState.selected.has(s.key),
  );
  if (!selected.length) {
    showToast("请先选择学生");
    return false;
  }
  const counts = new Map();
  selected.forEach((s) =>
    counts.set(s.group.id, (counts.get(s.group.id) || 0) + 1),
  );
  let updates;
  try {
    updates = Reliability.planBatchScoreChanges(
      state.groups,
      [...counts],
      points,
    );
  } catch (error) {
    showToast(error.message);
    return false;
  }
  const description =
    "快速按人加分：" +
    selected.length +
    " 人 · " +
    updates
      .map((u) => {
        const name = state.groups.find((g) => g.id === u.id)?.name || "小组";
        return name + " " + (u.delta >= 0 ? "+" : "") + u.delta;
      })
      .join("，");
  cancelScoreAnimationAndSync();
  const ok = runClassroomCommand(description, () => {
    for (const u of updates)
      state.groups.find((g) => g.id === u.id).score = u.score;
    return true;
  });
  if (!ok) return false;
  animateScores(
    updates.map((u) => ({ groupId: u.id, start: u.old, target: u.score })),
  );
  playSound(points > 0 ? "score_add" : "score_sub");
  ClassroomFeedback.score(
    selected.length + " 名学生",
    updates.reduce((sum, u) => sum + u.delta, 0),
  );
  showToast("已为 " + selected.length + " 名学生完成加分");
  return true;
}
function applyQuickPersonCustom() {
  const v = Number(document.getElementById("quickPersonCustomScore")?.value);
  if (!Number.isFinite(v) || v === 0) {
    showToast("请输入有效的自定义分值");
    return;
  }
  applyQuickPersonScore(v);
}
/* 插入底栏按钮 */
(function () {
  const right = document.querySelector(".bottom-dock .dock-right");
  if (right && !document.getElementById("quickPersonBtn")) {
    const b = document.createElement("button");
    b.id = "quickPersonBtn";
    b.className = "icon-btn";
    b.title = "快速按人加分";
    b.innerHTML =
      window.GodpowerTheme?.icon ? window.GodpowerTheme.icon("bolt") : "";
    b.onclick = openQuickPersonScore;
    const hand = [...right.querySelectorAll("button")].find((x) =>
      x.getAttribute("onclick")?.includes("openHandRaise"),
    );
    right.insertBefore(b, hand || right.firstChild);
  }
})();
