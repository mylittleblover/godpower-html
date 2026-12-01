function applySettingsBatchMembers() {
  if (!ClassroomWriteBarrier.allow()) return false;
  if (state.isLocked) {
    openPwdModal();
    return;
  }
  const text = document.getElementById("settingsBatchMemberText").value.trim();
  if (!text) {
    themeAlert("请输入要导入的成员文本");
    return;
  }
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  let newGroups = [];
  lines.forEach((line, index) => {
    if (line.includes(":") || line.includes("：")) {
      const delimiter = line.includes(":") ? ":" : "：";
      const parts = line.split(delimiter);
      const grpName = parts[0].trim();
      const membersStr = parts.slice(1).join(delimiter).trim();
      const members = membersStr
        .split(/[,，、\s]+/)
        .map((m) => m.trim())
        .filter(Boolean);

      const existing = state.groups.find((g) => g.name.trim() === grpName);
      newGroups.push({
        // Keep the stable group identity; a renamed group is still the same group.
        id: existing ? existing.id : Date.now() + index,
        groupUid: existing ? existing.groupUid : undefined,
        name: grpName || `第 ${index + 1} 组`,
        color: existing
          ? existing.color
          : DEFAULT_COLORS[index % DEFAULT_COLORS.length],
        score: existing ? existing.score : 0,
        displayScore: existing ? existing.score : 0,
        selectedOpt: existing ? existing.selectedOpt : "",
        allIn: existing ? existing.allIn : false,
        resultText: existing ? existing.resultText : "",
        animState: "",
        members: Array.from(new Set(members)),
      });
    }
  });

  if (newGroups.length > 0) {
    const oldNums = new Map(state.groups.map((g) => [g.id, g.groupNo]));
    // Import is a roster change, not a raw state assignment: normalizing here
    // grants every new group its required groupUid and keeps persisted fields.
    state.groups = normalizeAllGroups(newGroups);
    state.groups.forEach((g) => {
      if (oldNums.has(g.id)) g.groupNo = oldNums.get(g.id);
    });
    if (typeof ensureGroupNumbers === "function") {
      ensureGroupNumbers(false);
    }
    saveState();
    renderAll();
    updatePickerPoolUI();
    showToast(`成功导入 ${newGroups.length} 个小组`);
    closeSoundModal();
  } else {
    themeAlert("解析失败，请检查格式是否正确");
  }
}

function batchSelectOption(opt) {
  return AnswerCommands.batchSelect(opt);
}
function batchToggleAllIn() {
  if (
    typeof AnswerCommands !== "undefined" &&
    AnswerCommands.batchToggleAllIn
  ) {
    return AnswerCommands.batchToggleAllIn();
  }
  return false;
}
