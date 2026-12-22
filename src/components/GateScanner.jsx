import { useEffect, useRef, useState } from "react";
import PencilNote from "./PencilNote";

// Creative piece B for the placement-season-2026 case study: a small pixel-art handheld scanner,
// cycling once through four made-up example scans (not real data, no student is named or implied)
// to show what the gate check decides: eligible somewhere and not placed, or not. Colours reuse the
// site's own status vocabulary (mint = up/allowed, amber = warn/denied) — see src/sections.css.
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SCANS = [
  { code: "STU-04213", result: "ALLOWED", note: "shortlisted, slot open" },
  { code: "STU-08871", result: "DENIED", note: "already placed" },
  { code: "STU-01556", result: "ALLOWED", note: "waitlisted, slot open" },
  { code: "STU-09940", result: "DENIED", note: "not on any shortlist" },
];

const STEP_MS = 1800;

// A 16x10-pixel handheld scanner: a body, a screen, and a trigger.
const BODY = [
  "..XXXXXXXXXXXX..",
  ".X............X.",
  "X..SSSSSSSSSS..X",
  "X..SSSSSSSSSS..X",
  "X..SSSSSSSSSS..X",
  "X..SSSSSSSSSS..X",
  "X..............X",
  ".X............X.",
  "..XX........XX..",
  "....XX....XX....",
];

const ScannerBody = ({ sweeping, result }) => (
  <svg viewBox="0 0 17 10" className="gate-scanner-svg" aria-hidden="true" shapeRendering="crispEdges">
    {BODY.flatMap((row, y) =>
      [...row].map((c, x) => {
        if (c === "X") return <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />;
        if (c === "S")
          return (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1"
              height="1"
              className={result ? `gate-screen gate-screen--${result.toLowerCase()}` : "gate-screen"}
            />
          );
        return null;
      })
    )}
    {sweeping && <rect className="gate-sweep" x="3" y="2" width="0.6" height="4" />}
  </svg>
);

const GateScanner = () => {
  const ref = useRef(null);
  const [on, setOn] = useState(() => reduced());
  const [idx, setIdx] = useState(-1); // -1: idle, 0..3: showing a scan, 4: done
  const [phase, setPhase] = useState("sweep"); // "sweep" | "result"
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (on || typeof IntersectionObserver === "undefined") {
      setOn(true);
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        setOn(true);
      }
    }, { threshold: 0.3 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!on || reduced()) return undefined;
    setIdx(0);
    setPhase("sweep");
    let i = 0;
    let t = setTimeout(function tick() {
      setPhase("result");
      t = setTimeout(() => {
        i += 1;
        if (i >= SCANS.length) {
          setIdx(SCANS.length);
          return;
        }
        setIdx(i);
        setPhase("sweep");
        t = setTimeout(tick, STEP_MS * 0.4);
      }, STEP_MS * 0.6);
    }, STEP_MS * 0.4);
    return () => clearTimeout(t);
  }, [on, run]);

  const current = idx >= 0 && idx < SCANS.length ? SCANS[idx] : null;
  const showStatic = reduced() || !on;

  return (
    <figure ref={ref} className="gate-scanner">
      <PencilNote id="gateScanner" />
      <p className="gate-scanner-label">example scans, not real data</p>
      {showStatic ? (
        <ul className="gate-scanner-static">
          {SCANS.map((s) => (
            <li key={s.code}>
              <span className="gate-code">{s.code}</span>{" "}
              <span className={`gate-result gate-result--${s.result.toLowerCase()}`}>{s.result}</span>{" "}
              <span className="gate-note">{s.note}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="gate-scanner-device" aria-live="polite">
          <ScannerBody sweeping={phase === "sweep" && idx < SCANS.length} result={phase === "result" ? current?.result : null} />
          <p className="gate-scanner-readout">
            {idx >= SCANS.length ? (
              "done — press replay to run again"
            ) : phase === "sweep" ? (
              "scanning…"
            ) : (
              <>
                <span className="gate-code">{current.code}</span>{" "}
                <span className={`gate-result gate-result--${current.result.toLowerCase()}`}>{current.result}</span>{" "}
                <span className="gate-note">{current.note}</span>
              </>
            )}
          </p>
        </div>
      )}
      <button type="button" className="gate-scanner-replay" onClick={() => setRun((r) => r + 1)}>
        replay
      </button>
    </figure>
  );
};

export default GateScanner;
