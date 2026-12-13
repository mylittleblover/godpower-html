/* Lightweight Animal Island global Canvas FX layer.
   Zero DOM per particle, auto-sleeps with 0% CPU when idle, respects motion preferences. */
(function installIslandFxCanvas(root) {
  "use strict";

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTs = 0;

  const projectiles = [];
  const particles = [];
  const popups = [];
  const crowns = [];
  let aimLine = null;

  function motionMode() {
    const p =
      typeof DesktopUI !== "undefined" && DesktopUI.getPreferences
        ? DesktopUI.getPreferences()
        : { motion: "full", itemFx: true, systemMotion: true };
    if (p.motion === "off") return "off";
    if (
      p.systemMotion &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return "off";
    }
    return p.motion === "simple" ? "simple" : "full";
  }

  function ensureCanvas() {
    if (typeof document === "undefined") return null;
    if (canvas && canvas.isConnected) return canvas;
    canvas = document.getElementById("islandFxCanvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "islandFxCanvas";
      canvas.setAttribute("aria-hidden", "true");
      canvas.style.cssText =
        "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9400;";
      document.body.appendChild(canvas);
    }
    ctx = canvas.getContext("2d");
    resize();
    return canvas;
  }

  function resize() {
    if (!canvas || !ctx || typeof window === "undefined") return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function cardCenter(groupId) {
    if (typeof document === "undefined") return null;
    const card = document.querySelector(
      `.group-row-card[data-group-id="${groupId}"]`,
    );
    if (!card) return null;
    const r = card.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return {
      x: r.left + r.width * 0.5,
      y: r.top + r.height * 0.5,
      top: r.top,
      rect: r,
      card,
    };
  }

  function isMarx() {
    return (
      typeof document !== "undefined" &&
      document.documentElement?.dataset?.theme === "marx"
    );
  }

  function paletteFor(primary) {
    if (isMarx()) {
      return [primary || "#d6ad58", "#c93b42", "#f5c31c", "#fff4d6"];
    }
    return [primary || "#19c8b9", "#f5c31c", "#6fba2c", "#f8a6b2", "#fffdf7"];
  }

  function hasWork() {
    return (
      projectiles.length > 0 ||
      particles.length > 0 ||
      popups.length > 0 ||
      crowns.length > 0 ||
      aimLine !== null
    );
  }

  function startLoop() {
    if (rafId != null || typeof requestAnimationFrame !== "function") return;
    if (!ensureCanvas()) return;
    lastTs = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function sparkBurst(x, y, { color = "#f5c31c", count = 18 } = {}) {
    const mode = motionMode();
    if (mode === "off") return;
    const n = mode === "simple" ? Math.min(8, count) : count;
    const colors = paletteFor(color);
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.35;
      const speed = 110 + Math.random() * 190;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 4 + Math.random() * 4.5,
        color: colors[i % colors.length],
        age: 0,
        ttl: 0.48 + Math.random() * 0.28,
        shape: i % 3 === 0 ? "star" : "pill",
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 8,
      });
    }
    startLoop();
  }

  function nudgeCard(card, dx, dy) {
    if (!card || typeof card.animate !== "function") return;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (dx / len) * 6;
    const ny = (dy / len) * 4;
    try {
      card.animate(
        [
          { transform: "translate3d(0,0,0) scale(1)" },
          {
            transform: `translate3d(${nx.toFixed(1)}px,${ny.toFixed(1)}px,0) scale(0.985)`,
            offset: 0.28,
          },
          { transform: "translate3d(0,0,0) scale(1.012)", offset: 0.65 },
          { transform: "translate3d(0,0,0) scale(1)" },
        ],
        { duration: 280, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    } catch (_) {}
  }

  function projectile(fromGroupId, toGroupId, { color = "#e05a5a", kind = "hit" } = {}) {
    const mode = motionMode();
    if (mode === "off") return;
    if (typeof currentView === "string" && currentView !== "battle") return;
    const from = cardCenter(fromGroupId);
    const to = cardCenter(toGroupId);
    if (!from || !to || String(fromGroupId) === String(toGroupId)) return;
    const midX = (from.x + to.x) * 0.5;
    const lift = Math.min(130, 48 + Math.hypot(to.x - from.x, to.y - from.y) * 0.16);
    const midY = Math.min(from.y, to.y) - lift;
    projectiles.push({
      sx: from.x,
      sy: from.y,
      cx: midX,
      cy: midY,
      ex: to.x,
      ey: to.y,
      color: kind === "defend" ? "#19c8b9" : color,
      age: 0,
      ttl: mode === "simple" ? 0.28 : 0.42,
      targetCard: to.card,
      trail: [],
    });
    startLoop();
  }

  function scorePopup(groupId, delta, { color = null } = {}) {
    const mode = motionMode();
    if (mode === "off" || !delta) return;
    if (typeof currentView === "string" && currentView !== "battle") return;
    const center = cardCenter(groupId);
    if (!center) return;
    const positive = delta > 0;
    const fill = color || (positive ? "#6fba2c" : "#e05a5a");
    popups.push({
      x: center.x + (Math.random() - 0.5) * 24,
      y: center.top + 12,
      text: `${positive ? "+" : ""}${delta} 分`,
      fill,
      age: 0,
      ttl: mode === "simple" ? 0.65 : 0.95,
    });
    if (positive && Math.abs(delta) >= 3) {
      sparkBurst(center.x, center.top + 18, { color: "#f5c31c", count: 12 });
    }
    startLoop();
  }

  function crownTransfer(fromGroupId, toGroupId) {
    const mode = motionMode();
    if (mode === "off") return;
    if (typeof currentView === "string" && currentView !== "battle") return;
    const from = cardCenter(fromGroupId);
    const to = cardCenter(toGroupId);
    if (!from || !to || String(fromGroupId) === String(toGroupId)) return;
    crowns.push({
      sx: from.x,
      sy: from.top + 10,
      cx: (from.x + to.x) * 0.5,
      cy: Math.min(from.top, to.top) - 90,
      ex: to.x,
      ey: to.top + 10,
      age: 0,
      ttl: mode === "simple" ? 0.42 : 0.68,
    });
    startLoop();
  }

  function setAimLine(fromX, fromY, toX, toY, color = "#19c8b9") {
    aimLine = { fromX, fromY, toX, toY, color };
    startLoop();
  }

  function clearAimLine() {
    aimLine = null;
  }

  function drawStar(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const outer = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      const inner = outer + Math.PI / 5;
      if (i === 0) c.moveTo(x + Math.cos(outer) * r, y + Math.sin(outer) * r);
      else c.lineTo(x + Math.cos(outer) * r, y + Math.sin(outer) * r);
      c.lineTo(x + Math.cos(inner) * r * 0.45, y + Math.sin(inner) * r * 0.45);
    }
    c.closePath();
    c.fill();
  }

  function drawCrown(c, x, y, scale) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.fillStyle = "#f5c31c";
    c.strokeStyle = "#8c5c06";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-14, 8);
    c.lineTo(-12, -8);
    c.lineTo(-5, -1);
    c.lineTo(0, -12);
    c.lineTo(5, -1);
    c.lineTo(12, -8);
    c.lineTo(14, 8);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  function quadAt(sx, sy, cx, cy, ex, ey, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * sx + 2 * inv * t * cx + t * t * ex,
      y: inv * inv * sy + 2 * inv * t * cy + t * t * ey,
    };
  }

  function tick(ts) {
    rafId = null;
    if (!ctx || !canvas) return;
    if (typeof document !== "undefined" && document.hidden) {
      projectiles.length = 0;
      particles.length = 0;
      popups.length = 0;
      crowns.length = 0;
      aimLine = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
    lastTs = ts;
    resize();
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // 1. Drag-to-cast aiming dashed arc
    if (aimLine) {
      const { fromX, fromY, toX, toY, color } = aimLine;
      const midX = (fromX + toX) * 0.5;
      const midY = Math.min(fromY, toY) - 64;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([9, 7]);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.quadraticCurveTo(midX, midY, toX, toY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(toX, toY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.age += dt;
      const t = Math.min(1, p.age / p.ttl);
      const ease = 1 - Math.pow(1 - t, 2.2);
      const pos = quadAt(p.sx, p.sy, p.cx, p.cy, p.ex, p.ey, ease);
      p.trail.push(pos);
      if (p.trail.length > 9) p.trail.shift();

      for (let k = 0; k < p.trail.length; k++) {
        const pt = p.trail[k];
        const ratio = (k + 1) / p.trail.length;
        ctx.save();
        ctx.globalAlpha = ratio * 0.65;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 + ratio * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = "#fffdf7";
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (t >= 1) {
        sparkBurst(p.ex, p.ey, { color: p.color, count: 16 });
        nudgeCard(p.targetCard, p.ex - p.sx, p.ey - p.sy);
        projectiles.splice(i, 1);
      }
    }

    // 3. Crown transfer
    for (let i = crowns.length - 1; i >= 0; i--) {
      const c = crowns[i];
      c.age += dt;
      const t = Math.min(1, c.age / c.ttl);
      const ease = 1 - Math.pow(1 - t, 3);
      const pos = quadAt(c.sx, c.sy, c.cx, c.cy, c.ex, c.ey, ease);
      const scale = 0.85 + Math.sin(t * Math.PI) * 0.45;
      drawCrown(ctx, pos.x, pos.y, scale);
      if (t >= 1) {
        sparkBurst(c.ex, c.ey, { color: "#f5c31c", count: 16 });
        crowns.splice(i, 1);
      }
    }

    // 4. Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.age += dt;
      if (pt.age >= pt.ttl) {
        particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 380 * dt;
      pt.vx *= 0.96;
      pt.angle += pt.spin * dt;
      const alpha = Math.max(0, 1 - pt.age / pt.ttl);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;
      if (pt.shape === "star") {
        drawStar(ctx, 0, 0, pt.size);
      } else {
        ctx.fillRect(-pt.size * 0.7, -pt.size * 0.4, pt.size * 1.4, pt.size * 0.8);
      }
      ctx.restore();
    }

    // 5. Floating score popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.age += dt;
      if (pop.age >= pop.ttl) {
        popups.splice(i, 1);
        continue;
      }
      const t = pop.age / pop.ttl;
      const rise = (1 - Math.pow(1 - t, 2.5)) * 44;
      const alpha = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
      const scale = t < 0.18 ? 0.78 + (t / 0.18) * 0.28 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pop.x, pop.y - rise);
      ctx.scale(scale, scale);
      ctx.font = '900 15px "Nunito", "Noto Sans SC", sans-serif';
      const w = ctx.measureText(pop.text).width + 22;
      const h = 28;
      ctx.fillStyle = pop.fill;
      ctx.strokeStyle = "#fffdf7";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fffdf7";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pop.text, 0, 1);
      ctx.restore();
    }

    if (hasWork()) {
      rafId = requestAnimationFrame(tick);
    }
  }

  root.IslandFx = Object.freeze({
    projectile,
    scorePopup,
    crownTransfer,
    sparkBurst,
    setAimLine,
    clearAimLine,
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
