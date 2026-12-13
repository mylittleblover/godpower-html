/* Battle quick efficiency interactions:
   1. Hover micro +1 / -1 score nudges via canonical ManualScoreCommands.
   2. Drag-to-cast aiming arc from a group's main item slot to a target card.
   3. Safe keyboard shortcuts (Ctrl+Z undo with feedback) on the battle view. */
(function installBattleQuickFlow(root) {
  "use strict";

  let dragState = null;
  let installed = false;

  function quickScore(groupId, delta) {
    if (typeof state === "undefined" || state.isLocked) {
      if (typeof openPwdModal === "function") openPwdModal();
      return;
    }
    const step = Number(delta);
    if (!Number.isSafeInteger(step) || step === 0) return;
    if (typeof playSound === "function") {
      void playSound(step > 0 ? "ui_button_positive" : "ui_button_negative");
    }
    if (typeof ManualScoreCommands !== "undefined" && ManualScoreCommands.adjust) {
      const ok = ManualScoreCommands.adjust(groupId, step);
      if (ok && typeof IslandFx !== "undefined") {
        IslandFx.scorePopup(groupId, step);
      }
    }
  }

  function clearDropHighlight() {
    document
      .querySelectorAll(".group-row-card.is-cast-drop-target")
      .forEach((el) => el.classList.remove("is-cast-drop-target"));
  }

  function onPointerDown(event) {
    if (event.button !== 0) return;
    if (typeof currentView === "string" && currentView !== "battle") return;
    if (typeof state !== "undefined" && state.isLocked) return;
    const slot = event.target?.closest?.(".queue-main-slot:not(.empty)");
    if (!slot) return;
    const card = slot.closest(".group-row-card[data-group-id]");
    if (!card) return;
    const groupId = Number(card.dataset.groupId);
    const group = (state?.groups || []).find((g) => g.id === groupId);
    if (!group?.inventory?.[0]) return;
    const rect = slot.getBoundingClientRect();
    dragState = {
      groupId,
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left + rect.width / 2,
      originY: rect.top + rect.height / 2,
      color: group.color || "#19c8b9",
      active: false,
      targetGroupId: null,
    };
  }

  function onPointerMove(event) {
    if (!dragState) return;
    const dist = Math.hypot(
      event.clientX - dragState.startX,
      event.clientY - dragState.startY,
    );
    if (!dragState.active && dist < 14) return;
    dragState.active = true;
    const el = document.elementFromPoint(event.clientX, event.clientY);
    const targetCard = el?.closest?.(".group-row-card[data-group-id]");
    const targetId = targetCard ? Number(targetCard.dataset.groupId) : null;
    clearDropHighlight();
    if (targetCard && targetId !== dragState.groupId) {
      targetCard.classList.add("is-cast-drop-target");
      dragState.targetGroupId = targetId;
    } else {
      dragState.targetGroupId = null;
    }
    if (typeof IslandFx !== "undefined") {
      IslandFx.setAimLine(
        dragState.originX,
        dragState.originY,
        event.clientX,
        event.clientY,
        dragState.color,
      );
    }
  }

  function onPointerUp(event) {
    if (!dragState) return;
    const current = dragState;
    dragState = null;
    clearDropHighlight();
    if (typeof IslandFx !== "undefined") IslandFx.clearAimLine();
    if (!current.active) return;
    event.preventDefault();
    event.stopPropagation();
    if (current.targetGroupId != null && typeof IslandFx !== "undefined") {
      IslandFx.projectile(current.groupId, current.targetGroupId, {
        color: current.color,
      });
    }
    if (typeof useItem === "function") {
      useItem(current.groupId, 0);
    }
  }

  function onKeyDown(event) {
    if (typeof currentView === "string" && currentView !== "battle") return;
    const tag = event.target?.tagName;
    if (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      event.target?.isContentEditable
    )
      return;
    const anyModal = document.querySelector(
      ".modal-overlay.active, .grand-modal-overlay.active, dialog[open]",
    );
    if (anyModal) return;

    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "z") {
      if (typeof undoLast === "function" && !state?.isLocked) {
        event.preventDefault();
        undoLast();
      }
    }
  }

  function install() {
    if (installed || typeof document === "undefined") return;
    installed = true;
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", () => {
      dragState = null;
      clearDropHighlight();
      if (typeof IslandFx !== "undefined") IslandFx.clearAimLine();
    });
    document.addEventListener("keydown", onKeyDown);
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", install, { once: true });
    } else {
      install();
    }
  }

  root.BattleQuickFlow = Object.freeze({
    quickScore,
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
