import { useEffect, useState } from "react";
import { h } from "../h.js";
import { Lines, Muted } from "../ui.jsx";
import { moonPhase, moonPhaseName } from "../../sky/moon.js";
import { loadStatus } from "../../lib/status.js";

// A tiny async line: the status list is already shared/cached by the status rack, so this just
// reads it rather than polling again.
function Pending({ phase, name, ist }) {
  const [services, setServices] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadStatus()
      .then((list) => !cancelled && setServices(list))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const lit = services?.filter((s) => s.status === "up").length ?? null;
  const total = services?.length ?? null;
  const allUp = services?.every((s) => s.status === "up");

  return h(Lines, {
    lines: [
      `moon · ${(phase * 100).toFixed(0)}% · ${name}`,
      `brahmaputra · ${ist} IST`,
      failed
        ? h(Muted, null, "windows: couldn't reach /api/status")
        : services
          ? `${lit} window${lit === 1 ? "" : "s"} lit${total ? ` of ${total}` : ""} · ${allUp ? "all services up" : "one or more down"}`
          : h(Muted, null, "windows: checking…"),
    ],
  });
}

export default {
  name: "sky",
  group: "me",
  summary: "the moon phase, the time at IITG, and which services are lit",
  usage: "sky",
  example: "sky",
  description:
    "The page's background is the IITG campus at night, by the Brahmaputra. This prints the same facts as text: the real current moon phase, the time in Assam, and which lit windows are live services.",
  run(args, ctx) {
    ctx.discover?.("sky");
    const phase = moonPhase();
    const name = moonPhaseName(phase);
    const ist = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false });
    return h(Pending, { phase, name, ist });
  },
};
