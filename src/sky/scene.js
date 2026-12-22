// Pure generators for the night-at-IITG scene: deterministic for a given size/seed, no DOM, no
// React, so they're easy to reason about and to call from a worker-free effect.

function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A hand-inked feeling line through a set of points: each nudged slightly, joined by smooth
// quadratic segments instead of straight lines. Deterministic for a given seed.
export function wobblyPath(points, seed, amount = 2.5) {
  const rnd = mulberry32(seed);
  const j = points.map(([x, y]) => [x + (rnd() - 0.5) * amount, y + (rnd() - 0.5) * amount]);
  let d = `M${j[0][0].toFixed(1)},${j[0][1].toFixed(1)}`;
  for (let i = 1; i < j.length; i++) {
    const [x, y] = j[i];
    const [px, py] = j[i - 1];
    d += ` Q${px.toFixed(1)},${py.toFixed(1)} ${((px + x) / 2).toFixed(1)},${((py + y) / 2).toFixed(1)}`;
  }
  const [lx, ly] = j[j.length - 1];
  d += ` L${lx.toFixed(1)},${ly.toFixed(1)}`;
  return d;
}

// A halftone dot field: one dot per cell, radius ∝ sqrt(density) so area (not radius) tracks
// tone, the way real halftone screens work. `density(x, y)` returns 0..1.
export function halftoneDots(width, height, cell, maxR, density, seed = 1) {
  const rnd = mulberry32(seed);
  const dots = [];
  for (let y = cell / 2; y < height; y += cell) {
    for (let x = cell / 2; x < width; x += cell) {
      const jx = x + (rnd() - 0.5) * cell * 0.3;
      const jy = y + (rnd() - 0.5) * cell * 0.3;
      const d = density(jx, jy);
      if (d <= 0.02) continue;
      dots.push([jx, jy, +(maxR * Math.sqrt(d)).toFixed(2)]);
    }
  }
  return dots;
}

// Two rolling hill silhouettes, back layer flatter/lighter.
export function hillPath(width, baseY, amp, seed, points = 16) {
  const pts = [];
  for (let i = 0; i <= points; i++) {
    const x = (i / points) * width;
    const y = baseY - Math.sin((i / points) * Math.PI * 2.4 + seed) * amp - Math.sin(i * 1.7 + seed) * amp * 0.3;
    pts.push([x, y]);
  }
  const ridge = wobblyPath(pts, seed, 3);
  return `${ridge} L${width},${baseY + 200} L0,${baseY + 200} Z`;
}

// Blocky campus buildings along the skyline, each with a small grid of windows.
export function buildings(width, baseY, seed, count) {
  const rnd = mulberry32(seed);
  const list = [];
  const gap = width / count;
  for (let i = 0; i < count; i++) {
    const x = i * gap + gap * 0.15;
    const w = gap * (0.5 + rnd() * 0.35);
    const h = 26 + rnd() * 54;
    const cols = Math.max(1, Math.floor(w / 13));
    const rows = Math.max(1, Math.floor(h / 15));
    const windows = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        windows.push([x + 5 + c * 13, baseY - h + 7 + r * 15]);
      }
    }
    list.push({ x, y: baseY - h, w, h, windows });
  }
  return list;
}

// The river: a few long wavy lines across the bottom.
export function riverLines(width, baseY, rows, seed) {
  const lines = [];
  for (let i = 0; i < rows; i++) {
    const pts = [];
    for (let x = -20; x <= width + 20; x += Math.max(40, width / 14)) {
      pts.push([x, baseY + i * 16 + Math.sin(x * 0.012 + i * 2) * 7]);
    }
    lines.push(wobblyPath(pts, seed + i * 7, 2));
  }
  return lines;
}
