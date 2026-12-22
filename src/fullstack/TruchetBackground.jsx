import { useEffect, useRef } from "react";
import { BUILD } from "../lib/deploy";
import { createTruchetField, bakeSprites, drawTileLive, hashOf } from "./truchet";
import { REESEED_EVENT } from "./reseedBus";

// The page's background: generative Truchet tiles, seeded by the latest commit. One
// viewport-sized canvas, negative z-index (behind everything, see index.css), DPR capped at
// 1.5. Resting tiles are blitted from two pre-baked sprites (0°/90°), cached in 1024px-tall
// "chunk" canvases that are built lazily and reused — ordinary scrolling is just 1-2 drawImage
// calls, never a per-tile redraw. Only the handful of tiles actually mid-turn are drawn live.
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = () => "ontouchstart" in window || navigator.maxTouchPoints > 0;
const isMobile = () => window.innerWidth < 768;

const CHUNK_H = 1024;
const MOTION_INTERVAL_MS = 3000;
const MOTION_DURATION_MS = 900;
const CURSOR_RADIUS = 140;
const CURSOR_TURN_DURATION_MS = 380;
const CURSOR_GLOBAL_GAP_MS = 50;
const CURSOR_TILE_COOLDOWN_MS = 800;
const CLICK_RADIUS = 180;
const CLICK_GLOBAL_GAP_MS = 1000;
const CLICK_RIPPLE_MS_PER_PX = 35 / 20; // ~35ms per tile-ish step of distance

const CONTENT_SELECTOR =
  'section, footer, nav, .fs-window, .sheet-paper, .cs-card, .pass, .ds, button, a, input, textarea, select, [role="button"], .term-wrap, .daemon-bubble, .guide';

const seedFromCommit = () => hashOf(BUILD.sha || "dev");

