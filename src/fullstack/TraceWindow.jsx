import { useEffect, useRef, useState } from "react";
import { buildTrace } from "../lib/trace";
import Window from "./Window";

// Trace window content: this visitor's own page load, from Navigation + Resource Timing. Built
// once after load settles; bars grow from 0 to their real width once, then sit still.
const isMobile = () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

const TraceWindow = ({ compact = false, className = "", style }) => {
  const [trace, setTrace] = useState(null);
  const [grown, setGrown] = useState(false);
  const built = useRef(false);

  useEffect(() => {
    if (built.current) return undefined;
    const run = () => {
      if (built.current) return;
      built.current = true;
      setTrace(buildTrace());
    };
    const delayed = () => setTimeout(run, 500);
    if (document.readyState === "complete") {
      delayed();
      return undefined;
    }
    window.addEventListener("load", delayed, { once: true });
    return () => window.removeEventListener("load", delayed);
  }, []);

  useEffect(() => {
    if (!trace) return undefined;
    const t = setTimeout(() => setGrown(true), 30);
    return () => clearTimeout(t);
  }, [trace]);

  if (!trace || !trace.spans.length) return null;
  const spans = compact || isMobile() ? trace.spans.slice(0, 5) : trace.spans;
  const max = Math.max(...spans.map((s) => s.start + s.duration), 1);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * max));

  return (
    <Window
      title={`devtools · network · GET / · ${trace.total}ms`}
      className={`fs-trace-window ${className}`}
      style={style}
    >
      <div className="fs-trace-axis" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} className="fs-trace-tick" style={{ left: `${(t / max) * 100}%` }}>
            {t}ms
          </span>
        ))}
      </div>
      <div aria-hidden="true">
        {spans.map((s, i) => (
          <div key={i} className="fs-trace-row">
            <span className="fs-trace-name">{s.name}</span>
            <span className="fs-trace-track">
              <span
                className={`fs-trace-bar${s.kind === "api" ? " fs-trace-bar--api" : ""}`}
                style={{
                  left: `${(s.start / max) * 100}%`,
                  width: grown ? `${Math.max(1, (s.duration / max) * 100)}%` : 0,
                }}
              />
            </span>
            <span className="fs-trace-ms">{Math.round(s.duration)}ms</span>
          </div>
        ))}
      </div>
      <p className="vh">
        Request trace for this page load: {spans.map((s) => `${s.name} took ${Math.round(s.duration)} milliseconds`).join("; ")}. Total: {trace.total} milliseconds.
      </p>
    </Window>
  );
};

export default TraceWindow;
