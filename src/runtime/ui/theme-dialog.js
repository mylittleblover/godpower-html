/* ===== ：统一主题弹窗 API ===== */
let themeDialogResolve = null;

function closeThemeDialog(result = false) {
  const root = document.getElementById("themeDialog");
  if (!root) return;
  hideClassroomWindow(root);
  root.setAttribute("aria-hidden", "true");
  const resolve = themeDialogResolve;
  themeDialogResolve = null;
  if (resolve) resolve(result);
}

function openThemeDialog(message, opts = {}) {
  const root = document.getElementById("themeDialog");
  const title = document.getElementById("themeDialogTitle");
  const body = document.getElementById("themeDialogBody");
  const icon = document.getElementById("themeDialogIcon");
  const actions = document.getElementById("themeDialogActions");
  if (!root || !title || !body || !actions) {
    return Promise.resolve(false);
  }

  /* 如果极少数情况下两个弹窗同时触发，先结束前一个，避免 Promise 悬空。 */
  if (themeDialogResolve) {
    const prev = themeDialogResolve;
    themeDialogResolve = null;
    prev(false);
  }

  root.dataset.uiNotice = opts.danger
    ? "danger"
    : opts.confirm
      ? "confirm"
      : "info";
  const uiIcon = (name) =>
    window.GodpowerTheme?.icon ? window.GodpowerTheme.icon(name) : "";
  title.textContent = opts.title || "提示";
  body.textContent = String(message ?? "");
  if (icon) {
    const iconName = opts.danger
      ? "warning"
      : typeof opts.icon === "string" && /^[a-z0-9_-]+$/i.test(opts.icon)
        ? opts.icon
        : "info";
    icon.innerHTML = uiIcon(iconName);
    icon.setAttribute("aria-hidden", "true");
  }
  actions.innerHTML = "";

  return new Promise((resolve) => {
    themeDialogResolve = resolve;

    if (opts.confirm) {
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "theme-dialog-btn secondary";
      cancel.textContent = opts.cancelText || "取消";
      cancel.onclick = () => closeThemeDialog(false);
      actions.appendChild(cancel);

      const ok = document.createElement("button");
      ok.type = "button";
      ok.className = `theme-dialog-btn ${opts.danger ? "danger" : "primary"}`;
      ok.textContent = opts.confirmText || "确认";
      ok.onclick = () => closeThemeDialog(true);
      actions.appendChild(ok);
      setTimeout(() => ok.focus(), 30);
    } else {
      const ok = document.createElement("button");
      ok.type = "button";
      ok.className = "theme-dialog-btn primary";
      ok.textContent = opts.confirmText || "知道了";
      ok.onclick = () => closeThemeDialog(true);
      actions.appendChild(ok);
      setTimeout(() => ok.focus(), 30);
    }

    showClassroomWindow(root);
    root.setAttribute("aria-hidden", "false");
  });
}

function themeAlert(message, opts = {}) {
  return openThemeDialog(message, { ...opts, confirm: false });
}

function themeConfirm(message, opts = {}) {
  return openThemeDialog(message, { ...opts, confirm: true });
}

document.addEventListener("keydown", (e) => {
  const root = document.getElementById("themeDialog");
  if (!root?.classList.contains("active")) return;
  if (e.key === "Escape") {
    e.preventDefault();
    closeThemeDialog(false);
  }
});
