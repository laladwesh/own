// City scenes: everything here is plain parametric pixel rects (grid-snapped), so there's no
// hand-authored sprite data to keep in sync across screen sizes.
import { mulberry32, buildingRow, hillBars, pixelHalftone, starField } from "./pixel";

// A stepped "dome" silhouette: a few rects of decreasing width stacked upward, finial on top.
function domeRects(cx, baseY, cell, width, height) {
  const rects = [];
  const steps = Math.max(3, Math.round(height / cell));
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const w = Math.round((width * (1 - t * 0.85)) / (cell * 2)) * (cell * 2);
    rects.push({ x: cx - w / 2, y: baseY - cell * (i + 1), s: cell, w, h: cell });
  }
  rects.push({ x: cx - cell / 2, y: baseY - cell * (steps + 1), s: cell, w: cell, h: cell }); // finial
  return rects;
}

function minaretRects(cx, baseY, cell, height) {
  const w = cell * 2;
  return [
    { x: cx - w / 2, y: baseY - height, s: cell, w, h: height },
    { x: cx - cell, y: baseY - height - cell * 2, s: cell, w: cell * 2, h: cell * 2 }, // cap
  ];
}

// Rumi Darwaza-style gateway: two flanking pillars and a tall stepped central arch.
export function gateway(cx, baseY, cell) {
  const rects = [];
  const pillarW = cell * 3;
  const pillarH = cell * 14;
  rects.push({ x: cx - cell * 9, y: baseY - pillarH, s: cell, w: pillarW, h: pillarH });
  rects.push({ x: cx + cell * 6, y: baseY - pillarH, s: cell, w: pillarW, h: pillarH });
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const w = cell * (12 - t * 8);
    rects.push({ x: cx - w / 2, y: baseY - cell * (i + 3), s: cell, w, h: cell });
  }
  return rects;
}

export function lucknowScene(width, baseY, cell, seed) {
  const rnd = mulberry32(seed);
  const domes = [];
  const minarets = [];
  const positions = [0.18, 0.5, 0.82];
  positions.forEach((p, i) => {
    const cx = Math.round((width * p) / cell) * cell;
    if (i === 1) return; // centre is the gateway
    domes.push(...domeRects(cx, baseY, cell, cell * 10, cell * 7 + rnd() * cell * 2));
    minarets.push(...minaretRects(cx - cell * 7, baseY, cell, cell * 12));
    minarets.push(...minaretRects(cx + cell * 7, baseY, cell, cell * 12));
  });
  const gatewayRects = gateway(Math.round((width * 0.5) / cell) * cell, baseY, cell);
  const river = pixelHalftone(width, cell * 10, cell, (x) => 0.5 + 0.2 * Math.sin(x * 0.02), seed + 1);
  return { domes, minarets, gateway: gatewayRects, river, riverY: baseY + cell * 2 };
}

export function guwahatiScene(width, baseY, cell, seed) {
  const backHill = hillBars(width, baseY - cell * 8, cell * 9, cell, seed);
  const frontHill = hillBars(width, baseY - cell * 2, cell * 5, cell, seed + 11);
  const bridgeCx = Math.round((width * 0.72) / cell) * cell;
  const bridge = [];
  const span = cell * 26;
  bridge.push({ x: bridgeCx - span / 2, y: baseY - cell * 4, s: cell, w: span, h: cell }); // deck
  for (let i = 0; i <= 4; i++) {
    bridge.push({ x: bridgeCx - span / 2 + (span / 4) * i - cell / 2, y: baseY - cell * 9, s: cell, w: cell, h: cell * 5 });
  }
  const buildings = buildingRow(width * 0.55, baseY - cell * 2, cell, seed + 3, 6, { minH: cell * 5, maxH: cell * 11 });
  const river = pixelHalftone(width, cell * 12, cell, (x) => 0.55 + 0.15 * Math.sin(x * 0.015), seed + 7);
  return { backHill, frontHill, bridge, buildings, river, riverY: baseY + cell * 3 };
}

export function gurugramScene(width, baseY, cell, seed) {
  const towers = buildingRow(width * 0.8, baseY - cell * 2, cell, seed + 5, 7, { minH: cell * 10, maxH: cell * 20 });
  const flyoverCx = Math.round((width * 0.3) / cell) * cell;
  const span = cell * 30;
  const flyover = [{ x: flyoverCx - span / 2, y: baseY - cell * 3, s: cell, w: span, h: cell }];
  for (let i = 0; i <= 5; i++) {
    flyover.push({ x: flyoverCx - span / 2 + (span / 5) * i - cell / 2, y: baseY - cell * 7, s: cell, w: cell, h: cell * 4 });
  }
  const viaductCx = Math.round((width * 0.68) / cell) * cell;
  const vspan = cell * 24;
  const viaduct = [{ x: viaductCx - vspan / 2, y: baseY - cell * 10, s: cell, w: vspan, h: cell }];
  for (let i = 0; i <= 4; i++) {
    viaduct.push({ x: viaductCx - vspan / 2 + (vspan / 4) * i - cell / 2, y: baseY - cell * 13, s: cell, w: cell, h: cell * 3 });
  }
  return { towers, flyover, viaduct, viaductCx, viaductSpan: vspan, viaductY: baseY - cell * 10 };
}

export const stars = (w, h, n, seed) => starField(w, h, n, seed);
