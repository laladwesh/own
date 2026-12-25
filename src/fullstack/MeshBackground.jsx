import { useEffect, useRef } from "react";
import { Delaunay } from "d3-delaunay";
import { BUILD } from "../lib/deploy";
import { loadStatus } from "../lib/status";
import { getPresence, subscribePresence } from "../presence/store";
import { getChaos, subscribeChaos } from "../chaos/chaosStore";
import { currentFestival } from "../festival/festivalStore";
import { drawKubeOverlay, hitTestPod } from "../kube/meshIntegration";
import { addActivityLoad } from "../kube/store";
import { setTraffic } from "./trafficStore";
import {
  mulberry32,
  hashOf,
  siteCountFor,
  generateSites,
  siteAt,
  MESH_BROADCAST_EVENT,
  MESH_BROADCAST_RESULT_EVENT,
  MESH_SCROLL_TO_SERVICE_EVENT,
} from "./mesh";
import { REESEED_EVENT } from "./reseedBus";

// The page's background: a living Voronoi mesh, seeded by the latest commit. One viewport-sized
// canvas (negative z-index, see index.css), DPR capped at 1.5. Sites drift, breathe on their own
// small orbit, and gently move out of the cursor's way; the cursor joins the mesh as an extra
// site over empty background and lights its neighbourhood; a click sends a breadth-first
// "packet" across the graph; small packets also travel ambiently and on real events (a status
// poll, a new visitor); a handful of sites are real services from /api/status.
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = () => "ontouchstart" in window || navigator.maxTouchPoints > 0;
const wrap = (y, band) => ((y % band) + band) % band;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

const BROADCAST_MAX_HOPS = 6;
const BROADCAST_HOP_MS = 70;
const BROADCAST_FILL_MS = 400;
const BROADCAST_GAP_MS = 1000;
const SERVICE_HIT_RADIUS = 14;
const SERVICE_POLL_MS = 60_000;
const GLOW_TAU_MS = 90; // ~250ms to settle (≈3τ)

const STATUS_FILL = { up: "#5fb49c", degraded: "#e8a33d" };
const HOVER_COLOR = "#D4892A";
const PACKET_AMBIENT_COLOR = "rgba(212, 137, 42, 0.9)"; // #D4892A at 90%
const PACKET_BROADCAST_COLOR = "rgba(255, 72, 176, 0.9)";
const PACKET_STATUS_COLOR = { up: "rgba(62, 142, 126, 0.9)", degraded: "rgba(212, 137, 42, 0.9)" };
const PACKET_SPEED_PX_S = 120;
const AMBIENT_PACKET_INTERVAL_MS = 1500;
const MAX_VISITOR_SITES = 10;
const PUSH_RADIUS = 150;
const PUSH_MAX = 28;
const SPRING_K = 55; // tuned for a ~600ms settle
const SPRING_DAMP = 14;
const ENERGY_MAX = 2.5;
const ENERGY_DECAY_PER_MS = 1 / 1000; // ~1s to ease back to 1x

// "Is this empty background?" has to mean "is the mesh actually visible here" — not "is this
// inside a <section>". Checked generically (computed background opacity), not a hand-maintained
// class list, so it can't drift out of sync with the CSS.
const isInteractive = (el) => {
  const t = el.tagName;
  return t === "A" || t === "BUTTON" || t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || el.getAttribute("role") === "button" || el.tabIndex >= 0;
};
const isOpaqueBg = (el) => {
  const bg = getComputedStyle(el).backgroundColor;
  const m = bg.match(/rgba?\(([^)]+)\)/);
  if (!m) return false;
  const parts = m[1].split(",").map(Number);
  const alpha = parts.length === 4 ? parts[3] : 1;
  return alpha >= 0.98;
};

const seedFromCommit = () => hashOf(BUILD.sha || "dev");

