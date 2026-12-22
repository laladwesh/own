import { useEffect, useMemo, useRef, useState } from "react";
import { isMoonPointLit, moonPhase, moonPhaseName } from "./moon";
import { halftoneDots, hillPath, buildings as buildBuildings, riverLines } from "./scene";
import { loadStatus } from "../lib/status";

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

// Full document size + the hero's own height (the sky band fades out over the hero specifically,
// not the whole page) and every section's offset (for the oversized page numbers).
const useLayout = () => {
  const [layout, setLayout] = useState({ w: 1440, h: 2000, heroH: 700, footerTop: 1780, sections: [] });
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const hero = document.getElementById("home");
        const footer = document.querySelector("footer.site-footer");
        const docH = Math.max(document.documentElement.scrollHeight, window.innerHeight);
        const sections = [...document.querySelectorAll("main .section, main footer[id]")].map((el) => el.offsetTop);
        setLayout({
          w: window.innerWidth,
          h: docH,
          heroH: hero?.offsetHeight ?? window.innerHeight * 0.9,
          // Anchor the horizon to the real footer, not a guessed offset from document height —
          // sections above it vary a lot in length, so a fixed offset can land mid-content.
          footerTop: footer?.offsetTop ?? docH - 220,
          sections,
        });
      });
    };
    measure();
    window.addEventListener("resize", measure);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(document.documentElement);
    const settle = setTimeout(measure, 1200);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      ro?.disconnect();
      clearTimeout(settle);
    };
  }, []);
  return layout;
};

