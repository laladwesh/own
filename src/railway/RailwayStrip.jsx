import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { isMoonPixelLit, moonPhase, moonPhaseName } from "./moon";
import { starField } from "./pixel";
import { gurugramScene, guwahatiScene, lucknowScene } from "./scene";
import { cityBoards } from "./boards";
import { loadStatus } from "../lib/status";
import PencilNote from "../components/PencilNote";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const MOBILE_Q = "(max-width: 639px)";

const useMobile = () => {
  const [mobile, setMobile] = useState(() => (typeof window !== "undefined" ? window.matchMedia(MOBILE_Q).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_Q);
    const onChange = () => setMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return mobile;
};

const CITY_META = {
  lucknow: { label: "LUCKNOW", sub: "HOME", hindi: "लखनऊ", explain: "lucknow" },
  guwahati: { label: "GUWAHATI", sub: "IIT GUWAHATI · 2023–2027", hindi: "गुवाहाटी", explain: "guwahati" },
  gurugram: { label: "GURUGRAM", sub: "NEXT STATION · 2027", hindi: "गुरुग्राम", explain: "gurugram" },
};

const BOARDS = cityBoards();

// Station board: railway-yellow, flips on hover/focus to show the date + one line of detail,
// clicking goes to the real page it's about.
const Board = ({ b }) => {
  const external = b.href?.startsWith("http");
  const [flipped, setFlipped] = useState(false);
  const Tag = external ? "a" : Link;
  const tagProps = external ? { href: b.href, target: "_blank", rel: "noopener noreferrer" } : { to: b.href };
  return (
    <Tag
      {...tagProps}
      className={`station-board${flipped ? " station-board--flipped" : ""}`}
      onMouseEnter={() => setFlipped(true)}
      onMouseLeave={() => setFlipped(false)}
      onFocus={() => setFlipped(true)}
      onBlur={() => setFlipped(false)}
    >
      <span className="station-board-inner">
        <span className="station-board-face station-board-front">
          <span className="station-board-line1">{b.line1}</span>
          <span className="station-board-line2">{b.line2}</span>
        </span>
        <span className="station-board-face station-board-back">
          <span className="station-board-date">{b.date}</span>
          <span className="station-board-detail">{b.detail}</span>
        </span>
      </span>
      <span className="station-board-post station-board-post--l" aria-hidden="true" />
      <span className="station-board-post station-board-post--r" aria-hidden="true" />
    </Tag>
  );
};

const RailwayStrip = ({ city }) => {
  const meta = CITY_META[city];
  const mobile = useMobile();
  const ref = useRef(null);
  const [w, setW] = useState(1440);
  const [progress, setProgress] = useState(0);
  const [services, setServices] = useState(null);

  const cell = mobile ? 3 : 4;
  const height = mobile ? 120 : 180;

  useEffect(() => {
    const measure = () => setW(ref.current?.clientWidth ?? window.innerWidth);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Train position: how far this strip has scrolled through the viewport, 0 (entering) to 1
  // (leaving). Only ticks via rAF while the strip is actually on screen.
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    let onScreen = false;
    const tick = () => {
      if (!onScreen || document.hidden) {
        raf = 0;
        return;
      }
      const r = el.getBoundingClientRect();
      const p = 1 - (r.top + r.height) / (window.innerHeight + r.height);
      setProgress(Math.max(0, Math.min(1, p)));
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    const onVis = () => {
      if (!document.hidden && onScreen && !raf) raf = requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (city !== "guwahati") return undefined;
    let cancelled = false;
    loadStatus()
      .then((list) => !cancelled && setServices(list))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [city]);

  const baseY = height - (mobile ? 18 : 24);
  const scene = useMemo(() => {
    if (city === "lucknow") return lucknowScene(w, baseY, cell, 101);
    if (city === "guwahati") return guwahatiScene(w, baseY, cell, 102);
    return gurugramScene(w, baseY, cell, 103);
  }, [city, w, baseY, cell]);

  const starCount = mobile ? 6 : 12;
  const dots = useMemo(() => starField(w, height * 0.6, starCount, 500 + city.length), [w, height, starCount, city]);

  const phase = useMemo(() => moonPhase(), []);
  const moon = useMemo(() => {
    if (city !== "guwahati") return null;
    const r = mobile ? 16 : 26;
    const cx = w - r - (mobile ? 18 : 40);
    const cy = r + 10;
    const px = [];
    for (let y = -r; y <= r; y += cell) {
      for (let x = -r; x <= r; x += cell) {
        const nx = x / r;
        const ny = y / r;
        if (nx * nx + ny * ny > 1) continue;
        if (!isMoonPixelLit(nx, ny, phase)) continue;
        px.push({ x: cx + x, y: cy + y, s: cell });
      }
    }
    return { cx, cy, r, px };
  }, [city, w, mobile, cell, phase]);

  const litWindows = useMemo(() => {
    if (city !== "guwahati" || !scene.buildings) return [];
    const all = scene.buildings.flatMap((b) => b.windows);
    const list = services ?? [];
    return all.slice(0, list.length).map((win, i) => ({ ...win, service: list[i] }));
  }, [city, scene, services]);

  const trainX = -60 + progress * (w + 120);
  const trainY = baseY - (mobile ? 10 : 14);

  const boards = (BOARDS[city] ?? []).slice(0, mobile ? 2 : 3);

  return (
    <section className="railway-strip" aria-label={`${meta.label} — ${meta.sub}`}>
      <div className="railway-strip-bleed" ref={ref} style={{ height }}>
        <svg className="railway-svg" width={w} height={height} viewBox={`0 0 ${w} ${height}`} shapeRendering="crispEdges" aria-hidden="true">
          <g className="railway-ink-blue">
            {dots.map((d, i) => (
              <rect key={i} x={d.x} y={d.y} width={cell} height={cell} />
            ))}
            {scene.river?.map((d, i) => (
              <rect key={`r${i}`} x={d.x} y={(scene.riverY ?? baseY) + d.y} width={d.s} height={d.s} />
            ))}
          </g>

          {moon && (
            <g className="railway-ink-pink" transform="translate(1 1)">
              {moon.px.map((d, i) => (
                <rect key={i} x={d.x} y={d.y} width={d.s} height={d.s} />
              ))}
            </g>
          )}

          <g className="railway-ink">
            {scene.backHill?.map((b, i) => <rect key={`bh${i}`} className="railway-hill railway-hill--back" x={b.x} y={b.y} width={b.s} height={b.h} />)}
            {scene.frontHill?.map((b, i) => <rect key={`fh${i}`} className="railway-hill railway-hill--front" x={b.x} y={b.y} width={b.s} height={b.h} />)}
            {scene.domes?.map((r, i) => <rect key={`d${i}`} x={r.x} y={r.y} width={r.w} height={r.h} />)}
            {scene.minarets?.map((r, i) => <rect key={`m${i}`} x={r.x} y={r.y} width={r.w} height={r.h} />)}
            {scene.gateway?.map((r, i) => <rect key={`g${i}`} x={r.x} y={r.y} width={r.w} height={r.h} />)}
            {scene.bridge?.map((r, i) => <rect key={`br${i}`} x={r.x} y={r.y} width={r.w} height={r.h} />)}
            {scene.flyover?.map((r, i) => <rect key={`fl${i}`} x={r.x} y={r.y} width={r.w} height={r.h} />)}
            {scene.viaduct?.map((r, i) => <rect key={`vi${i}`} x={r.x} y={r.y} width={r.w} height={r.h} />)}
            {(scene.buildings ?? scene.towers)?.map((b, i) => <rect key={`b${i}`} className="railway-building" x={b.x} y={b.y} width={b.w} height={b.h} />)}
            {(scene.buildings ?? scene.towers)?.flatMap((b, bi) =>
              b.windows.map((win, wi) => <rect key={`w${bi}-${wi}`} className="railway-window" x={win.x} y={win.y} width={win.s} height={win.s} />)
            )}
            {litWindows.map((lw, i) => (
              <rect key={`lit${i}`} x={lw.x} y={lw.y} width={lw.s} height={lw.s} className={`railway-window railway-window--${lw.service?.status ?? "down"}`} tabIndex={lw.service ? 0 : undefined}>
                {lw.service && <title>{`${lw.service.name} · ${lw.service.status}${lw.service.latencyMs != null ? ` · ${lw.service.latencyMs} ms` : ""}`}</title>}
              </rect>
            ))}
          </g>

          {/* track */}
          <g className="railway-track">
            <rect x={0} y={baseY - 2} width={w} height={2} />
            {Array.from({ length: Math.ceil(w / 16) }, (_, i) => (
              <rect key={i} x={i * 16} y={baseY} width={6} height={cell} />
            ))}
          </g>

          {/* train */}
          <g className="railway-train" transform={`translate(${trainX}, ${trainY})`}>
            <rect x={0} y={-cell * 6} width={cell * 10} height={cell * 6} className="railway-train-body" />
            <rect x={cell * 2} y={-cell * 5} width={cell * 3} height={cell * 2} className="railway-train-window" />
            <rect x={0} y={-cell * 7} width={cell * 3} height={cell} className="railway-train-stripe" />
            <rect x={cell * 11} y={-cell * 5} width={cell * 9} height={cell * 5} className="railway-train-body" />
            <rect x={cell * 13} y={-cell * 4} width={cell * 2} height={cell * 2} className="railway-train-window" />
            <rect x={cell * 16} y={-cell * 4} width={cell * 2} height={cell * 2} className="railway-train-window" />
            <rect x={cell * 21} y={-cell * 5} width={cell * 9} height={cell * 5} className="railway-train-body" />
            <rect x={cell * 23} y={-cell * 4} width={cell * 2} height={cell * 2} className="railway-train-window" />
            <rect x={cell * 26} y={-cell * 4} width={cell * 2} height={cell * 2} className="railway-train-window" />
            <rect x={cell * 9} y={0} width={cell} height={cell} className="railway-train-light" />
          </g>
        </svg>

        <div className="railway-boards">
          {boards.map((b) => (
            <Board key={b.id} b={b} />
          ))}
        </div>

        <p className="railway-caption">
          {meta.label} &middot; {meta.sub} &middot; {meta.hindi}
          {moon && <span className="railway-moon-caption"> &middot; moon &middot; {moonPhaseName(phase)}</span>}
        </p>
      </div>
      <PencilNote id={meta.explain} />
    </section>
  );
};

export default RailwayStrip;