const MeshBackground = () => {
  const canvasRef = useRef(null);
  const tooltipRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const ink = getComputedStyle(document.documentElement).getPropertyValue("--text").trim() || "#1A1A1A";
    const touch = isTouch();

    let seed = seedFromCommit();
    let ambient = [];
    let services = []; // { name, status, latencyMs, site }
    let visitors = []; // { id, site, bornAt }
    let points = new Float64Array(0);
    let delaunay = null;
    let neighborLists = [];
    let bandHeight = window.innerHeight;
    const cursor = { x: -9999, y: -9999, active: false };
    const push = new Map(); // ambient/service index -> { x, y, vx, vy }
    const glow = new Map(); // index -> { current, target }
    const pulses = []; // broadcast cell-fill pulses: { index, start, dur }
    const rings = []; // visitor arrival rings: { x, y, start }
    const packets = []; // { x, y, fromX, fromY, toX, toY, hopStart, hopDur, hopsLeft, color }
    const contentRects = { current: [] };
    let lastFrameT = 0;
    let rafId = 0;
    let lastClickTs = 0;
    let lastBroadcastTs = 0;
    let lastAmbientPacketTs = 0;
    let phaseClock = 0;
    let energy = 1;
    let lastScrollY = window.scrollY;
    let lastScrollT = performance.now();
    let sentThisVisit = 0;
    let frameTimesMs = [];
    let targetFrameMs = touch ? 1000 / 30 : 1000 / 60;
    let maxPackets = touch ? 4 : 8;

    const ambientCount = () => ambient.length;
    const serviceStart = () => ambient.length;
    const visitorStart = () => ambient.length + services.length;
    const cursorIndex = () => ambient.length + services.length + visitors.length;
    const totalCount = () => ambient.length + services.length + visitors.length + 1;

    const allocatePoints = () => {
      points = new Float64Array(totalCount() * 2);
      delaunay = null;
    };

    const rebuildAmbient = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      bandHeight = h;
      const rand = mulberry32(seed);
      ambient = generateSites(rand, w, h, siteCountFor(w));
      allocatePoints();
    };

    const placeServices = (list) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const rand = mulberry32(seed + 1);
      services = list.map((s) => ({
        name: s.name,
        status: s.status,
        latencyMs: s.latencyMs,
        site: { baseX: rand() * w, baseY: rand() * h },
      }));
      allocatePoints();
    };

    // Real event: every live service sends one packet each time /api/status is polled.
    const spawnServicePackets = () => {
      if (reduced() || !delaunay) return;
      services.forEach((s, i) => {
        if (s.status !== "up" && s.status !== "degraded") return;
        spawnPacketFrom(serviceStart() + i, PACKET_STATUS_COLOR[s.status], 3 + Math.floor(Math.random() * 3));
      });
    };

    const refreshServices = (spawn) => {
      loadStatus()
        .then((list) => {
          placeServices(list);
          if (spawn) spawnServicePackets();
        })
        .catch(() => {});
    };

    // Real event: a new visitor fades in as an extra site (capped), with one arrival ring;
    // fewer visitors removes one. Presence only reports a total, not individual join/leave, so
    // this tracks the count and adds/removes sites to match it.
    let lastOnlineTotal = getPresence().online.total;
    const reconcileVisitors = (total) => {
      const want = Math.min(MAX_VISITOR_SITES, Math.max(0, total - 1)); // "-1": not counting me
      while (visitors.length < want) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const x = Math.random() * w;
        const y = Math.random() * h;
        visitors.push({ id: `${Date.now()}-${Math.random()}`, site: { baseX: x, baseY: y }, bornAt: performance.now() });
        rings.push({ x, y, start: performance.now() });
      }
      while (visitors.length > want) visitors.pop();
      allocatePoints();
    };

    // ───── content rects, so "is this empty background" is pure arithmetic per move ─────
    const measureContentRects = () => {
      const rects = [];
      const all = document.querySelectorAll("body *");
      for (const el of all) {
        if (el === canvas || el.closest(".mesh-bg, .mesh-tooltip")) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (!isInteractive(el) && !isOpaqueBg(el)) continue;
        rects.push({ top: r.top + window.scrollY, bottom: r.bottom + window.scrollY, left: r.left, right: r.right });
      }
      contentRects.current = rects;
    };
    const isOverContent = (clientX, worldY) => {
      const rects = contentRects.current;
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (clientX >= r.left && clientX <= r.right && worldY >= r.top && worldY <= r.bottom) return true;
      }
      return false;
    };

    // ───── cursor push: ambient/service sites lean away from the cursor, spring back ─────
    const stepPush = (dtSec) => {
      const n = ambient.length + services.length;
      for (let i = 0; i < n; i++) {
        let tx = 0;
        let ty = 0;
        if (cursor.active && !touch && !reduced()) {
          const bx = i < ambient.length ? points[i * 2] : services[i - ambient.length].site.baseX;
          const by = i < ambient.length ? points[i * 2 + 1] : services[i - ambient.length].site.baseY;
          const dx = bx - cursor.x;
          const dy = by - cursor.y;
          const dist = Math.hypot(dx, dy);
          if (dist < PUSH_RADIUS && dist > 0.01) {
            const strength = (1 - dist / PUSH_RADIUS) * PUSH_MAX;
            tx = (dx / dist) * strength;
            ty = (dy / dist) * strength;
          }
        }
        const p = push.get(i);
        if (!p) {
          if (tx || ty) push.set(i, { x: 0, y: 0, vx: 0, vy: 0, tx, ty });
          continue;
        }
        p.tx = tx;
        p.ty = ty;
        const ax = (p.tx - p.x) * SPRING_K - p.vx * SPRING_DAMP;
        const ay = (p.ty - p.y) * SPRING_K - p.vy * SPRING_DAMP;
        p.vx += ax * dtSec;
        p.vy += ay * dtSec;
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        if (Math.abs(p.x) < 0.05 && Math.abs(p.y) < 0.05 && Math.abs(p.vx) < 0.05 && Math.abs(p.vy) < 0.05 && !tx && !ty) push.delete(i);
      }
    };

    // ───── per-frame point positions: drift + breathing (phaseClock) + push + parallax wrap ─────
    const updatePoints = (shiftY) => {
      const drift = !reduced();
      let idx = 0;
      for (let i = 0; i < ambient.length; i++) {
        const p = siteAt(ambient[i], phaseClock, drift);
        const pu = push.get(i);
        points[idx * 2] = p.x + (pu?.x ?? 0);
        points[idx * 2 + 1] = wrap(p.y + (pu?.y ?? 0) + shiftY, bandHeight);
        idx++;
      }
      for (let i = 0; i < services.length; i++) {
        const s = services[i].site;
        const pu = push.get(ambient.length + i);
        points[idx * 2] = s.baseX + (pu?.x ?? 0);
        points[idx * 2 + 1] = wrap(s.baseY + (pu?.y ?? 0) + shiftY, bandHeight);
        idx++;
      }
      for (let i = 0; i < visitors.length; i++) {
        points[idx * 2] = visitors[i].site.baseX;
        points[idx * 2 + 1] = wrap(visitors[i].site.baseY + shiftY, bandHeight);
        idx++;
      }
      points[idx * 2] = cursor.active ? cursor.x : -9999;
      points[idx * 2 + 1] = cursor.active ? cursor.y : -9999;
    };

    const rebuildNeighborLists = () => {
      const n = totalCount();
      neighborLists = new Array(n);
      for (let i = 0; i < n; i++) neighborLists[i] = [...delaunay.neighbors(i)];
    };

    const setGlowTarget = (index, target) => {
      const g = glow.get(index) ?? { current: 0, target: 0 };
      g.target = target;
      glow.set(index, g);
    };

    const stepGlow = (dtMs) => {
      const k = 1 - Math.exp(-dtMs / GLOW_TAU_MS);
      for (const [index, g] of glow) {
        g.current += (g.target - g.current) * k;
        if (Math.abs(g.current) < 0.002 && Math.abs(g.target) < 0.002) glow.delete(index);
      }
    };

    const pulseAt = (index, now) => {
      let best = null;
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        if (p.index !== index) continue;
        const t = now - p.start;
        if (t < 0 || t > p.dur) continue;
        const a = (p.maxAlpha ?? 0.14) * Math.sin((Math.PI * t) / p.dur);
        if (!best || a > best.alpha) best = { alpha: a, color: p.color ?? "#ff48b0" };
      }
      return best ?? { alpha: 0, color: "#ff48b0" };
    };

    const pruneExpiredPulses = (now) => {
      for (let i = pulses.length - 1; i >= 0; i--) {
        if (now - pulses[i].start > pulses[i].dur) pulses.splice(i, 1);
      }
    };

    // Chaos mode (client-side simulation only): the chosen service's node "goes dark" — no
    // packet is ever routed through it while it's down. See src/chaos/chaosStore.js.
    const deadServiceIndex = () => {
      const chaos = getChaos();
      if (chaos.phase !== "running" || !chaos.serviceName) return -1;
      const i = services.findIndex((s) => s.name === chaos.serviceName);
      return i === -1 ? -1 : serviceStart() + i;
    };
    const liveNeighbors = (idx) => {
      const dead = deadServiceIndex();
      const list = neighborLists[idx] ?? [];
      return dead === -1 ? list : list.filter((j) => j !== dead);
    };

    // ───── packets: precomputed neighbour lists, interpolated along the current hop, no searches ─────
    const spawnPacketFrom = (fromIdx, color, hops) => {
      if (fromIdx === deadServiceIndex()) return;
      const options = liveNeighbors(fromIdx);
      if (packets.length >= maxPackets || !options.length) return;
      const next = options[Math.floor(Math.random() * options.length)];
      startHop(fromIdx, next, color, hops, performance.now());
      sentThisVisit++;
    };
    const startHop = (fromIdx, toIdx, color, hopsLeft, now) => {
      const fx = points[fromIdx * 2];
      const fy = points[fromIdx * 2 + 1];
      const tx = points[toIdx * 2];
      const ty = points[toIdx * 2 + 1];
      const dist = Math.hypot(tx - fx, ty - fy) || 1;
      packets.push({
        fromIdx,
        toIdx,
        fromX: fx,
        fromY: fy,
        toX: tx,
        toY: ty,
        hopStart: now,
        hopDur: (dist / PACKET_SPEED_PX_S) * 1000,
        hopsLeft,
        color,
      });
    };
    const stepPackets = (now) => {
      for (let i = packets.length - 1; i >= 0; i--) {
        const p = packets[i];
        const t = (now - p.hopStart) / p.hopDur;
        if (t < 1) continue;
        p.hopsLeft--;
        const live = liveNeighbors(p.toIdx);
        if (p.hopsLeft <= 0 || !live.length) {
          packets.splice(i, 1);
          continue;
        }
        const options = live.filter((j) => j !== p.fromIdx);
        const next = (options.length ? options : live)[Math.floor(Math.random() * (options.length || live.length))];
        startHop(p.toIdx, next, p.color, p.hopsLeft, now);
        packets.splice(i, 1);
      }
    };
    const TRICOLOUR = ["#ff9933", "#ffffff", "#138808"];
    const ambientPacketTick = (now) => {
      if (reduced() || now - lastAmbientPacketTs < AMBIENT_PACKET_INTERVAL_MS) return;
      lastAmbientPacketTs = now;
      const n = ambient.length;
      if (!n) return;
      const festival = currentFestival();
      const flag = festival?.id === "independence" || festival?.id === "republic";
      const color = flag ? TRICOLOUR[Math.floor(Math.random() * 3)] : PACKET_AMBIENT_COLOR;
      spawnPacketFrom(Math.floor(Math.random() * n), color, 3 + Math.floor(Math.random() * 4));
    };

    // ───── broadcast: BFS over the precomputed graph from the nearest site to (x,y) ─────
    const broadcastFrom = (worldX, worldY) => {
      if (!delaunay || reduced()) return { count: 0, hops: 0 };
      const start = delaunay.find(worldX, worldY);
      const now = performance.now();
      const visited = new Set([start]);
      let frontier = [start];
      let hops = 0;
      pulses.push({ index: start, start: now, dur: BROADCAST_FILL_MS });
      spawnPacketFrom(start, PACKET_BROADCAST_COLOR, BROADCAST_MAX_HOPS);
      while (frontier.length && hops < BROADCAST_MAX_HOPS) {
        hops++;
        const next = [];
        for (const i of frontier) {
          for (const nb of neighborLists[i] ?? []) {
            if (visited.has(nb)) continue;
            visited.add(nb);
            next.push(nb);
            pulses.push({ index: nb, start: now + hops * BROADCAST_HOP_MS, dur: BROADCAST_FILL_MS });
          }
        }
        frontier = next;
      }
      ensureLoop();
      return { count: visited.size, hops };
    };

    // ───── render ─────
    const draw = (now, dtMs) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const scrollY = window.scrollY;
      const shiftY = (scrollY * 0.12) % bandHeight;

      phaseClock += (dtMs / 1000) * energy;
      stepPush(dtMs / 1000);
      updatePoints(shiftY);
      if (!delaunay) delaunay = new Delaunay(points);
      else delaunay.update();
      const voronoi = delaunay.voronoi([0, 0, w, h]);
      rebuildNeighborLists();
      stepPackets(now);
      ambientPacketTick(now);

      ctx.clearRect(0, 0, w, h);

      const edges = new Path2D();
      const n = totalCount();
      for (let i = 0; i < n; i++) {
        if (i === cursorIndex() && !cursor.active) continue;
        const poly = voronoi.cellPolygon(i);
        if (!poly || !poly.length) continue;
        edges.moveTo(poly[0][0], poly[0][1]);
        for (let k = 1; k < poly.length; k++) edges.lineTo(poly[k][0], poly[k][1]);
        edges.closePath();
      }
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1;
      ctx.stroke(edges);

      if (cursor.active) {
        const ci = cursorIndex();
        const poly = voronoi.cellPolygon(ci);
        if (poly && poly.length) {
          const cursorEdge = new Path2D();
          cursorEdge.moveTo(poly[0][0], poly[0][1]);
          for (let k = 1; k < poly.length; k++) cursorEdge.lineTo(poly[k][0], poly[k][1]);
          cursorEdge.closePath();
          ctx.strokeStyle = HOVER_COLOR;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.4;
          ctx.stroke(cursorEdge);
        }
      }

      pruneExpiredPulses(now);
      for (let i = 0; i < n; i++) {
        const g = glow.get(i)?.current ?? 0;
        const p = pulseAt(i, now);
        if (g < 0.003 && p.alpha < 0.003) continue;
        const poly = voronoi.cellPolygon(i);
        if (!poly || !poly.length) continue;
        const cell = new Path2D();
        cell.moveTo(poly[0][0], poly[0][1]);
        for (let k = 1; k < poly.length; k++) cell.lineTo(poly[k][0], poly[k][1]);
        cell.closePath();
        if (p.alpha >= g) {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha;
        } else {
          ctx.fillStyle = HOVER_COLOR;
          ctx.globalAlpha = g;
        }
        ctx.fill(cell);
      }
      ctx.globalAlpha = 1;

      // visitor arrival rings: grow 0 -> ~30px, fade out, ~800ms
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        const t = (now - r.start) / 800;
        if (t >= 1) {
          rings.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(r.x, r.y + shiftY <= h ? r.y : r.y, 30 * t, 0, Math.PI * 2);
        ctx.strokeStyle = HOVER_COLOR;
        ctx.globalAlpha = 0.5 * (1 - t);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // packets: small squares travelling along their current hop
      for (const p of packets) {
        const t = clamp((now - p.hopStart) / p.hopDur, 0, 1);
        const x = p.fromX + (p.toX - p.fromX) * t;
        const y = p.fromY + (p.toY - p.fromY) * t;
        ctx.fillStyle = p.color;
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
        if (p.color === "#ffffff") {
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1;
          ctx.strokeRect(x - 1.5, y - 1.5, 3, 3);
        }
      }

      // dots: ambient (blue/pink every 4th, or tiny flickering diyas during Diwali), services
      // (status colour), visitors (plain), cursor invisible
      const festival = currentFestival();
      const diwali = festival?.id === "diwali" && !reduced();
      for (let i = 0; i < ambient.length; i++) {
        const x = points[i * 2];
        const y = points[i * 2 + 1];
        if (diwali) {
          const flicker = 0.55 + 0.35 * Math.sin(now / 220 + i * 1.7);
          ctx.fillStyle = "#e8a33d";
          ctx.globalAlpha = flicker;
          ctx.beginPath();
          ctx.arc(x, y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = i % 4 === 0 ? "#ff48b0" : "#0078bf";
          ctx.globalAlpha = 0.7;
          ctx.fillRect(x - 2, y - 2, 4, 4);
        }
      }
      ctx.globalAlpha = 1;
      const deadIdx = deadServiceIndex();
      for (let i = 0; i < services.length; i++) {
        const idx = serviceStart() + i;
        const x = points[idx * 2];
        const y = points[idx * 2 + 1];
        const svc = services[i];
        const fill = idx === deadIdx ? null : STATUS_FILL[svc.status];
        ctx.globalAlpha = 1;
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fillRect(x - 3, y - 3, 6, 6);
        } else {
          ctx.strokeStyle = ink;
          ctx.globalAlpha = 0.8;
          ctx.lineWidth = 1;
          ctx.strokeRect(x - 3, y - 3, 6, 6);
        }
      }
      for (let i = 0; i < visitors.length; i++) {
        const idx = visitorStart() + i;
        const x = points[idx * 2];
        const y = points[idx * 2 + 1];
        ctx.fillStyle = "#0078bf";
        ctx.globalAlpha = 0.7;
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;

      // kube-sim: a Kubernetes control loop I wrote in JavaScript, living in the first 5 cells —
      // never a real cluster. See src/kube/.
      drawKubeOverlay(ctx, voronoi, points, now, reduced() || touch);

      setTraffic({ inFlight: packets.length, sentThisVisit, nodes: n });
    };

    let dprSet = 1;
    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      dprSet = dpr;
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      void dprSet;
    };

    // Adaptive quality: reduce packets first; drop 60fps -> 30fps only if that isn't enough.
    const trackFrameCost = (costMs) => {
      if (touch || reduced()) return;
      frameTimesMs.push(costMs);
      if (frameTimesMs.length < 20) return;
      const avg = frameTimesMs.reduce((a, b) => a + b, 0) / frameTimesMs.length;
      frameTimesMs = [];
      if (avg <= 8) return;
      if (maxPackets > 3) {
        maxPackets = Math.max(3, maxPackets - 2);
      } else if (targetFrameMs < 1000 / 31) {
        targetFrameMs = 1000 / 30;
      }
    };

    let running = false;
    const loop = (now) => {
      const dt = now - lastFrameT;
      if (dt >= targetFrameMs) {
        lastFrameT = now;
        const scrollVelocity = Math.abs(window.scrollY - lastScrollY) / Math.max(1, now - lastScrollT);
        lastScrollY = window.scrollY;
        lastScrollT = now;
        energy = clamp(Math.max(energy, 1 + scrollVelocity * 2.2) - (energy - 1) * ENERGY_DECAY_PER_MS * dt, 1, ENERGY_MAX);
        stepGlow(dt);
        const t0 = performance.now();
        draw(now, dt);
        trackFrameCost(performance.now() - t0);
      }
      const keepGoing = !reduced() && !document.hidden;
      if (keepGoing) {
        rafId = requestAnimationFrame(loop);
      } else {
        running = false;
        rafId = 0;
      }
    };
    const ensureLoop = () => {
      if (running) return;
      running = true;
      lastFrameT = 0;
      rafId = requestAnimationFrame(loop);
    };

    resizeCanvas();
    rebuildAmbient();
    refreshServices(false);
    draw(performance.now(), 0);
    if (!reduced()) ensureLoop();

    const statusPoll = setInterval(() => refreshServices(true), SERVICE_POLL_MS);
    const unsubPresence = subscribePresence(() => {
      const total = getPresence().online.total;
      if (total === lastOnlineTotal) return;
      lastOnlineTotal = total;
      reconcileVisitors(total);
      ensureLoop();
    });

    // Chaos mode: once per run, flash the dead node's neighbours red for a moment.
    let flashedForStartedAt = null;
    const unsubChaos = subscribeChaos(() => {
      const chaos = getChaos();
      if (chaos.phase === "running" && chaos.startedAt !== flashedForStartedAt) {
        const idx = deadServiceIndex();
        if (idx !== -1) {
          flashedForStartedAt = chaos.startedAt;
          const now = performance.now();
          (neighborLists[idx] ?? []).forEach((nb) => pulses.push({ index: nb, start: now, dur: 600, color: "#e5534b", maxAlpha: 0.08 }));
        }
      }
      ensureLoop();
    });

    const t0 = setTimeout(measureContentRects, 500);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureContentRects) : null;
    ro?.observe(document.body);

    const onResize = () => {
      resizeCanvas();
      rebuildAmbient();
      refreshServices(false);
      measureContentRects();
      draw(performance.now(), 0);
    };
    let scrollEndTimer = null;
    const onScroll = () => {
      ensureLoop();
      addActivityLoad(3);
      clearTimeout(scrollEndTimer);
      scrollEndTimer = setTimeout(measureContentRects, 200);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });

    const hoveredServiceAt = (clientX, clientY) => {
      for (let i = 0; i < services.length; i++) {
        const idx = serviceStart() + i;
        const dx = points[idx * 2] - clientX;
        const dy = points[idx * 2 + 1] - clientY;
        if (Math.hypot(dx, dy) <= SERVICE_HIT_RADIUS) return { service: services[i], x: points[idx * 2], y: points[idx * 2 + 1] };
      }
      return null;
    };

    const showTooltip = (hit) => {
      const el = tooltipRef.current;
      if (!el) return;
      if (!hit) {
        el.style.display = "none";
        return;
      }
      if (hit.pod) {
        el.textContent = `${hit.pod.name} \u00b7 ${hit.pod.phase} \u00b7 ${hit.pod.node ?? "unscheduled"}`;
      } else {
        const ms = hit.service.latencyMs === null ? "no answer" : `${hit.service.latencyMs} ms`;
        el.textContent = `${hit.service.name} \u00b7 ${hit.service.status} \u00b7 ${ms}`;
      }
      el.style.left = `${hit.x + 10}px`;
      el.style.top = `${hit.y - 24}px`;
      el.style.display = "block";
    };

    const onMove = (e) => {
      if (touch) return;
      const worldY = e.clientY + window.scrollY;
      if (isOverContent(e.clientX, worldY)) {
        if (cursor.active) {
          cursor.active = false;
          setGlowTarget(cursorIndex(), 0);
        }
        showTooltip(null);
        return;
      }
      cursor.x = e.clientX;
      cursor.y = e.clientY;
      cursor.active = true;
      showTooltip(hoveredServiceAt(e.clientX, e.clientY) ?? hitTestPod(e.clientX, e.clientY));

      if (delaunay) {
        const ci = cursorIndex();
        setGlowTarget(ci, 0.12);
        const hop1 = neighborLists[ci] ?? [];
        const hop1Set = new Set(hop1);
        hop1.forEach((i) => setGlowTarget(i, 0.06));
        const hop2 = new Set();
        hop1.forEach((i) => (neighborLists[i] ?? []).forEach((j) => j !== ci && !hop1Set.has(j) && hop2.add(j)));
        hop2.forEach((i) => setGlowTarget(i, 0.03));
        for (const [index, g] of glow) {
          if (index === ci || hop1Set.has(index) || hop2.has(index)) continue;
          g.target = 0;
        }
      }
      ensureLoop();
    };
    if (!touch) window.addEventListener("pointermove", onMove, { passive: true });

    const onLeave = () => {
      if (cursor.active) {
        cursor.active = false;
        setGlowTarget(cursorIndex(), 0);
        for (const [, g] of glow) g.target = 0;
      }
      showTooltip(null);
      ensureLoop();
    };
    window.addEventListener("pointerleave", onLeave);

    const onClick = (e) => {
      const worldY = e.clientY + window.scrollY;
      if (isOverContent(e.clientX, worldY)) return;
      addActivityLoad(8);
      const now = performance.now();
      if (now - lastClickTs < BROADCAST_GAP_MS) return;
      lastClickTs = now;

      const hit = hoveredServiceAt(e.clientX, e.clientY);
      if (hit) {
        window.dispatchEvent(new CustomEvent(MESH_SCROLL_TO_SERVICE_EVENT, { detail: { name: hit.service.name } }));
        return;
      }
      if (currentFestival()?.id === "holi" && !reduced() && delaunay) {
        const HOLI_COLORS = ["#ff48b0", "#3e8e7e", "#e8a33d", "#0078bf"];
        const centre = delaunay.find(e.clientX, worldY);
        const cells = new Set([centre, ...(neighborLists[centre] ?? [])]);
        const nowP = performance.now();
        cells.forEach((idx) => pulses.push({ index: idx, start: nowP, dur: 3000, color: HOLI_COLORS[Math.floor(Math.random() * HOLI_COLORS.length)], maxAlpha: 0.22 }));
        ensureLoop();
        return;
      }
      broadcastFrom(e.clientX, worldY);
    };
    window.addEventListener("click", onClick);

    const onBroadcastCmd = () => {
      const now = performance.now();
      if (now - lastBroadcastTs < BROADCAST_GAP_MS) {
        window.dispatchEvent(new CustomEvent(MESH_BROADCAST_RESULT_EVENT, { detail: { count: 0, hops: 0, throttled: true } }));
        return;
      }
      lastBroadcastTs = now;
      const worldX = window.innerWidth / 2;
      const worldY = window.innerHeight / 2 + window.scrollY;
      const result = broadcastFrom(worldX, worldY);
      window.dispatchEvent(new CustomEvent(MESH_BROADCAST_RESULT_EVENT, { detail: result }));
    };
    window.addEventListener(MESH_BROADCAST_EVENT, onBroadcastCmd);

    const onReseed = (e) => {
      seed = e.detail?.seed === "deploy" ? seedFromCommit() : e.detail?.seed;
      canvas.style.transition = "opacity 200ms ease";
      canvas.style.opacity = "0";
      setTimeout(() => {
        rebuildAmbient();
        refreshServices(false);
        draw(performance.now(), 0);
        canvas.style.opacity = "1";
      }, 200);
    };
    window.addEventListener(REESEED_EVENT, onReseed);

    const onVisibility = () => {
      if (!document.hidden) ensureLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearTimeout(t0);
      clearTimeout(scrollEndTimer);
      clearInterval(statusPoll);
      unsubPresence();
      unsubChaos();
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("click", onClick);
      window.removeEventListener(MESH_BROADCAST_EVENT, onBroadcastCmd);
      window.removeEventListener(REESEED_EVENT, onReseed);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="mesh-bg" aria-hidden="true" />
      <div ref={tooltipRef} className="mesh-tooltip" aria-hidden="true" style={{ display: "none" }} />
      <p className="vh">The background is a network of connected points. Move the cursor over empty space to light up nearby nodes; click to send a packet across the graph.</p>
    </>
  );
};

export default MeshBackground;
