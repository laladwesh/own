// Shared pixel-art primitives: everything snaps to a grid and renders as plain SVG <rect>s, the
// same hand-authored-sprite idiom already used for the footer's heart/terminal marks.

export function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A sprite is an array of strings; each character is a palette key, "." is empty.
export function spriteRects(sprite, x0, y0, cell, palette) {
  const rects = [];
  sprite.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === "." || c === " ") return;
      rects.push({ x: x0 + x * cell, y: y0 + y * cell, s: cell, fill: palette[c] ?? palette.default });
    });
  });
  return rects;
}

// A blocky, pixel-snapped "hill" band: one vertical bar per grid column, height following a
// smooth-ish wave so it still reads as a silhouette rather than noise.
export function hillBars(width, baseY, amp, cell, seed) {
  const rnd = mulberry32(seed);
  const bars = [];
  let h = amp * 0.6;
  for (let x = 0; x < width; x += cell) {
    h += (rnd() - 0.5) * amp * 0.18;
    h = Math.max(amp * 0.25, Math.min(amp, h));
    const hs = Math.round(h / cell) * cell;
    bars.push({ x, y: baseY - hs, s: cell, h: hs + cell });
  }
  return bars;
}

// A halftone field of small square pixels (riso dots, but square to stay in the pixel-art style).
export function pixelHalftone(width, height, cell, density, seed) {
  const rnd = mulberry32(seed);
  const dots = [];
  for (let y = 0; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      if (rnd() > density(x, y)) continue;
      dots.push({ x, y, s: cell });
    }
  }
  return dots;
}

// A row of blocky buildings with small square windows, each window indexed for lighting.
export function buildingRow(width, baseY, cell, seed, count, { minH, maxH }) {
  const rnd = mulberry32(seed);
  const gap = width / count;
  const list = [];
  for (let i = 0; i < count; i++) {
    const w = Math.max(cell * 3, Math.round((gap * (0.55 + rnd() * 0.3)) / cell) * cell);
    const h = Math.round((minH + rnd() * (maxH - minH)) / cell) * cell;
    const x = Math.round((i * gap + (gap - w) / 2) / cell) * cell;
    const windows = [];
    for (let wy = baseY - h + cell * 2; wy < baseY - cell; wy += cell * 2) {
      for (let wx = x + cell * 2; wx < x + w - cell; wx += cell * 2) {
        windows.push({ x: wx, y: wy, s: cell });
      }
    }
    list.push({ x, y: baseY - h, w, h, windows });
  }
  return list;
}

export function starField(width, height, count, seed) {
  const rnd = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({ x: Math.round(rnd() * width), y: Math.round(rnd() * height * 0.7) });
  }
  return stars;
}
