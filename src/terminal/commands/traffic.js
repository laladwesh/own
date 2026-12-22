import { h } from "../h.js";
import { Lines } from "../ui.jsx";
import { getTraffic } from "../../fullstack/trafficStore.js";
import { getPresence } from "../../presence/store.js";

export default {
  name: "traffic",
  group: "me",
  summary: "packets moving through the background mesh right now",
  usage: "traffic",
  example: "traffic",
  description: "The background mesh carries small packets between nodes — ambient, from real service checks, and from other visitors arriving. This prints a snapshot.",
  run() {
    const t = getTraffic();
    const online = getPresence().online.total;
    return h(Lines, {
      lines: [
        `packets in flight: ${t.inFlight}`,
        `packets sent this visit: ${t.sentThisVisit}`,
        `nodes online: ${t.nodes} (including ${online} visitor${online === 1 ? "" : "s"})`,
      ],
    });
  },
};
