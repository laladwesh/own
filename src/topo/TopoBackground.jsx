import { useEffect, useMemo, useRef, useState } from "react";
import { fetchCalendar, onIdle, readCachedCalendar } from "./calendarStore";
import { gridPositionOf } from "./contours";
import { buildPeaks, hereInfo } from "./milestones";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const MOBILE_Q = "(max-width: 639px)";

// Measures the full document height (not just the viewport) so the contours scroll with the
// page like real terrain, not a fixed backdrop. Re-measures on resize and once more after
// images/fonts have had a chance to settle.
const useDocSize = () => {
  const [size, setSize] = useState({
    w: typeof window !== "undefined" ? window.innerWidth : 1440,
    h: typeof window !== "undefined" ? window.innerHeight : 900,
  });

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setSize({ w: window.innerWidth, h: Math.max(document.documentElement.scrollHeight, window.innerHeight) });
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

  return size;
};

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

const TopoBackground = () => {
  const { w, h } = useDocSize();
  const mobile = useMobile();

  // status: "loading" (nothing yet) | "ready" (have data, maybe stale) | "offline" (fetch failed, no cache ever)
  const [calendar, setCalendar] = useState(() => readCachedCalendar());
  const [status, setStatus] = useState(() => (readCachedCalendar() ? "ready" : "loading"));
  const [built, setBuilt] = useState(null); // { paths, interval, hash }
  const workerRef = useRef(null);
  const [shown, setShown] = useState(() => reducedMotion());

  // Fetch the live calendar after first paint; redraw only if the data actually changed.
  useEffect(() => {
    let cancelled = false;
    onIdle(() => {
      fetchCalendar()
        .then((data) => {
          if (cancelled) return;
          setCalendar((prev) => (prev && prev.hash === data.hash ? prev : data));
          setStatus("ready");
        })
        .catch(() => {
          if (!cancelled) setStatus((s) => (s === "ready" ? s : "offline"));
        });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const gridW = mobile ? 40 : 72;
  const weeks = calendar?.weeks ?? [];
  const gridH = Math.max(weeks.length, 2);

  // Compute the height field + contours in a Web Worker, so the main thread stays free.
  useEffect(() => {
    if (!weeks.length) return undefined;
    if (built && built.hash === calendar.hash && built.gridW === gridW) return undefined;

    if (!workerRef.current) {
      workerRef.current = new Worker(new URL("./contour.worker.js", import.meta.url), { type: "module" });
    }
    const worker = workerRef.current;
    const onMessage = (e) => setBuilt({ ...e.data, hash: calendar.hash, gridW });
    worker.addEventListener("message", onMessage);
    worker.postMessage({ weeks, gridWidth: gridW, gridHeight: gridH, levels: mobile ? 7 : 11, indexEvery: 5 });
    return () => worker.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendar?.hash, gridW, gridH, mobile]);

  useEffect(() => () => workerRef.current?.terminate(), []);

  useEffect(() => {
    if (!built || shown) return undefined;
    const t = setTimeout(() => setShown(true), 60);
    return () => clearTimeout(t);
  }, [built, shown]);

  const allPeaks = useMemo(() => buildPeaks(weeks), [weeks]);
  const here = useMemo(() => hereInfo(weeks), [weeks]);

  const legend = (() => {
    if (status === "offline" && !built) return "TERRAIN / avinashgupta.in · terrain offline";
    if (!built) return "TERRAIN / avinashgupta.in · terrain loading…";
    const stale = calendar?.stale ? " (cached)" : "";
    return `TERRAIN / avinashgupta.in · contour interval: ${Math.max(1, Math.round(built.interval))} contributions/week · data: GitHub, updated ${(calendar?.updatedAt ?? "").slice(0, 10)}${stale}`;
  })();

  const scaleX = w / gridW;
  const scaleY = h / gridH;
  const peaks = mobile ? [...allPeaks].sort((a, b) => b.week.total - a.week.total).slice(0, 3) : allPeaks;

  const posOf = (date) => {
    const i = weeks.findIndex((wk) => wk.date === date);
    if (i < 0) return { left: 0, top: 0 };
    const { x, y } = gridPositionOf(weeks, i, gridW, gridH);
    return { left: x * scaleX, top: y * scaleY };
  };

  return (
    <div className="topo-bg" style={{ height: h }}>
      {built && (
        <svg
          className={`topo-svg${shown ? " topo-svg--in" : ""}`}
          width={w}
          height={h}
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <g transform={`scale(${scaleX} ${scaleY})`}>
            {built.paths.map((p, i) => (
              <path key={i} d={p.d} className={p.index ? "topo-line topo-line--index" : "topo-line"} />
            ))}
          </g>
        </svg>
      )}

      {built &&
        peaks.map((p) => {
          const pos = posOf(p.week.date);
          return (
            <span key={p.label} className="topo-peak" style={pos} tabIndex={0}>
              <span className="topo-peak-mark" aria-hidden="true">&#9650;</span>
              <span className="topo-peak-label">
                {p.label}
                <span className="topo-peak-date">{p.sub}</span>
              </span>
              <span className="topo-peak-card">
                {p.sub} &middot; {p.week.total} contributions that week &middot; <a href={p.href}>what happened</a>
              </span>
            </span>
          );
        })}

      {built && weeks.length > 0 && (
        <p className="topo-here" style={posOf(weeks[weeks.length - 1].date)}>
          <span aria-hidden="true">&#8982;</span> you are here &mdash; {here.label}
        </p>
      )}

      <p className="topo-legend">{legend}</p>
    </div>
  );
};

export default TopoBackground;
