import { useEffect, useRef } from "react";
import { Delaunay } from "d3-delaunay";
import { BUILD } from "../lib/deploy";
import { loadStatus } from "../lib/status";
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
// canvas (negative z-index, see index.css), DPR capped at 1.5. Sites drift very slowly; the
// cursor joins the mesh as an extra site over empty background and lights its neighbourhood;
// a click sends a breadth-first "packet" across the graph; a handful of sites are real services
// from /api/status. Edges are one batched Path2D per frame; fills only for lit cells.
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = () => "ontouchstart" in window || navigator.maxTouchPoints > 0;
const wrap = (y, band) => ((y % band) + band) % band;

const FRAME_MS = 1000 / 30;
const BROADCAST_MAX_HOPS = 6;
const BROADCAST_HOP_MS = 70;
const BROADCAST_FILL_MS = 400;
const BROADCAST_GAP_MS = 1000;
const SERVICE_HIT_RADIUS = 14;
const GLOW_TAU_MS = 90; // ~250ms to settle (≈3τ)

const STATUS_FILL = { up: "#5fb49c", degraded: "#e8a33d" };
const HOVER_COLOR = "#D4892A";

// "Is this empty background?" has to mean "is the mesh actually visible here" — not "is this
// inside a <section>". A section, nav bar or footer is mostly bare layout space with no
// background of its own; only its actual cards/devices (and anything interactive) block the
// cursor. Checked generically (computed background opacity), not a hand-maintained class list,
// so it can't drift out of sync with the CSS the way a fixed selector did.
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
    let points = new Float64Array(0);
    let delaunay = null;
    let bandHeight = window.innerHeight;
    const cursor = { x: -9999, y: -9999, active: false };
    const glow = new Map(); // index -> { current, target }
    const pulses = []; // { index, start, dur }
    const contentRects = { current: [] };
    let lastFrameT = 0;
    let rafId = 0;
    let lastClickTs = 0;
    let lastBroadcastTs = 0;

    const ambientCount = () => ambient.length;
    const serviceStart = () => ambient.length;
    const cursorIndex = () => ambient.length + services.length;
    const totalCount = () => ambient.length + services.length + 1;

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

    const refreshServices = () => {
      loadStatus()
        .then((list) => placeServices(list))
        .catch(() => {});
    };

    // ───── content rects, so "is this empty background" is pure arithmetic per move ─────
    // Runs only on mount, resize and scroll-end (never per-frame): walks every element once,
    // keeping only the ones that actually paint something solid (or are interactive).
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

    // ───── per-frame point positions (ambient drift + parallax wrap; services static but wrapped) ─────
    const updatePoints = (tSec, shiftY) => {
      const drift = !reduced();
      let idx = 0;
      for (let i = 0; i < ambient.length; i++) {
        const p = siteAt(ambient[i], tSec, drift);
        points[idx * 2] = p.x;
        points[idx * 2 + 1] = wrap(p.y + shiftY, bandHeight);
        idx++;
      }
      for (let i = 0; i < services.length; i++) {
        const s = services[i].site;
        points[idx * 2] = s.baseX;
        points[idx * 2 + 1] = wrap(s.baseY + shiftY, bandHeight);
        idx++;
      }
      points[idx * 2] = cursor.active ? cursor.x : -9999;
      points[idx * 2 + 1] = cursor.active ? cursor.y : -9999;
    };

    const neighborsOf = (i) => {
      const out = [];
      for (const n of delaunay.neighbors(i)) out.push(n);
      return out;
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

    const pulseAlphaAt = (index, now) => {
      let best = 0;
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        if (p.index !== index) continue;
        const t = now - p.start;
        if (t < 0 || t > p.dur) continue;
        best = Math.max(best, 0.14 * Math.sin((Math.PI * t) / p.dur));
      }
      return best;
    };

    const pruneExpiredPulses = (now) => {
      for (let i = pulses.length - 1; i >= 0; i--) {
        if (now - pulses[i].start > pulses[i].dur) pulses.splice(i, 1);
      }
    };

    // ───── broadcast: BFS over the Delaunay graph from the nearest site to (x,y) ─────
    const broadcastFrom = (worldX, worldY) => {
      if (!delaunay || reduced()) return { count: 0, hops: 0 };
      const start = delaunay.find(worldX, worldY);
      const now = performance.now();
      const visited = new Set([start]);
      let frontier = [start];
      let hops = 0;
      pulses.push({ index: start, start: now, dur: BROADCAST_FILL_MS });
      while (frontier.length && hops < BROADCAST_MAX_HOPS) {
        hops++;
        const next = [];
        for (const i of frontier) {
          for (const n of neighborsOf(i)) {
            if (visited.has(n)) continue;
            visited.add(n);
            next.push(n);
            pulses.push({ index: n, start: now + hops * BROADCAST_HOP_MS, dur: BROADCAST_FILL_MS });
          }
        }
        frontier = next;
      }
      ensureLoop();
      return { count: visited.size, hops };
    };

    // ───── render ─────
    const draw = (now) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const scrollY = window.scrollY;
      const shiftY = (scrollY * 0.12) % bandHeight;
      const tSec = now / 1000;

      updatePoints(tSec, shiftY);
      if (!delaunay) delaunay = new Delaunay(points);
      else delaunay.update();
      const voronoi = delaunay.voronoi([0, 0, w, h]);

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

      // the cursor cell's own edges get a highlight on top of the ordinary ink ones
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

      // fills: cursor glow (amber) and broadcast pulses (pink), whichever is stronger per cell
      pruneExpiredPulses(now);
      for (let i = 0; i < n; i++) {
        const g = glow.get(i)?.current ?? 0;
        const p = pulseAlphaAt(i, now);
        if (g < 0.003 && p < 0.003) continue;
        const poly = voronoi.cellPolygon(i);
        if (!poly || !poly.length) continue;
        const cell = new Path2D();
        cell.moveTo(poly[0][0], poly[0][1]);
        for (let k = 1; k < poly.length; k++) cell.lineTo(poly[k][0], poly[k][1]);
        cell.closePath();
        if (p >= g) {
          ctx.fillStyle = "#ff48b0";
          ctx.globalAlpha = p;
        } else {
          ctx.fillStyle = HOVER_COLOR;
          ctx.globalAlpha = g;
        }
        ctx.fill(cell);
      }
      ctx.globalAlpha = 1;

      // dots: ambient (blue/pink every 4th), services (status colour, bigger), cursor is invisible
      for (let i = 0; i < ambient.length; i++) {
        const x = points[i * 2];
        const y = points[i * 2 + 1];
        ctx.fillStyle = i % 4 === 0 ? "#ff48b0" : "#0078bf";
        ctx.globalAlpha = 0.7;
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
      for (let i = 0; i < services.length; i++) {
        const idx = serviceStart() + i;
        const x = points[idx * 2];
        const y = points[idx * 2 + 1];
        const svc = services[i];
        const fill = STATUS_FILL[svc.status];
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
      ctx.globalAlpha = 1;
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

    let running = false;
    const loop = (now) => {
      if (now - lastFrameT >= FRAME_MS) {
        lastFrameT = now;
        stepGlow(FRAME_MS);
        draw(now);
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
      rafId = requestAnimationFrame(loop);
    };

    resizeCanvas();
    rebuildAmbient();
    refreshServices();
    draw(performance.now());
    if (!reduced()) ensureLoop();

    const t0 = setTimeout(measureContentRects, 500);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureContentRects) : null;
    ro?.observe(document.body);

    const onResize = () => {
      resizeCanvas();
      rebuildAmbient();
      refreshServices();
      measureContentRects();
      draw(performance.now());
    };
    let scrollEndTimer = null;
    const onScroll = () => {
      if (!running) draw(performance.now());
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
      const ms = hit.service.latencyMs === null ? "no answer" : `${hit.service.latencyMs} ms`;
      el.textContent = `${hit.service.name} · ${hit.service.status} · ${ms}`;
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
      showTooltip(hoveredServiceAt(e.clientX, e.clientY));

      if (delaunay) {
        const ci = cursorIndex();
        setGlowTarget(ci, 0.12);
        const hop1 = neighborsOf(ci);
        const hop1Set = new Set(hop1);
        hop1.forEach((i) => setGlowTarget(i, 0.06));
        const hop2 = new Set();
        hop1.forEach((i) => neighborsOf(i).forEach((j) => j !== ci && !hop1Set.has(j) && hop2.add(j)));
        hop2.forEach((i) => setGlowTarget(i, 0.03));
        // fade out anything that was lit but is no longer in range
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
      const now = performance.now();
      if (now - lastClickTs < BROADCAST_GAP_MS) return;
      lastClickTs = now;

      const hit = hoveredServiceAt(e.clientX, e.clientY);
      if (hit) {
        window.dispatchEvent(new CustomEvent(MESH_SCROLL_TO_SERVICE_EVENT, { detail: { name: hit.service.name } }));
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
        refreshServices();
        draw(performance.now());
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
