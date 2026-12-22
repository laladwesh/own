import { useEffect, useRef } from "react";
import { BUILD } from "../lib/deploy";
import { createTruchetField, drawTile, hashOf } from "./truchet";
import { REESEED_EVENT } from "./reseedBus";

// The page's background: generative Truchet tiles, seeded by the latest commit (same commit =
// same artwork, every deploy = a new one). One canvas, viewport-sized and DPR-aware, redrawing
// only the tiles currently in view (+ a small buffer). Motion is a single rAF loop that only
// runs while a tile is actually turning; otherwise this is a static image and idle CPU is ~0.
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = () => window.innerWidth < 768;

const BUFFER_TILES = 2;
const MOTION_INTERVAL_MS = 3000;
const MOTION_DURATION_MS = 900;
const CURSOR_RADIUS = 120;
const CURSOR_TURN_DURATION_MS = 700;
const CURSOR_GLOBAL_GAP_MS = 120;
const CURSOR_TILE_COOLDOWN_MS = 1500;
const CLICK_RADIUS = 160;
const CLICK_GLOBAL_GAP_MS = 1000;
const CLICK_RIPPLE_SPREAD_MS = 400;

const isContentHit = (el) =>
  !!el?.closest(
    'section, footer, nav, button, a, input, textarea, select, [role="button"], .fs-window, .sheet-paper, .cs-card, .pass, .ds, .term-wrap, .daemon-bubble, .guide'
  );

const seedFromCommit = () => hashOf(BUILD.sha || "dev");

