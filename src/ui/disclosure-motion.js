/* Interruptible compositor-only disclosure motion (zero per-frame height reflow). */
const GodPowerDisclosureMotion = Object.freeze({
  create({ animate, canAnimate, getPreferences }) {
    let installed = false;
    let scope = null;
    const disclosureMotions = new Map();
    function collectContent(details) {
      if (!details?.children || typeof details.children[Symbol.iterator] !== "function") {
        return [details];
      }
      const nodes = [];
      for (const child of details.children) {
        if (child.tagName !== "SUMMARY") nodes.push(child);
      }
      return nodes.length ? nodes : [details];
    }
    function settleDisclosure(details) {
      const entry = disclosureMotions.get(details);
      if (!entry) return;
      disclosureMotions.delete(details);
      for (const anim of entry.animations) anim?.cancel?.();
      details.open = entry.open;
    }
    function settleDisclosures() {
      for (const details of disclosureMotions.keys()) settleDisclosure(details);
    }
    function setupDisclosures() {
      if (installed) return;
      installed = true;
      scope = GodPowerDisposableScope.createDisposableScope("disclosures");
      scope.listen(document, "click", (event) => {
        const summary = event.target.closest("summary");
        const details = summary?.parentElement;
        if (
          !details ||
          details.tagName !== "DETAILS" ||
          details.classList.contains("ui-dock-menu")
        )
          return;
        if (event.target.closest("a,button,input,select,textarea")) return;
        if (!canAnimate()) return;
        event.preventDefault();
        const preferences = getPreferences();
        const existing = disclosureMotions.get(details);
        const nextOpen = !(existing ? existing.open : details.open);
        if (existing) settleDisclosure(details);
        const duration =
          (preferences.motion === "simple" ? 130 : 210) /
          Math.max(0.25, preferences.speed || 1);
        const easing = "cubic-bezier(0.23, 1, 0.32, 1)";
        details.open = true;
        const targets = collectContent(details);
        if (!targets.length) {
          details.open = nextOpen;
          return;
        }
        const frames = nextOpen
          ? [
              { opacity: 0, transform: "translateY(-6px)" },
              { opacity: 1, transform: "translateY(0)" },
            ]
          : [
              { opacity: 1, transform: "translateY(0)" },
              { opacity: 0, transform: "translateY(-4px)" },
            ];
        const animations = targets
          .map((node) => animate(node, frames, { duration, easing }))
          .filter(Boolean);
        const entry = { open: nextOpen, animations };
        disclosureMotions.set(details, entry);
        const finish = () => {
          if (disclosureMotions.get(details) === entry)
            settleDisclosure(details);
        };
        if (animations.length) {
          Promise.all(animations.map((a) => a.finished)).then(finish, finish);
        } else {
          finish();
        }
      });
    }
    return Object.freeze({
      settleDisclosures,
      setupDisclosures,
      dispose() {
        scope?.dispose();
        scope = null;
        installed = false;
        settleDisclosures();
      },
      count: () => disclosureMotions.size,
    });
  },
});