const TruchetBackground = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const fieldRef = { current: createTruchetField(seedFromCommit()) };
    const spritesRef = { current: null };
    const chunksRef = { current: new Map() };
    const contentRectsRef = { current: [] };
    const dprRef = { current: 1 };
    const sizeRef = { current: isMobile() ? 36 : 48 };
    const strokeRef = { current: isMobile() ? 5 : 6 };
    const widthTilesRef = { current: 0 };
    let rafId = 0;

    const rebuildSprites = () => {
      spritesRef.current = bakeSprites(sizeRef.current, strokeRef.current);
      chunksRef.current.clear();
    };

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      dprRef.current = dpr;
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const newSize = isMobile() ? 36 : 48;
      const newStroke = isMobile() ? 5 : 6;
      const sizeChanged = newSize !== sizeRef.current;
      sizeRef.current = newSize;
      strokeRef.current = newStroke;
      widthTilesRef.current = Math.ceil(window.innerWidth / newSize) + 2;
      if (sizeChanged || !spritesRef.current) rebuildSprites();
      else chunksRef.current.clear(); // width likely changed too
    };

    // ───── chunk cache: lazily-built 1024px-tall bands of resting tiles ─────
    const buildChunk = (ci) => {
      const S = sizeRef.current;
      const sprites = spritesRef.current;
      const widthTiles = widthTilesRef.current;
      const tilesPerChunk = Math.ceil(CHUNK_H / S) + 1;
      const gyBase = Math.floor((ci * CHUNK_H) / S);
      const c = document.createElement("canvas");
      c.width = widthTiles * S;
      c.height = tilesPerChunk * S;
      const cctx = c.getContext("2d");
      for (let row = 0; row < tilesPerChunk; row++) {
        const gy = gyBase + row;
        for (let gx = 0; gx < widthTiles; gx++) {
          const angle = fieldRef.current.restingAngle(gx, gy);
          const sprite = angle === 0 ? sprites.sprite0 : sprites.sprite90;
          cctx.drawImage(sprite, gx * S - sprites.pad, row * S - sprites.pad);
        }
      }
      const chunk = { canvas: c, gyBase, tilesPerChunk };
      chunksRef.current.set(ci, chunk);
      return chunk;
    };
    const getChunk = (ci) => chunksRef.current.get(ci) ?? buildChunk(ci);
    const invalidateChunksFor = (gy) => {
      const S = sizeRef.current;
      for (const [ci, chunk] of chunksRef.current) {
        if (gy >= chunk.gyBase && gy < chunk.gyBase + chunk.tilesPerChunk) chunksRef.current.delete(ci);
      }
      void S;
    };

    // ───── draw: blit the 1-2 visible chunks, then any live-animating tiles on top ─────
    const draw = () => {
      const S = sizeRef.current;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const scrollY = window.scrollY;
      ctx.clearRect(0, 0, w, h);

      const topChunk = Math.floor(scrollY / CHUNK_H);
      const bottomChunk = Math.floor((scrollY + h) / CHUNK_H);
      for (let ci = topChunk; ci <= bottomChunk; ci++) {
        const chunk = getChunk(ci);
        ctx.drawImage(chunk.canvas, 0, chunk.gyBase * S - scrollY);
      }

      const now = performance.now();
      for (const [, anim] of fieldRef.current.animatingTiles()) {
        const angle = fieldRef.current.currentAngle(anim.gx, anim.gy, now);
        const px = anim.gx * S;
        const py = anim.gy * S - scrollY;
        ctx.clearRect(px - 4, py - 4, S + 8, S + 8);
        drawTileLive(ctx, px, py, S, strokeRef.current, angle);
      }
    };

    let drawScheduled = false;
    const requestDraw = () => {
      if (drawScheduled) return;
      drawScheduled = true;
      requestAnimationFrame(() => {
        drawScheduled = false;
        draw();
      });
    };

    const ensureLoop = () => {
      if (rafId) return;
      const step = () => {
        const now = performance.now();
        const { finished, stillRunning } = fieldRef.current.tick(now);
        finished.forEach(({ gy }) => invalidateChunksFor(gy));
        draw();
        rafId = stillRunning ? requestAnimationFrame(step) : 0;
      };
      rafId = requestAnimationFrame(step);
    };

    // ───── cached content rects, so "is this empty background?" is pure arithmetic ─────
    const measureContentRects = () => {
      const rects = [];
      document.querySelectorAll(CONTENT_SELECTOR).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        rects.push({ top: r.top + window.scrollY, bottom: r.bottom + window.scrollY, left: r.left, right: r.right });
      });
      contentRectsRef.current = rects;
    };
    const isOverContent = (clientX, worldY) => {
      const rects = contentRectsRef.current;
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (clientX >= r.left && clientX <= r.right && worldY >= r.top && worldY <= r.bottom) return true;
      }
      return false;
    };

    resizeCanvas();
    draw();
    const t0 = setTimeout(measureContentRects, 500);

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureContentRects) : null;
    ro?.observe(document.body);

    let scrollEndTimer = null;
    const onScroll = () => {
      requestDraw();
      clearTimeout(scrollEndTimer);
      scrollEndTimer = setTimeout(measureContentRects, 200);
    };
    const onResize = () => {
      resizeCanvas();
      requestDraw();
      measureContentRects();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    // ───── the slow ambient timer: one random visible tile turns, every ~3s ─────
    let motionTimer = null;
    const touch = isTouch();
    const scheduleMotion = () => {
      if (reduced() || touch) return;
      motionTimer = setTimeout(() => {
        if (!document.hidden) {
          const S = sizeRef.current;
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
      if (reduced() || touch) return;
      const worldY = e.clientY + window.scrollY;
      if (isOverContent(e.clientX, worldY)) return;
      const now = performance.now();
      const field = fieldRef.current;
      if (!field.canTurnNear(now, CURSOR_GLOBAL_GAP_MS)) return;
      const S = sizeRef.current;
      const gx0 = Math.floor(e.clientX / S);
      const gy0 = Math.floor(worldY / S);
      const reach = Math.ceil(CURSOR_RADIUS / S);
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const gx = gx0 + dx;
          const gy = gy0 + dy;
          const dist = Math.hypot(gx * S + S / 2 - e.clientX, gy * S + S / 2 - worldY);
          if (dist > CURSOR_RADIUS) continue;
          if (field.coolingDown(gx, gy, now, CURSOR_TILE_COOLDOWN_MS)) continue;
          field.startTurn(gx, gy, now, { duration: CURSOR_TURN_DURATION_MS });
          field.noteTurned(gx, gy, now);
          field.noteGlobalTurn(now);
          ensureLoop();
          return;
        }
      }
    };
    if (!touch) window.addEventListener("pointermove", onMove, { passive: true });

    // ───── click/tap: a ripple of nearby tiles, staggered by distance ─────
    let lastClick = 0;
    const onClick = (e) => {
      if (reduced()) return;
      if (isOverContent(e.clientX, e.clientY + window.scrollY)) return;
      const now = performance.now();
      if (now - lastClick < CLICK_GLOBAL_GAP_MS) return;
      lastClick = now;
      const S = sizeRef.current;
      const worldY = e.clientY + window.scrollY;
      const gx0 = Math.floor(e.clientX / S);
      const gy0 = Math.floor(worldY / S);
      const reach = Math.ceil(CLICK_RADIUS / S);
      const field = fieldRef.current;
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const gx = gx0 + dx;
          const gy = gy0 + dy;
          const dist = Math.hypot(gx * S + S / 2 - e.clientX, gy * S + S / 2 - worldY);
          if (dist > CLICK_RADIUS) continue;
          field.startTurn(gx, gy, now, { duration: CURSOR_TURN_DURATION_MS, delay: dist * CLICK_RIPPLE_MS_PER_PX });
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
        chunksRef.current.clear();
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
      clearTimeout(t0);
      clearTimeout(motionTimer);
      clearTimeout(scrollEndTimer);
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("click", onClick);
      window.removeEventListener(REESEED_EVENT, onReseed);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="truchet-bg" aria-hidden="true" />;
};

export default TruchetBackground;
