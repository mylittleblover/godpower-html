function selectGroupPresetColor(id, color) {
  if (state.isLocked) {
    openPwdModal();
    return;
  }
  if (!/^#[0-9a-f]{6}$/i.test(color)) return;
  updateGroupColor(id, color);
  activeItemGroupId = id;
  activeItemTab = "detail";
  renderItemWindow();
}
function previewGroupDetailColor(value) {
  previewItemDetailColor(value);
  const hex = document.getElementById("groupDetailColorHex");
  if (hex) hex.textContent = String(value || "").toUpperCase();
}
