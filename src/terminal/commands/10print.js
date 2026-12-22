import { h } from "../h.js";
import { Lines, Muted } from "../ui.jsx";

// The classic one-liner this page's background is a cousin of: C64 BASIC, 1982.
// 10 PRINT CHR$(205.5+RND(1)); : GOTO 10
const LINE_LEN = 32;
const ROWS = 12;

const maze = () => {
  const rows = [];
  for (let y = 0; y < ROWS; y++) {
    let row = "";
    for (let x = 0; x < LINE_LEN; x++) row += Math.random() < 0.5 ? "╱" : "╲";
    rows.push(row);
  }
  return rows;
};

export default {
  name: "10print",
  group: "me",
  summary: "the classic one-liner this background is a cousin of",
  usage: "10print",
  example: "10print",
  description: "10 PRINT CHR$(205.5+RND(1)); : GOTO 10 — the 1982 one-line BASIC maze generator. The Truchet background on this page is its cousin.",
  run() {
    return h(Lines, {
      lines: [
        ...maze(),
        " ",
        "10 PRINT CHR$(205.5+RND(1)); : GOTO 10",
        h(Muted, null, "the background is its cousin."),
      ],
    });
  },
};
