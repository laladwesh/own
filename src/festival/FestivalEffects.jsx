import { useEffect, useRef } from "react";
import { currentFestival, subscribeFestivalFlags } from "./festivalStore";
import { nowIST } from "../constants/festivals";

// Two of the five festival decorations live here, on their own small canvas (the other three —
// Diwali diyas, Holi splashes, Independence/Republic packet colours — are small conditional
// tweaks inside MeshBackground.jsx and Footer.jsx, since they're about the mesh's own sites):
// Christmas snow (falls, piles up on sheet/device top edges) and New Year fireworks (10s at
// midnight IST). One rAF loop, running only while something is actually on screen.
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = () => window.innerWidth < 768;
const LEDGE_SELECTOR = ".term-window, .cs-card, .pass, .sheet-paper, .fs-window, .nav-styles";

const FestivalEffects = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let flakes = [];
    let ledges = [];
    let fireworks = [];
    let rafId = 0;
    let lastT = 0;
    let lastFireworkSpawn = 0;
    let fireworksUntil = 0;
    let lastFestivalId = undefined;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const measureLedges = () => {
      ledges = [...document.querySelectorAll(LEDGE_SELECTOR)]
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, pile: 0 };
        })
        .filter((l) => l.top > 0 && l.top < window.innerHeight && l.right > l.left);
    };

    const maxFlakes = () => (isMobile() ? 30 : 60);
    const spawnFlake = () => {
      if (flakes.length >= maxFlakes()) return;
      flakes.push({
        x: Math.random() * window.innerWidth,
        y: -5,
        size: 2 + Math.random() * 2,
        speed: 12 + Math.random() * 16,
        sway: Math.random() * 2 - 1,
        phase: Math.random() * Math.PI * 2,
      });
    };

    const FIREWORK_COLORS = ["#D4892A", "#3E8E7E", "#FF48B0"];
    const spawnFirework = () => {
      const cx = window.innerWidth * (0.15 + Math.random() * 0.7);
      const cy = window.innerHeight * (0.1 + Math.random() * 0.35);
      const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
      const n = isMobile() ? 10 : 18;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        const speed = 60 + Math.random() * 50;
        fireworks.push({ x: cx, y: cy, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 0, maxLife: 900 + Math.random() * 400, color });
      }
    };

    const draw = (now, dt) => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const festival = currentFestival();
      const snowing = festival?.id === "christmas" && !reduced();
      const fireworking = now < fireworksUntil && !reduced();

      if (snowing) {
        if (Math.random() < 0.6) spawnFlake();
        for (let i = flakes.length - 1; i >= 0; i--) {
          const f = flakes[i];
          f.y += (f.speed * dt) / 1000;
          f.x += (Math.sin(now / 1000 + f.phase) * f.sway * dt) / 60;
          let landed = false;
          for (const l of ledges) {
            if (f.x >= l.left && f.x <= l.right && f.y + f.size >= l.top && l.pile < 3) {
              l.pile = Math.min(3, l.pile + 0.4);
              landed = true;
              break;
            }
          }
          if (landed || f.y > window.innerHeight + 10) {
            flakes.splice(i, 1);
            continue;
          }
          ctx.fillStyle = "#F6F3EC";
          ctx.strokeStyle = "#1A1A1A";
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.9;
          ctx.fillRect(f.x, f.y, f.size, f.size);
          ctx.strokeRect(f.x, f.y, f.size, f.size);
        }
        ctx.globalAlpha = 1;
        for (const l of ledges) {
          if (l.pile <= 0.3) continue;
          ctx.fillStyle = "#F6F3EC";
          ctx.fillRect(l.left, l.top - l.pile, l.right - l.left, l.pile);
          ctx.strokeStyle = "#1A1A1A";
          ctx.lineWidth = 1;
          ctx.strokeRect(l.left, l.top - l.pile, l.right - l.left, 1);
        }
      }

      if (fireworking) {
        if (now - lastFireworkSpawn > 600) {
          spawnFirework();
          lastFireworkSpawn = now;
        }
        for (let i = fireworks.length - 1; i >= 0; i--) {
          const p = fireworks[i];
          p.life += dt;
          if (p.life > p.maxLife) {
            fireworks.splice(i, 1);
            continue;
          }
          p.x += (p.vx * dt) / 1000;
          p.y += (p.vy * dt) / 1000 + (20 * p.life) / 1000;
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
          ctx.fillRect(p.x, p.y, 3, 3);
        }
        ctx.globalAlpha = 1;
      }

      return snowing || fireworking || flakes.length > 0 || fireworks.length > 0;
    };

    const loop = (now) => {
      const dt = Math.min(50, now - (lastT || now));
      lastT = now;
      const stillGoing = draw(now, dt);
      if (stillGoing && !document.hidden) rafId = requestAnimationFrame(loop);
      else rafId = 0;
    };
    const ensureLoop = () => {
      if (rafId) return;
      lastT = 0;
      rafId = requestAnimationFrame(loop);
    };

    resize();
    const t0 = setTimeout(measureLedges, 500);
    window.addEventListener("resize", resize);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureLedges) : null;
    ro?.observe(document.body);

    // New Year fireworks: the real 10s window right at midnight IST, or once immediately when
    // previewed. Checked every couple of seconds — fine for a decorative effect.
    const checkTiming = () => {
      const festival = currentFestival();
      if (festival?.id !== lastFestivalId) {
        lastFestivalId = festival?.id ?? null;
        if (festival?.previewing && festival.id === "newyear") fireworksUntil = performance.now() + 10_000;
      }
      if (festival?.id === "newyear" && !festival.previewing) {
        const ist = nowIST();
        if (ist.getMonth() === 0 && ist.getDate() === 1 && ist.getHours() === 0 && ist.getMinutes() === 0) {
          fireworksUntil = Math.max(fireworksUntil, performance.now() + 10_000);
        }
      }
      if (festival?.id === "christmas" || performance.now() < fireworksUntil) ensureLoop();
    };
    checkTiming();
    const timer = setInterval(checkTiming, 2000);
    const unsub = subscribeFestivalFlags(checkTiming);
    const onVisibility = () => {
      if (!document.hidden) ensureLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearTimeout(t0);
      clearInterval(timer);
      unsub();
      ro?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return <canvas ref={canvasRef} className="festival-fx" aria-hidden="true" />;
};

export default FestivalEffects;
