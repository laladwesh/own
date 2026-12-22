// Turns real weekly GitHub contribution totals into a topographic height field, then into
// contour line paths (marching squares via d3-contour). Pure data/math — no DOM, no React.
import { contours as d3contours } from "d3-contour";

// Deterministic seeded PRNG (mulberry32, keyed by a string) so a given week always lands at the
// same horizontal spot — the map only changes shape when the underlying data changes.
function seededRandom(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

// Pushes a uniform [0,1) sample away from the centre (0.5), toward the margins, so bumps cluster
// near the page edges and the centre content column stays calmer.
const biasOut = (u, strength = 0.6) => {
  const d = u - 0.5;
  return 0.5 + Math.sign(d) * (Math.abs(d) * 2) ** (1 - strength) * 0.5;
};

// The horizontal fraction (0..1) a given week's bump sits at — exported so peak labels land on
// the same spot as the bump they describe.
export const seededXFor = (dateStr) => biasOut(seededRandom(dateStr)());

export function buildHeightField(weeks, { gridWidth, gridHeight, sigmaX = 2.4, sigmaY = 1.5 }) {
  const grid = new Float64Array(gridWidth * gridHeight);
  const n = weeks.length;
  if (!n) return grid;

  const rx = Math.ceil(sigmaX * 3);
  const ry = Math.ceil(sigmaY * 3);

  weeks.forEach((w, i) => {
    if (w.total <= 0) return;
    const cx = seededXFor(w.date) * (gridWidth - 1);
    // newest week (i = n - 1) at the top of the grid (row 0); oldest (i = 0) at the bottom.
    const cy = (1 - i / Math.max(n - 1, 1)) * (gridHeight - 1);
    const x0 = Math.max(0, Math.round(cx - rx));
    const x1 = Math.min(gridWidth - 1, Math.round(cx + rx));
    const y0 = Math.max(0, Math.round(cy - ry));
    const y1 = Math.min(gridHeight - 1, Math.round(cy + ry));
    for (let gy = y0; gy <= y1; gy++) {
      for (let gx = x0; gx <= x1; gx++) {
        const dx = (gx - cx) / sigmaX;
        const dy = (gy - cy) / sigmaY;
        grid[gy * gridWidth + gx] += w.total * Math.exp(-(dx * dx + dy * dy) / 2);
      }
    }
  });
  return grid;
}

// Row/column a given week sits at in the grid built above (for positioning its label).
export const gridPositionOf = (weeks, index, gridWidth, gridHeight) => ({
  x: seededXFor(weeks[index].date) * (gridWidth - 1),
  y: (1 - index / Math.max(weeks.length - 1, 1)) * (gridHeight - 1),
});

export function contourPaths(grid, gridWidth, gridHeight, { levels = 10, indexEvery = 5 } = {}) {
  let max = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] > max) max = grid[i];
  if (max <= 0) return { paths: [], interval: 0 };

  const step = max / levels;
  const thresholds = Array.from({ length: levels }, (_, i) => step * (i + 1));
  const polys = d3contours().size([gridWidth, gridHeight]).thresholds(thresholds)(grid);

  const paths = polys.map((poly, i) => ({
    index: (i + 1) % indexEvery === 0,
    d: poly.coordinates
      .map((polygon) => polygon.map((ring) => `M${ring.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L")}Z`).join(" "))
      .join(" "),
  }));

  return { paths, interval: step };
}
