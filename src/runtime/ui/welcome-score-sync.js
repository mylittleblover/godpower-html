/* ===== ：欢迎页统计与稳定道具演出 ===== */
function renderWelcomeAll() {
  try {
    renderWelcomePage();
  } catch (e) {}
  try {
    renderChart();
  } catch (e) {}
  try {
    renderDashboard();
  } catch (e) {}
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    () => setTimeout(renderWelcomeAll, 120),
    { once: true },
  );
} else {
  setTimeout(renderWelcomeAll, 120);
}