const TruchetBackground = () => {
  const canvasRef = useRef(null);
  const fieldRef = useRef(null);
  const rafRef = useRef(0);
  const drawScheduled = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    fieldRef.current = createTruchetField(seedFromCommit());

    const size = () => (isMobile() ? 36 : 48);
    const stroke = () => (isMobile() ? 5 : 6);

    const resizeCanvas = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      drawScheduled.current = false;
      const field = fieldRef.current;
      const S = size();
      const w = window.innerWidth;
      const h = window.innerHeight;
      const scrollY = window.scrollY;
      ctx.clearRect(0, 0, w, h);

      const gxStart = -BUFFER_TILES;
      const gxEnd = Math.ceil(w / S) + BUFFER_TILES;
      const gyStart = Math.floor(scrollY / S) - BUFFER_TILES;
      const gyEnd = Math.ceil((scrollY + h) / S) + BUFFER_TILES;
      const now = performance.now();

      const passes = [
        { dx: 0, dy: 0, color: "#0078bf", alpha: 0.22, comp: "source-over" },
        { dx: 1.5, dy: 1.5, color: "#ff48b0", alpha: 0.12, comp: "multiply" },
      ];

      for (const pass of passes) {
        ctx.globalCompositeOperation = pass.comp;
        ctx.globalAlpha = pass.alpha;
        ctx.strokeStyle = pass.color;
        ctx.lineWidth = stroke();
        ctx.lineCap = "round";
        for (let gy = gyStart; gy < gyEnd; gy++) {
          for (let gx = gxStart; gx < gxEnd; gx++) {
            const angle = field.currentAngle(gx, gy, now);
            drawTile(ctx, gx * S + pass.dx, gy * S - scrollY + pass.dy, S, angle);
          }
        }
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    };

    const requestDraw = () => {
      if (drawScheduled.current) return;
      drawScheduled.current = true;
      requestAnimationFrame(draw);
    };

    const ensureLoop = () => {
      if (rafRef.current) return;
      const step = () => {
        const now = performance.now();
        const still = fieldRef.current.tick(now);
        draw();
        if (still) rafRef.current = requestAnimationFrame(step);
        else rafRef.current = 0;
      };
      rafRef.current = requestAnimationFrame(step);
    };

    resizeCanvas();
    draw();

    window.addEventListener("resize", () => {
      resizeCanvas();
      requestDraw();
    });
    window.addEventListener("scroll", requestDraw, { passive: true });

    // ───── the slow timer: one random visible tile turns, every ~3s ─────
    let motionTimer = null;
    const scheduleMotion = () => {
      if (reduced()) return;
      motionTimer = setTimeout(() => {
        if (!document.hidden) {
          const S = size();
          const w = window.innerWidth;
          const h = window.innerHeight;
          const scrollY = window.scrollY;
          const gx = Math.floor(Math.random() * Math.ceil(w / S));
          const gy = Math.floor(scrollY / S) + Math.floor(Math.random() * Math.ceil(h / S));
          fieldRef.current.startTurn(gx, gy, performance.now(), { duration: MOTION_DURATION_MS });
          ensureLoop();
        }
        scheduleMotion();
      }, MOTION_INTERVAL_MS);
    };
    scheduleMotion();

    // ───── cursor: tiles near the pointer, over empty background, re-route ─────
    const onMove = (e) => {
      if (reduced()) return;
      if (isContentHit(e.target)) return;
      const now = performance.now();
      const field = fieldRef.current;
      if (!field.canTurnNear(now, CURSOR_GLOBAL_GAP_MS)) return;
      const S = size();
      const worldX = e.clientX;
      const worldY = e.clientY + window.scrollY;
      const gx0 = Math.floor(worldX / S);
      const gy0 = Math.floor(worldY / S);
      const reach = Math.ceil(CURSOR_RADIUS / S);
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const gx = gx0 + dx;
          const gy = gy0 + dy;
          const tileCx = gx * S + S / 2;
          const tileCy = gy * S + S / 2;
          const dist = Math.hypot(tileCx - worldX, tileCy - worldY);
          if (dist > CURSOR_RADIUS) continue;
          if (field.coolingDown(gx, gy, now, CURSOR_TILE_COOLDOWN_MS)) continue;
          field.startTurn(gx, gy, now, { duration: CURSOR_TURN_DURATION_MS });
          field.noteTurned(gx, gy, now);
          field.noteGlobalTurn(now);
          ensureLoop();
          return; // at most one tile per call, calls are already throttled to ~120ms apart
        }
      }
    };
    window.addEventListener("mousemove", onMove);

    // ───── click: a ripple of nearby tiles, staggered by distance ─────
    let lastClick = 0;
    const onClick = (e) => {
      if (isContentHit(e.target)) return;
      const now = performance.now();
      if (now - lastClick < CLICK_GLOBAL_GAP_MS) return;
      lastClick = now;
      const S = size();
      const worldX = e.clientX;
      const worldY = e.clientY + window.scrollY;
      const gx0 = Math.floor(worldX / S);
      const gy0 = Math.floor(worldY / S);
      const reach = Math.ceil(CLICK_RADIUS / S);
      const field = fieldRef.current;
      const dur = reduced() ? 0 : CURSOR_TURN_DURATION_MS;
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const gx = gx0 + dx;
          const gy = gy0 + dy;
          const tileCx = gx * S + S / 2;
          const tileCy = gy * S + S / 2;
          const dist = Math.hypot(tileCx - worldX, tileCy - worldY);
          if (dist > CLICK_RADIUS) continue;
          const delay = reduced() ? 0 : (dist / CLICK_RADIUS) * CLICK_RIPPLE_SPREAD_MS;
          field.startTurn(gx, gy, now, { duration: dur || 1, delay });
        }
      }
      ensureLoop();
    };
    window.addEventListener("click", onClick);

    // ───── reseed (from the `reseed` terminal command): cross-fade to a new pattern ─────
    const onReseed = (e) => {
      const newSeed = e.detail?.seed === "deploy" ? seedFromCommit() : e.detail?.seed;
      canvas.style.transition = "opacity 200ms ease";
      canvas.style.opacity = "0";
      setTimeout(() => {
        fieldRef.current = createTruchetField(newSeed);
        draw();
        canvas.style.opacity = "1";
      }, 200);
    };
    window.addEventListener(REESEED_EVENT, onReseed);

    const onVisibility = () => {
      if (!document.hidden) ensureLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearTimeout(motionTimer);
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("scroll", requestDraw);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("click", onClick);
      window.removeEventListener(REESEED_EVENT, onReseed);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="truchet-bg" aria-hidden="true" />;
};

export default TruchetBackground;
