import { useEffect, useRef, useState } from "react";
import { buildTrace } from "../lib/trace";
import PencilNote from "../components/PencilNote";

// Layer B of the "full stack, literally" background: a waterfall of this visitor's own page
// load, from the Navigation + Resource Timing APIs. Built once after load settles (plus a short
// delay so late same-origin API calls are captured too); never rebuilt or animated after that.
const PLAIN = {
  dns: "how long it took to find my server",
  "tcp connect": "opening the connection to my server",
  tls: "setting up the encrypted connection",
  download: "downloading the page",
  "dom parse": "the browser reading the page",
  DOMContentLoaded: "the page becoming interactive",
  load: "everything finishing loading",
  "font/style": "loading a font or stylesheet",
};

const plainFor = (span) => {
  if (span.kind === "api") return `a same-origin call to ${span.name}`;
  if (span.name.startsWith("request")) return "how long my server took to answer";
  return PLAIN[span.name] ?? `loading ${span.name}`;
};

const isMobile = () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

const TraceWaterfall = () => {
  const [trace, setTrace] = useState(null);
  const [hover, setHover] = useState(null);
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

  if (!trace || !trace.spans.length) return null;
  const spans = isMobile() ? trace.spans.slice(0, 5) : trace.spans;
  const max = Math.max(...spans.map((s) => s.start + s.duration), 1);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * max));

  return (
    <div className="fullstack-layer fullstack-trace">
      <PencilNote id="trace" />
      <p className="fullstack-trace-head" aria-hidden="true">
        trace · GET / · {trace.total} ms · {new Date().toLocaleString()}
      </p>
      <div className="fullstack-trace-axis" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} className="fullstack-trace-tick" style={{ left: `${(t / max) * 100}%` }}>
            {t}ms
          </span>
        ))}
      </div>
      <div aria-hidden="true">
        {spans.map((s, i) => (
          <div key={i} className="fullstack-span-row">
            <span className="fullstack-span-name">{s.name}</span>
            <span className="fullstack-span-track">
              <button
                type="button"
                className={`fullstack-span-bar${s.kind === "api" ? " fullstack-span-bar--api" : ""}`}
                style={{ left: `${(s.start / max) * 100}%`, width: `${Math.max(1, (s.duration / max) * 100)}%` }}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover((h) => (h === i ? null : h))}
                onFocus={() => setHover(i)}
                onBlur={() => setHover((h) => (h === i ? null : h))}
                aria-label={`${s.name}, ${Math.round(s.duration)}ms`}
              />
              {hover === i && <span className="fullstack-span-card">{plainFor(s)}</span>}
            </span>
            <span className="fullstack-span-ms">{Math.round(s.duration)}ms</span>
          </div>
        ))}
      </div>
      <p className="vh">
        Request trace for this page load: {spans.map((s) => `${s.name} took ${Math.round(s.duration)} milliseconds`).join("; ")}. Total: {trace.total} milliseconds.
      </p>
    </div>
  );
};

export default TraceWaterfall;
