/* ===== V2.17.25：答题状态切换专用 0.75s FLIP =====
   解决普通 renderGrid 包装层在 state.evaluated / roundActive 改变后的第一次刷新
   抢先重建 DOM，导致“排名 <-> 编号”的切换动画消失。 */

function captureCardRectsV21725() {
  const map = new Map();
  document
    .querySelectorAll("#groupList .group-row-card[data-group-id]")
    .forEach((card) => {
      const r = card.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) {
        map.set(String(card.dataset.groupId), r);
      }
    });
  return map;
}

let roundStateFlipBusyV21726 = false;
let roundStateFlipTimerV21726 = null;

function animateCardsFromSnapshotV21725(oldRects) {
  if (!(oldRects instanceof Map) || oldRects.size === 0) return;

  const grid = document.getElementById("groupList");
  const cards = grid
    ? grid.querySelectorAll(".group-row-card[data-group-id]")
    : document.querySelectorAll("#groupList .group-row-card[data-group-id]");

  // Pure READ pass: measure all card positions before mutating styles.
  const deltas = [];
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const old = oldRects.get(String(card.dataset.groupId));
    if (!old) continue;
    const now = card.getBoundingClientRect();
    const dx = old.left - now.left;
    const dy = old.top - now.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    deltas.push({ card, dx, dy });
  }

  if (!deltas.length) return;

  // Pure WRITE pass: apply initial transforms together.
  const moved = new Array(deltas.length);
  for (let i = 0; i < deltas.length; i++) {
    const { card, dx, dy } = deltas[i];
    card.style.setProperty("transition", "none", "important");
    card.style.transform = `translate(${dx}px,${dy}px)`;
    moved[i] = card;
  }

  roundStateFlipBusyV21726 = true;
  if (roundStateFlipTimerV21726) clearTimeout(roundStateFlipTimerV21726);

  void (grid || moved[0]).offsetWidth;

  requestAnimationFrame(() => {
    for (let i = 0; i < moved.length; i++) {
      const card = moved[i];
      card.style.setProperty(
        "transition",
        `transform 750ms cubic-bezier(.2,.8,.2,1),box-shadow .3s ease,border-color .35s ease`,
        "important",
      );
      card.style.transform = "translate(0px,0px)";
    }

    roundStateFlipTimerV21726 = setTimeout(() => {
      for (let i = 0; i < moved.length; i++) {
        const card = moved[i];
        card.style.setProperty("transition", "none", "important");
        card.style.removeProperty("transform");
      }
      void (grid || moved[0]).offsetWidth;
      requestAnimationFrame(() => {
        for (let i = 0; i < moved.length; i++) {
          moved[i].style.removeProperty("transition");
        }
      });
      roundStateFlipBusyV21726 = false;
      roundStateFlipTimerV21726 = null;
    }, 790);
  });
}
