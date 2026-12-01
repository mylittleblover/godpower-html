function openMemberSearchModal() {
  const backdrop = document.getElementById("memberSearchBackdrop");
  const input = document.getElementById("memberSearchInput");
  if (!backdrop || !input) return;
  backdrop.classList.add("active");
  input.value = "";
  document.getElementById("memberSearchResults").innerHTML =
    '<div class="member-search-empty">输点姓名或学号吧，读心术模块还没获批。</div>';
  setTimeout(() => input.focus(), 50);
}

function closeMemberSearchModal() {
  const backdrop = document.getElementById("memberSearchBackdrop");
  if (backdrop) hideClassroomWindow(backdrop);
}

function handleMemberSearchKey(event) {
  if (event.key === "Enter") {
    event.preventDefault();
    searchMemberGroups();
  } else if (event.key === "Escape") {
    event.preventDefault();
    closeMemberSearchModal();
  }
}

function searchMemberGroups() {
  const input = document.getElementById("memberSearchInput");
  const results = document.getElementById("memberSearchResults");
  if (!input || !results) return;
  const q = input.value.trim().toLowerCase();
  if (!q) {
    results.innerHTML =
      '<div class="member-search-empty">请输入姓名或学号开始查询</div>';
    return;
  }

  const matches = [];
  state.groups.forEach((g) =>
    (g.members || []).forEach((member) => {
      const p =
        typeof parseStudentEntry === "function"
          ? parseStudentEntry(member)
          : {
              number: null,
              name: String(member ?? "").trim(),
              raw: String(member ?? "").trim(),
            };
      const numberHit =
        p.number != null && String(p.number).includes(q.replace(/\D/g, ""));
      const nameHit =
        p.name.toLowerCase().includes(q) ||
        String(member).toLowerCase().includes(q);
      if (nameHit || (/\d/.test(q) && numberHit))
        matches.push({ member, p, group: g });
    }),
  );

  if (!matches.length) {
    results.innerHTML = `<div class="member-search-empty">没有找到“${escapeHtml(input.value.trim())}”</div>`;
    return;
  }
  results.innerHTML = matches
    .map(
      ({ member, p, group: g }) => `
    <div class="member-search-result">
      <div class="member-search-result-name">${typeof studentLabelHTML === "function" ? studentLabelHTML(member, g) : escapeHtml(p.name)}</div>
      <div class="member-search-result-group" style="color:${g.color}">${escapeHtml(g.name)}</div>
    </div>`,
    )
    .join("");
}
