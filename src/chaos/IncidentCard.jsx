import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { getChaos, subscribeChaos, dismissChaos } from "./chaosStore";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// A floating "incident" card while chaos mode runs: a timeline that fills in as events happen, a
// running timer, and a mini postmortem once it self-heals. Entirely a simulation.
const IncidentCard = () => {
  const chaos = useSyncExternalStore(subscribeChaos, getChaos);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (chaos.phase !== "running") return undefined;
    const id = setInterval(() => setNow(Date.now()), reduced() ? 1000 : 250);
    return () => clearInterval(id);
  }, [chaos.phase]);

  if (chaos.phase !== "running" && chaos.phase !== "resolved") return null;
  const resolved = chaos.phase === "resolved";
  const elapsed = ((resolved ? chaos.resolvedAt : now) - chaos.startedAt) / 1000;

  return (
    <aside className="chaos-card" role="group" aria-label="Simulated incident">
      <div className="chaos-card-head">
        <span>{"INC-\u221e \u00b7 SEV-1 \u00b7 "}{resolved ? "resolved" : "ongoing"}</span>
        <button type="button" className="chaos-card-close" onClick={dismissChaos} aria-label="Dismiss">
          {"\u00d7"}
        </button>
      </div>
      <p className="chaos-card-timer">{elapsed.toFixed(1)}s</p>
      <ul className="chaos-card-timeline">
        {chaos.timeline.map((e, i) => (
          <li key={i}>
            <span className="chaos-card-t">+{(e.t / 1000).toFixed(1)}s</span> {e.text}
          </li>
        ))}
      </ul>
      {resolved && (
        <div className="chaos-card-postmortem">
          <p>root cause: chaos mode (you pressed the button)</p>
          <p>resolved by: auto-restart</p>
          <p>MTTR: {chaos.mttr.toFixed(1)}s</p>
          <p>lesson: "systems should heal themselves. this one did."</p>
          <Link to="/incidents">{"read about real incidents \u2192"}</Link>
        </div>
      )}
    </aside>
  );
};

export default IncidentCard;
