import { useSyncExternalStore } from "react";
import { getChaos, subscribeChaos } from "./chaosStore";

// A thin red strip across the top while chaos mode's simulated incident is running or just
// resolved. Purely client-side theatre — see chaosStore.js.
const AlertStrip = () => {
  const chaos = useSyncExternalStore(subscribeChaos, getChaos);
  if (chaos.phase !== "running" && chaos.phase !== "resolved") return null;
  const resolved = chaos.phase === "resolved";
  return (
    <div className={`chaos-strip${resolved ? " chaos-strip--resolved" : ""}`} role="status">
      {resolved
        ? `RESOLVED \u00b7 chaos mode \u00b7 ${chaos.serviceName ?? "the service"} healed itself in ${chaos.mttr?.toFixed(1)}s`
        : "SIMULATED INCIDENT \u00b7 chaos mode \u00b7 nothing real is broken"}
    </div>
  );
};

export default AlertStrip;
