import { h } from "../h.js";
import { Lines, Muted, Strong, Cell } from "../ui.jsx";

// Same made-up examples as the case study's gate-scanner illustration — no real student data.
const SCANS = [
  { code: "STU-04213", result: "ALLOWED", note: "shortlisted, slot open" },
  { code: "STU-08871", result: "DENIED", note: "already placed" },
  { code: "STU-01556", result: "ALLOWED", note: "waitlisted, slot open" },
  { code: "STU-09940", result: "DENIED", note: "not on any shortlist" },
];

const scan = () =>
  h(Lines, {
    lines: [
      h(Muted, null, "example scans, not real data"),
      " ",
      ...SCANS.map((s) =>
        h(
          "span",
          { key: s.code },
          h(Cell, { w: 12 }, s.code),
          h(Cell, { w: 9 }, h(Strong, null, s.result)),
          h(Muted, null, s.note)
        )
      ),
    ],
  });

export default {
  name: "gate",
  group: "me",
  summary: "the interview-floor gate check, replayed as text",
  usage: "gate scan",
  example: "gate scan",
  description: "Replays the gate-scanner illustration's four example scans as text. Eligible = shortlisted/waitlisted somewhere, and not already placed.",
  run(args) {
    const [sub] = args;
    if (sub === "scan" || !sub) return scan();
    return h(Muted, null, "usage: gate scan");
  },
  subcommands: ["scan"],
};
