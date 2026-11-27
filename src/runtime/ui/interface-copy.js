/* 弹窗可见文案同步：保留模板内的 SVG 图标节点，不注入 emoji，不叠加函数包装器。 */
function polishVisibleCopyV2187() {
  const qp = document.querySelector(
    "#quickPersonBackdropV218 .quick-person-head b",
  );
  if (!qp) return;
  const label = qp.querySelector(":scope > span:not([data-md3-icon])");
  if (label) {
    if (label.textContent !== "精准撒币") label.textContent = "精准撒币";
  } else if (!qp.querySelector("svg, [data-md3-icon]")) {
    if (qp.textContent !== "精准撒币") qp.textContent = "精准撒币";
  }
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", polishVisibleCopyV2187, {
    once: true,
  });
} else {
  polishVisibleCopyV2187();
}
