// Draws kube-sim on top of the mesh: the first 5 ambient sites double as "node-1".."node-5"
// (their own cell, no extra sites added — reuses the mesh's own tessellation), with pods packed
// inside each node's cell polygon. Pure rendering + a little per-pod position easing; all cluster
// state lives in src/kube/store.js.
import { getKube } from "./store.js";
import { DEPLOYMENT_COLOR } from "./state.js";

export const NODE_SITE_COUNT = 5;
const EASE_MS = 500;
const POD_SIZE = 5;

const posMap = new Map(); // podName -> { x, y, fromX, fromY, toX, toY, start, dur }
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

const packSlots = (poly, count) => {
  if (!poly || !poly.length || count <= 0) return [];
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = 0.22;
  const w = (maxX - minX) * (1 - pad * 2);
  const h = (maxY - minY) * (1 - pad * 2);
  const x0 = minX + (maxX - minX) * pad;
  const y0 = minY + (maxY - minY) * pad;
  const cols = Math.max(1, Math.ceil(Math.sqrt(count * (w / Math.max(h, 1)))));
  const rows = Math.max(1, Math.ceil(count / cols));
  const slots = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const sx = cols > 1 ? x0 + (w * col) / (cols - 1) : x0 + w / 2;
    const sy = rows > 1 ? y0 + (h * row) / (rows - 1) : y0 + h / 2;
    slots.push([sx, sy]);
  }
  return slots;
};

const setTarget = (podName, x, y, now) => {
  let p = posMap.get(podName);
  if (!p) {
    p = { x, y, fromX: x, fromY: y, toX: x, toY: y, start: now, dur: 0 };
    posMap.set(podName, p);
    return p;
  }
  if (Math.hypot(p.toX - x, p.toY - y) > 2) {
    p.fromX = p.x;
    p.fromY = p.y;
    p.toX = x;
    p.toY = y;
    p.start = now;
    p.dur = EASE_MS;
  }
  return p;
};

const stepPos = (p, now, reduced) => {
  if (reduced || p.dur === 0 || now - p.start >= p.dur) {
    p.x = p.toX;
    p.y = p.toY;
    return;
  }
  const t = (now - p.start) / p.dur;
  const e = easeOutCubic(t);
  p.x = p.fromX + (p.toX - p.fromX) * e;
  p.y = p.fromY + (p.toY - p.fromY) * e;
};

const drawPod = (ctx, pod, x, y, now, reduced) => {
  const color = DEPLOYMENT_COLOR[pod.deployment] ?? "#1a1a1a";
  const half = POD_SIZE / 2;
  if (pod.phase === "Pending") {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - half, y - half, POD_SIZE, POD_SIZE);
  } else if (pod.phase === "ContainerCreating") {
    const age = now - pod.phaseSince;
    const pulsing = !reduced && age < 1000; // 2 pulses, then settle; instant under reduced motion
    const alpha = pulsing ? 0.4 + 0.4 * Math.abs(Math.sin(age / 250)) : 0.75;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x - half, y - half, POD_SIZE, POD_SIZE);
  } else if (pod.phase === "Running") {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x - half, y - half, POD_SIZE, POD_SIZE);
  } else if (pod.phase === "Terminating") {
    const age = now - pod.phaseSince;
    ctx.fillStyle = color;
    ctx.globalAlpha = reduced ? 0.3 : Math.max(0, 0.85 * (1 - age / 1000));
    ctx.fillRect(x - half, y - half, POD_SIZE, POD_SIZE);
  } else if (pod.phase === "CrashLoopBackOff") {
    const age = now - pod.phaseSince;
    const blinking = !reduced && age < 900; // 3 blinks, then steady; instant under reduced motion
    const on = !blinking || Math.floor(age / 300) % 2 === 0;
    ctx.fillStyle = "#e8a33d";
    ctx.globalAlpha = on ? 0.9 : 0.3;
    ctx.fillRect(x - half, y - half, POD_SIZE, POD_SIZE);
  }
  ctx.globalAlpha = 1;
};

// `voronoi`/`points` are the mesh's own this-frame tessellation and positions; the first
// NODE_SITE_COUNT ambient sites are reused as the 5 kube nodes.
export const drawKubeOverlay = (ctx, voronoi, points, now, reduced) => {
  const state = getKube();
  for (let i = 0; i < NODE_SITE_COUNT && i < state.nodes.length; i++) {
    const node = state.nodes[i];
    const poly = voronoi.cellPolygon(i);
    if (!poly || !poly.length) continue;

    if (node.status !== "Ready") {
      const path = new Path2D();
      path.moveTo(poly[0][0], poly[0][1]);
      for (let k = 1; k < poly.length; k++) path.lineTo(poly[k][0], poly[k][1]);
      path.closePath();
      ctx.strokeStyle = node.status === "NotReady" ? "#e5534b" : "#e8a33d";
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2;
      ctx.stroke(path);
      ctx.globalAlpha = 1;
    }

    const sx = points[i * 2];
    const sy = points[i * 2 + 1];
    ctx.fillStyle = "#1a1a1a";
    ctx.globalAlpha = 0.85;
    ctx.fillRect(sx - 4, sy - 4, 8, 8);
    ctx.font = "9px monospace";
    ctx.globalAlpha = 0.75;
    ctx.fillText(node.name, sx + 6, sy + 3);
    ctx.globalAlpha = 1;

    const pods = state.pods.filter((p) => p.node === node.name);
    const slots = packSlots(poly, pods.length);
    pods.forEach((pod, idx) => {
      const [tx, ty] = slots[idx] ?? [sx, sy];
      const pos = setTarget(pod.name, tx, ty, now);
      stepPos(pos, now, reduced);
      drawPod(ctx, pod, pos.x, pos.y, now, reduced);
    });
  }
};

// For the mesh's hover tooltip: is (clientX, clientY) over a pod's current drawn position?
export const hitTestPod = (clientX, clientY) => {
  for (const [name, p] of posMap) {
    if (Math.hypot(p.x - clientX, p.y - clientY) <= 6) {
      const pod = getKube().pods.find((x) => x.name === name);
      if (pod) return { pod, x: p.x, y: p.y };
    }
  }
  return null;
};
