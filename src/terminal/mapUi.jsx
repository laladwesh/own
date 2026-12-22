import { useEffect, useState } from "react";
import { fetchCalendar, readCachedCalendar } from "../topo/calendarStore";
import { buildPeaks, hereInfo } from "../topo/milestones";

// A small ASCII sparkline of weekly totals: one character per bucket of weeks, five density
// levels. Same data as the page's topographic background, just flattened to text.
const asciiRow = (weeks, cols = 60) => {
  const chars = " .:-=+*#%@";
  const max = Math.max(...weeks.map((w) => w.total), 1);
  const bucket = Math.max(1, Math.ceil(weeks.length / cols));
  let out = "";
  for (let i = 0; i < weeks.length; i += bucket) {
    const slice = weeks.slice(i, i + bucket);
    const avg = slice.reduce((s, w) => s + w.total, 0) / slice.length;
    out += chars[Math.min(chars.length - 1, Math.round((avg / max) * (chars.length - 1)))];
  }
  return out;
};

export const MapOutput = () => {
  const [state, setState] = useState(() => {
    const cached = readCachedCalendar();
    return cached ? { status: "ok", data: cached } : { status: "loading" };
  });

  useEffect(() => {
    let cancelled = false;
    fetchCalendar()
      .then((data) => {
        if (!cancelled) setState({ status: "ok", data });
      })
      .catch(() => {
        if (!cancelled) setState((s) => (s.status === "ok" ? s : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") return <div className="term-out-line term-muted">fetching the contribution calendar…</div>;
  if (state.status === "error") return <div className="term-out-line term-muted">terrain offline — couldn&apos;t reach the calendar API.</div>;

  const { weeks, updatedAt, stale } = state.data;
  const peaks = buildPeaks(weeks);
  const here = hereInfo(weeks);

  return (
    <div>
      <div className="term-out-line">{asciiRow(weeks)}</div>
      <div className="term-out-line term-muted">
        &#8982; you are here &mdash; {here.label}
      </div>
      {peaks.map((p) => (
        <div key={p.label} className="term-out-line">
          &#9650; {p.label} <span className="term-muted">({p.sub})</span>
        </div>
      ))}
      <div className="term-out-line term-muted">
        TERRAIN / avinashgupta.in &middot; data: GitHub, updated {(updatedAt ?? "").slice(0, 10)}
        {stale ? " (cached)" : ""}
      </div>
    </div>
  );
};
