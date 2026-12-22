// Truchet tile field: seeding, per-tile state, and the drawing primitives. Static tiles are
// drawn from pre-baked sprites via drawImage (cheap); only the handful of tiles currently
// turning are drawn live (vector strokes), since there are never more than a few of those at once.
export const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const hashOf = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

const easeOut = (t) => 1 - (1 - t) ** 3;

export const createTruchetField = (seed) => {
  const base = (gx, gy) => (mulberry32(hashOf(`${seed}:${gx}:${gy}`))() < 0.5 ? 0 : 90);
  const overrides = new Map(); // "gx,gy" -> resting angle (0 | 90), once a tile has been touched
  const animating = new Map(); // "gx,gy" -> { from, to, start, duration, gx, gy }
  const lastTurned = new Map(); // "gx,gy" -> timestamp, the cursor's per-tile cooldown
  let lastGlobalTurn = 0;

  const restingAngle = (gx, gy) => {
    const key = `${gx},${gy}`;
    return overrides.has(key) ? overrides.get(key) : base(gx, gy);
  };

  const currentAngle = (gx, gy, now) => {
    const key = `${gx},${gy}`;
    const anim = animating.get(key);
    if (!anim) return restingAngle(gx, gy);
    if (now < anim.start) return anim.from;
    const t = Math.min(1, (now - anim.start) / anim.duration);
    return anim.from + (anim.to - anim.from) * easeOut(t);
  };

  // Start (or restart) a turn for one tile, optionally delayed (for a ripple). Returns the key.
  const startTurn = (gx, gy, now, { duration = 900, delay = 0 } = {}) => {
    const key = `${gx},${gy}`;
    const from = restingAngle(gx, gy);
    const to = from === 0 ? 90 : 0;
    animating.set(key, { from, to, start: now + delay, duration, gx, gy });
    return key;
  };

  // Advance all animations; returns the list of tiles that just finished this tick (so the
  // caller can patch their chunk) and whether anything is still running.
  const tick = (now) => {
    const finished = [];
    for (const [key, anim] of animating) {
      if (now - anim.start >= anim.duration) {
        overrides.set(key, anim.to);
        animating.delete(key);
        finished.push({ gx: anim.gx, gy: anim.gy, angle: anim.to });
      }
    }
    return { finished, stillRunning: animating.size > 0 };
  };

  const animatingTiles = () => animating;
  const canTurnNear = (now, minGlobalGapMs) => now - lastGlobalTurn >= minGlobalGapMs;
  const noteGlobalTurn = (now) => {
    lastGlobalTurn = now;
  };
  const coolingDown = (gx, gy, now, gapMs) => {
    const last = lastTurned.get(`${gx},${gy}`);
    return last !== undefined && now - last < gapMs;
  };
  const noteTurned = (gx, gy, now) => lastTurned.set(`${gx},${gy}`, now);

  return {
    restingAngle,
    currentAngle,
    startTurn,
    tick,
    animatingTiles,
    canTurnNear,
    noteGlobalTurn,
    coolingDown,
    noteTurned,
  };
};

// One tile's two quarter-circle arcs (the "0°" pattern), rotated by `angleDeg` about the tile's
// own centre. `angleDeg` can be any value, which is how a turn mid-animation gets drawn live.
const arcSeg = (ctx, cx, cy, r, a0, a1) => {
  ctx.moveTo(cx + r * Math.cos(a0), cy + r * Math.sin(a0));
  ctx.arc(cx, cy, r, a0, a1);
};

const strokeTileArcs = (ctx, px, py, size, angleDeg) => {
  const r = size / 2;
  const cx = px + r;
  const cy = py + r;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.translate(-cx, -cy);
  ctx.beginPath();
  arcSeg(ctx, px, py, r, 0, Math.PI / 2);
  arcSeg(ctx, px + size, py + size, r, Math.PI, 1.5 * Math.PI);
  ctx.stroke();
  ctx.restore();
};

// Draws one tile live (both riso layers, vector strokes) — only used for the few tiles that are
// actually mid-turn right now; everything at rest is a sprite blit instead.
export const drawTileLive = (ctx, px, py, size, strokeWidth, angleDeg) => {
  ctx.lineCap = "round";
  ctx.lineWidth = strokeWidth;
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = "#0078bf";
  strokeTileArcs(ctx, px, py, size, angleDeg);
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = "#ff48b0";
  strokeTileArcs(ctx, px + 1.5, py + 1.5, size, angleDeg);
  ctx.globalAlpha = 1;
};

// Pre-bakes the two resting orientations (0°, 90°) into small offscreen canvases, both riso
// layers already drawn (with the misregistration offset) — so a resting tile is one drawImage.
// (Plain source-over, not mix-blend-mode multiply: at 12-22% alpha for thin offset strokes the
// visual difference from true multiply is negligible, and it avoids relying on compositing
// against a transparent sprite backdrop, which behaves inconsistently across browsers.)
export const bakeSprites = (size, strokeWidth) => {
  const pad = Math.ceil(strokeWidth / 2 + 3);
  const full = size + pad * 2;
  const make = (angleDeg) => {
    const c = document.createElement("canvas");
    c.width = full;
    c.height = full;
    const ctx = c.getContext("2d");
    drawTileLive(ctx, pad, pad, size, strokeWidth, angleDeg);
    return c;
  };
  return { sprite0: make(0), sprite90: make(90), pad, full, size };
};
