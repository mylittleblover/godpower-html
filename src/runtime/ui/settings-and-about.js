/* About */
function openAbout() {
  switchView("settings");
  DesktopUI.selectSettings("about");
  renderAbout("info");
}
function closeAbout() {
  switchView("battle");
}
function renderAbout(tab) {
  const result =
    tab === "items" ? renderAboutItems(tab) : renderAboutInformation(tab);
  cleanAboutVisibleCopy();
  return result;
}

/* 答题轮次统计 */

/* 设置/关于关闭与初始化 */
document.getElementById("handRaiseBackdrop")?.addEventListener("click", (e) => {
  if (e.target.id === "handRaiseBackdrop") closeHandRaise();
});
window.addEventListener("DOMContentLoaded", () => {
  ensureClassroomExtendedState();
  installSettingsTabs();
  renderPickerInfo();
});

/* ===== ：举手奖励的道具抽取在举手窗口内完成 ===== */
