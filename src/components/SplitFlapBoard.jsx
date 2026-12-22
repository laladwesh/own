import { useEffect, useMemo, useRef, useState } from "react";
import PencilNote from "./PencilNote";
import { fmtNum, placements, vsLastSeasonPct } from "../constants/placements";

// Creative piece A for the placement-season-2026 case study: an airport-style split-flap board.
// Each row's digits flip through a short run of random glyphs, staggered left to right, then
// settle on the real number — once, when the board first comes on screen. Click anywhere to skip
// straight to the settled numbers; reduced motion skips automatically.
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const GLYPHS = "0123456789";
const FLIPS = 9;
const STEP_MS = 40;
const STAGGER_MS = 35;

const ROWS = [
  { label: "REGISTERED", value: fmtNum(placements.report.registered) },
  { label: "APPEARED", value: fmtNum(placements.report.appeared) },
  { label: "PLACED · 10 DEC", value: fmtNum(placements.report.placed) },
  { label: "PLACED · LIVE", value: fmtNum(placements.latest.placed) },
];

const WIDTH = Math.max(...ROWS.map((r) => r.value.length));
const pad = (s) => s.padStart(WIDTH, " ");

const randDigit = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

const Row = ({ label, value, chars }) => (
  <div className="flap-row">
    <span className="flap-label">{label}</span>
    <span className="flap-cells" aria-hidden="true">
      {pad(value)
        .split("")
        .map((target, i) => (
          <span key={i} className={`flap-cell${target === " " ? " flap-cell--blank" : ""}`}>
            {chars[i] === " " ? " " : chars[i]}
          </span>
        ))}
    </span>
  </div>
);

const barPct = Math.min(100, Math.round((placements.latest.placed / placements.report.lastYear.wholeSeasonPlaced) * 1000) / 10);

const SplitFlapBoard = () => {
  const ref = useRef(null);
  const [on, setOn] = useState(() => reduced());
  const targets = useMemo(() => ROWS.map((r) => pad(r.value).split("")), []);
  const [display, setDisplay] = useState(() => (reduced() ? targets : targets.map((row) => row.map(() => " "))));
  const settledRef = useRef(reduced());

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

  const settle = () => {
    if (settledRef.current) return;
    settledRef.current = true;
    setDisplay(targets);
  };

  useEffect(() => {
    if (!on || settledRef.current) return undefined;
    if (reduced()) {
      settle();
      return undefined;
    }
    let raf = 0;
    let t0 = 0;
    const totalMs = (WIDTH - 1) * STAGGER_MS + FLIPS * STEP_MS + 60;
    const step = (now) => {
      if (!t0) t0 = now;
      const elapsed = now - t0;
      if (elapsed >= totalMs) {
        settle();
        return;
      }
      setDisplay(
        targets.map((row) =>
          row.map((target, i) => {
            const start = i * STAGGER_MS;
            const end = start + FLIPS * STEP_MS;
            if (elapsed < start) return " ";
            if (elapsed >= end) return target;
            return target === " " ? " " : randDigit();
          })
        )
      );
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <figure ref={ref} className="flap-board-wrap" onClick={settle}>
      <PencilNote id="placementsBoard" />
      <div className="flap-board" role="img" aria-label={`CCD placement season 2026, as on ${fmtDate(placements.latest.asOf)}. ${ROWS.map((r) => `${r.label}: ${r.value}`).join(". ")}.`}>
        <p className="flap-head">
          CCD · PLACEMENT SEASON 2026
          <br />
          AS ON {fmtDate(placements.latest.asOf).toUpperCase()}
        </p>
        {ROWS.map((r, i) => (
          <Row key={r.label} label={r.label} value={r.value} chars={display[i]} />
        ))}
        <div className="flap-rollout" aria-hidden="true">
          <div className="flap-rollout-track">
            <div className="flap-rollout-fill" style={{ width: `${on ? barPct : 0}%` }} />
            <span className="flap-rollout-marker" style={{ left: "100%" }} />
          </div>
          <p className="flap-rollout-cap">
            {fmtNum(placements.latest.placed)} so far, against {fmtNum(placements.report.lastYear.wholeSeasonPlaced)} — <span className="flap-rollout-tag">&#9650; last year&apos;s whole season</span>
          </p>
        </div>
        <p className="flap-source">
          source: <a href={placements.report.file}>10 Dec report (PDF)</a>
        </p>
      </div>
      <p className="vh">
        Split-flap board, CCD placement season 2026, as on {fmtDate(placements.latest.asOf)}: {ROWS.map((r) => `${r.label} ${r.value}`).join(", ")}. {fmtNum(placements.latest.placed)} placed so far against {fmtNum(placements.report.lastYear.wholeSeasonPlaced)} for last year's whole season ({vsLastSeasonPct()}%).
      </p>
    </figure>
  );
};

const fmtDate = (iso) => {
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

export default SplitFlapBoard;
