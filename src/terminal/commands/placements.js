import { h } from "../h.js";
import { Lines, Muted, Cell, barText } from "../ui.jsx";
import { fmtNum, placements, vsLastSeasonPct } from "../../constants/placements.js";

const row = (label, value) => h("span", null, h(Cell, { w: 16 }, label), value);

const status = () => {
  const lines = [
    "CCD · PLACEMENT SEASON 2026",
    h(Muted, null, `as on ${placements.latest.asOf}`),
    " ",
    row("REGISTERED", fmtNum(placements.report.registered)),
    row("APPEARED", fmtNum(placements.report.appeared)),
    row("PLACED (10 DEC)", fmtNum(placements.report.placed)),
    row("PLACED (LIVE)", fmtNum(placements.latest.placed)),
    " ",
    `${barText(vsLastSeasonPct())} vs last year's whole season (${fmtNum(placements.report.lastYear.wholeSeasonPlaced)})`,
    h(Muted, null, "full story: open case-studies/placement-season-2026.md"),
  ];
  return h(Lines, { lines });
};

export default {
  name: "placements",
  group: "me",
  summary: "this season's placement numbers",
  usage: "placements status",
  example: "placements status",
  description: "Prints the placement-season-2026 split-flap board as plain text. The real version is on the case study page.",
  run(args) {
    const [sub] = args;
    if (sub === "status" || !sub) return status();
    return h(Muted, null, "usage: placements status");
  },
  subcommands: ["status"],
};
