import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// Easter egg: a full-screen simulated crash, original wording and layout (not a copy of any real
// OS's crash screen). Esc skips straight to the end.
const BOOT_LINES = ["loading kernel\u2026", "mounting avinash@iitg\u2026", "starting services\u2026", "restoring session\u2026", "done."];

const BsodOverlay = ({ onDone }) => {
  const [pct, setPct] = useState(0);
  const [phase, setPhase] = useState("crash"); // crash | boot
  const [bootLine, setBootLine] = useState(0);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onDone?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);

  useEffect(() => {
    if (phase !== "crash") return undefined;
    let raf;
    const start = performance.now();
    const tick = (t) => {
      const p = Math.min(100, Math.round(((t - start) / 3000) * 100));
      setPct(p);
      if (p < 100) raf = requestAnimationFrame(tick);
      else setPhase("boot");
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  useEffect(() => {
    if (phase !== "boot") return undefined;
    if (bootLine >= BOOT_LINES.length) {
      const t = setTimeout(() => onDone?.(), 400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setBootLine((n) => n + 1), 220);
    return () => clearTimeout(t);
  }, [phase, bootLine, onDone]);

  return createPortal(
    <div className="bsod" role="alertdialog" aria-label="Simulated crash screen">
      {phase === "crash" ? (
        <div className="bsod-body">
          <p className="bsod-face">{":("}</p>
          <p className="bsod-text">
            your portfolio ran into a problem and needs to restart. we&apos;re just collecting some error info, and then we&apos;ll restart for you.
          </p>
          <p className="bsod-pct">{pct}% complete</p>
          <p className="bsod-hint">press Esc to skip</p>
        </div>
      ) : (
        <div className="bsod-boot">
          {BOOT_LINES.slice(0, bootLine).map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
};

export default BsodOverlay;
