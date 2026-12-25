import { useSyncExternalStore } from "react";
import { h } from "../h.js";
import { Lines, Muted } from "../ui.jsx";
import { canTriggerChaos, getChaos, subscribeChaos, triggerChaos } from "../../chaos/chaosStore.js";

function ChaosView() {
  const chaos = useSyncExternalStore(subscribeChaos, getChaos);
  if (chaos.phase === "idle" || chaos.phase === "covered") return h(Muted, null, "nothing happening. waiting for the button.");
  const lines = [
    `${chaos.serviceName ?? "a service"} \u00b7 ${chaos.phase === "resolved" ? "resolved" : "ongoing"}`,
    ...chaos.timeline.map((e) => `+${(e.t / 1000).toFixed(1)}s  ${e.text}`),
  ];
  if (chaos.phase === "resolved") lines.push(" ", `MTTR: ${chaos.mttr.toFixed(1)}s`, "root cause: chaos mode (you pressed the button)");
  return h(Lines, { lines });
}

export default {
  name: "chaos",
  group: "fun",
  hidden: true,
  easter: true,
  summary: "trigger the simulated outage (client-side only)",
  usage: "chaos",
  description: "Same button that's near the status rack. A fully simulated incident — nothing real is ever touched. Rate-limited to once a minute.",
  run(args, ctx) {
    const chaos = getChaos();
    if (chaos.phase === "idle" || chaos.phase === "covered") {
      if (!canTriggerChaos()) return h(Muted, null, "already went off once this minute. try again shortly.");
      triggerChaos();
      ctx.discover?.("chaos");
    }
    return h(ChaosView);
  },
};
