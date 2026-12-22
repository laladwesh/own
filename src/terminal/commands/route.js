import { useEffect, useState } from "react";
import { h } from "../h.js";
import { Lines, Muted, Cell } from "../ui.jsx";
import { next } from "../../constants/next.js";
import { moonPhase, moonPhaseName } from "../../railway/moon.js";
import { cityBoards } from "../../railway/boards.js";
import { loadStatus } from "../../lib/status.js";

const header = (cells) => h("span", { className: "term-muted" }, ...cells.map(([w, t], i) => h(Cell, { key: i, w }, t)));
const row = (name, arr, note) => h("span", null, h(Cell, { w: 13 }, name), h(Cell, { w: 8 }, arr), note);

function timetableLines() {
  const boards = cityBoards();
  const lines = [
    header([[13, "STATION"], [8, "ARR"], [0, "NOTE"]]),
    row("LUCKNOW", "----", "home"),
    row("GUWAHATI", "2023", "IIT Guwahati, ECE"),
    ...boards.guwahati.map((b) => h("span", { key: b.id }, h(Cell, { w: 13 }, ""), h(Cell, { w: 8 }, b.date), h(Muted, null, `${b.line1} · ${b.line2}`))),
    row("GURUGRAM", String(new Date(next.offerDate).getFullYear() + 1), next.role),
    ...boards.gurugram.map((b) => h("span", { key: b.id }, h(Cell, { w: 13 }, ""), h(Cell, { w: 8 }, b.date), h(Muted, null, `${b.line1} · ${b.line2}`))),
  ];
  return lines;
}

function LiveExtra() {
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
  const phase = moonPhase();
  const lit = services?.filter((s) => s.status === "up").length ?? null;
  return h(Lines, {
    lines: [
      " ",
      `moon · ${moonPhaseName(phase)}`,
      failed ? h(Muted, null, "windows: couldn't reach /api/status") : services ? `${lit} of ${services.length} windows lit (Guwahati)` : h(Muted, null, "windows: checking…"),
    ],
  });
}

export default {
  name: "route",
  group: "me",
  summary: "the journey: Lucknow → Guwahati → Gurugram, as a timetable",
  usage: "route [--live]",
  example: "route",
  description: "The page's background is this journey in pixel art. This prints it as a railway timetable, with the achievement boards as stops along the way.",
  run(args, ctx) {
    ctx.discover?.("route");
    const lines = timetableLines();
    if (!args.includes("--live")) return h(Lines, { lines });
    return h("div", null, h(Lines, { lines }), h(LiveExtra));
  },
};
