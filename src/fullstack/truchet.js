// Truchet tile field: pure logic, no React/canvas-lifecycle here. A tile's resting angle is 0 or
// 90 (degrees); most tiles are never touched and are computed on the fly from the seed (no array
// for the whole page). Interaction (the slow timer, the cursor, a click) overrides a tile's angle
// and, while it's turning, animates between the old and new angle.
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

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export const createTruchetField = (seed) => {
  const base = (gx, gy) => (mulberry32(hashOf(`${seed}:${gx}:${gy}`))() < 0.5 ? 0 : 90);
  const overrides = new Map(); // "gx,gy" -> resting angle (0 | 90), once a tile has been touched
  const animating = new Map(); // "gx,gy" -> { from, to, start, duration }
  const lastTurned = new Map(); // "gx,gy" -> timestamp, for the cursor's per-tile cooldown
  let lastGlobalTurn = 0;

  const restingAngle = (gx, gy) => {
    const key = `${gx},${gy}`;
    return overrides.has(key) ? overrides.get(key) : base(gx, gy);
  };

  // The angle to actually draw right now: mid-animation if turning, else resting.
  const currentAngle = (gx, gy, now) => {
    const key = `${gx},${gy}`;
    const anim = animating.get(key);
    if (!anim) return restingAngle(gx, gy);
    if (now < anim.start) return anim.from; // staggered (ripple), not started yet
    const t = Math.min(1, (now - anim.start) / anim.duration);
    return anim.from + (anim.to - anim.from) * easeInOut(t);
  };

  // Start (or restart) a turn for one tile, optionally delayed (for a ripple).
  const startTurn = (gx, gy, now, { duration = 900, delay = 0 } = {}) => {
    const key = `${gx},${gy}`;
    const from = restingAngle(gx, gy);
    const to = from === 0 ? 90 : 0;
    animating.set(key, { from, to, start: now + delay, duration });
  };

  // Advance all animations; finalize any that finished. Returns true if any are still running.
  const tick = (now) => {
    for (const [key, anim] of animating) {
      if (now - anim.start >= anim.duration) {
        overrides.set(key, anim.to);
        animating.delete(key);
      }
    }
    return animating.size > 0;
  };

  const isAnimating = () => animating.size > 0;

  const canTurnNear = (now, minGlobalGapMs) => now - lastGlobalTurn >= minGlobalGapMs;
  const noteGlobalTurn = (now) => {
    lastGlobalTurn = now;
  };
  const coolingDown = (gx, gy, now, gapMs) => {
    const key = `${gx},${gy}`;
    const last = lastTurned.get(key);
    return last !== undefined && now - last < gapMs;
  };
  const noteTurned = (gx, gy, now) => {
    lastTurned.set(`${gx},${gy}`, now);
  };

  return { currentAngle, startTurn, tick, isAnimating, canTurnNear, noteGlobalTurn, coolingDown, noteTurned };
};

// One tile's two quarter-circle arcs, drawn at an arbitrary angle (0 at rest, animating through
// values in between): always draw the "0°" pattern, then rotate the canvas by `angleDeg` about
// the tile's own centre.
const arcSeg = (ctx, cx, cy, r, a0, a1) => {
  ctx.moveTo(cx + r * Math.cos(a0), cy + r * Math.sin(a0));
  ctx.arc(cx, cy, r, a0, a1);
};

export const drawTile = (ctx, px, py, size, angleDeg) => {
  const r = size / 2;
  const cx = px + r;
  const cy = py + r;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.translate(-cx, -cy);
  ctx.beginPath();
  arcSeg(ctx, px, py, r, 0, Math.PI / 2); // top-left corner: top-mid <-> left-mid
  arcSeg(ctx, px + size, py + size, r, Math.PI, 1.5 * Math.PI); // bottom-right corner: bottom-mid <-> right-mid
  ctx.stroke();
  ctx.restore();
};