const IST = "Asia/Kolkata";
const istClock = (d) => d.toLocaleTimeString("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false });
const istHour = (d) => Number(d.toLocaleString("en-GB", { timeZone: IST, hour: "2-digit", hour12: false }));
const captionFor = (d) => {
  const h = istHour(d);
  const word = h >= 6 && h < 18 ? "shipping" : h >= 18 ? "still deploying" : "should be asleep";
  return `brahmaputra · ${istClock(d)} IST · ${word}`;
};

const SkyBackground = () => {
  const { w, h, heroH, footerTop, sections } = useLayout();
  const mobile = useMobile();
  const [now, setNow] = useState(() => new Date());
  const [services, setServices] = useState(null);
  const horizonRef = useRef(null);
  const [horizonVisible, setHorizonVisible] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadStatus()
      .then((list) => !cancelled && setServices(list))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // The river/boat only animate while the horizon is actually on screen and the tab is visible.
  useEffect(() => {
    const el = horizonRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => setHorizonVisible(e.isIntersecting && !document.hidden));
    io.observe(el);
    const onVis = () => setHorizonVisible((v) => v && !document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [h]);

  const phase = useMemo(() => moonPhase(now), [now]);

  // ── sky halftone (blue): densest at the very top, fading to nothing ~70% down the hero ──
  const skyDots = useMemo(() => {
    const cell = mobile ? 9 : 7;
    const fadeY = heroH * 0.7;
    return halftoneDots(w, fadeY, cell, cell * 0.42, (_x, y) => Math.max(0, 1 - y / fadeY) ** 1.3, 7);
  }, [w, heroH, mobile]);

  // ── moon (pink): a halftone disc at the real current phase ──
  const moon = useMemo(() => {
    const r = mobile ? 35 : 60;
    const cx = w - r - (mobile ? 28 : 64);
    const cy = r + 48;
    const cell = Math.max(3, r / 11);
    const dots = [];
    for (let y = -r; y <= r; y += cell) {
      for (let x = -r; x <= r; x += cell) {
        const nx = x / r;
        const ny = y / r;
        if (nx * nx + ny * ny > 1) continue;
        if (!isMoonPointLit(nx, ny, phase)) continue;
        dots.push([cx + x, cy + y, cell * 0.4]);
      }
    }
    return { cx, cy, r, dots };
  }, [w, phase, mobile]);

  // ── oversized type: "$_" behind the hero, section numbers in the margins ──
  const bigPrompt = { size: w * (mobile ? 0.6 : 0.4), x: w * (mobile ? 0.55 : 0.78), y: heroH * 0.62 };
  const sectionNumbers = mobile
    ? []
    : sections.map((top, i) => ({
        n: String(i + 1).padStart(2, "0"),
        y: top + 90,
        side: i % 2 === 0 ? "right" : "left",
      }));

  // ── horizon: hills, campus skyline, river ──
  const baseY = footerTop - (mobile ? 90 : 130);
  const backHill = hillPath(w, baseY - (mobile ? 30 : 50), mobile ? 26 : 42, 3);
  const frontHill = hillPath(w, baseY, mobile ? 18 : 30, 11);
  const campus = useMemo(() => buildBuildings(w, baseY - (mobile ? 6 : 10), 21, mobile ? 4 : 8), [w, baseY, mobile]);
  const river = useMemo(() => riverLines(w, baseY + (mobile ? 70 : 100), mobile ? 3 : 4, 31), [w, baseY, mobile]);
  const waterDots = useMemo(() => {
    const top = baseY + (mobile ? 60 : 90);
    return halftoneDots(w, 90, mobile ? 10 : 8, 2, (_x, y) => Math.max(0, 1 - (y - top) / 90) * 0.5, 41).map(([x, y, r]) => [
      x,
      y + top,
      r,
    ]);
  }, [w, baseY, mobile]);

  // Assign the first 3 windows across the skyline to the 3 real services, in order.
  const litWindows = useMemo(() => {
    const all = campus.flatMap((b) => b.windows);
    const list = services ?? [];
    return all.slice(0, list.length).map(([x, y], i) => ({ x, y, service: list[i] }));
  }, [campus, services]);

  const animate = !reducedMotion() && horizonVisible;

  return (
    <div className="sky-bg" style={{ height: h }}>
      <svg className="sky-svg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="sky-grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.04 0" />
          </filter>
        </defs>

        {/* blue plate: sky + water halftone */}
        <g className="sky-ink-blue">
          {skyDots.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} />
          ))}
          {waterDots.map(([x, y, r], i) => (
            <circle key={`w${i}`} cx={x} cy={y} r={r} />
          ))}
        </g>

        {/* pink plate: moon, offset for misregistration */}
        <g className="sky-ink-pink" transform="translate(1.5 1)">
          {moon.dots.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} />
          ))}
        </g>

        {/* oversized outlined type, in the margins only */}
        <g className="sky-type">
          <text x={bigPrompt.x} y={bigPrompt.y} fontSize={bigPrompt.size} textAnchor="middle">
            $_
          </text>
          {sectionNumbers.map((s) => (
            <text key={s.n} className={`sky-num sky-num--${s.side}`} x={s.side === "right" ? w : 0} y={s.y} fontSize={w * 0.17} textAnchor="middle">
              {s.n}
            </text>
          ))}
        </g>

        {/* horizon: hills, campus, river */}
        <g className="sky-horizon" ref={horizonRef}>
          {!mobile && <path className="sky-hill sky-hill--back" d={backHill} />}
          <path className="sky-hill sky-hill--front" d={frontHill} />
          <g className="sky-campus">
            {campus.map((b, i) => (
              <g key={i}>
                <rect x={b.x} y={b.y} width={b.w} height={b.h} className="sky-building" />
                {b.windows.map(([wx, wy], wi) => (
                  <rect key={wi} x={wx} y={wy} width="5" height="6" className="sky-window" />
                ))}
              </g>
            ))}
            {litWindows.map((lw, i) => (
              <rect
                key={i}
                x={lw.x}
                y={lw.y}
                width="5"
                height="6"
                className={`sky-window sky-window--${lw.service?.status ?? "down"}`}
                tabIndex={lw.service ? 0 : undefined}
              >
                {lw.service && <title>{`${lw.service.name} · ${lw.service.status}${lw.service.latencyMs != null ? ` · ${lw.service.latencyMs} ms` : ""}`}</title>}
              </rect>
            ))}
          </g>
          <g className={`sky-river${animate ? " sky-river--animate" : ""}`}>
            {river.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          <g className={`sky-boat${animate ? " sky-boat--animate" : ""}`} transform={`translate(${w * 0.62}, ${baseY + (mobile ? 95 : 130)})`}>
            <path d="M-9,0 L9,0 L5,5 L-5,5 Z M0,-7 L0,0" />
          </g>
        </g>

        <rect width={w} height={h} className="sky-grain" filter="url(#sky-grain)" />
      </svg>

      <p className="sky-moon-label" style={{ left: moon.cx, top: moon.cy + moon.r + 10 }}>
        moon &middot; {moonPhaseName(phase)}
      </p>

      <p className="sky-caption" style={{ top: baseY + (mobile ? 130 : 175) }}>
        {captionFor(now)}
      </p>
    </div>
  );
};

export default SkyBackground;
