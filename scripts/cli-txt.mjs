// Writes public/cli.txt: an ANSI-coloured terminal page for `curl avinashgupta.in/cli.txt`.
// Only the 16 standard ANSI colours, max 80 columns, no NUL bytes. Runs before `vite build`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPortfolioData } from "./portfolio-data.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outFile = path.join(root, "public", "cli.txt");

const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const AMBER = "\x1b[33m"; // yellow: the closest of the 16 standard colours to the site's amber
const MUTED = "\x1b[90m";
const WHITE = "\x1b[37m";
const CYAN = "\x1b[36m";

// Same block-letter "AG" as the terminal's own `neofetch` (duplicated here, not imported — that
// file is JSX, which a plain Node script can't parse).
const ART = [
  "   \u2588\u2588\u2588\u2588\u2588\u2557  \u2588\u2588\u2588\u2588\u2588\u2588\u2557 ",
  "  \u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2557\u2588\u2588\u2554\u2550\u2550\u2550\u2550\u255D ",
  "  \u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2551\u2588\u2588\u2551  \u2588\u2588\u2588\u2557",
  "  \u2588\u2588\u2554\u2550\u2550\u2588\u2588\u2551\u2588\u2588\u2551   \u2588\u2588\u2551",
  "  \u2588\u2588\u2551  \u2588\u2588\u2551\u255A\u2588\u2588\u2588\u2588\u2588\u2588\u2554\u255D",
  "  \u255A\u2550\u255D  \u255A\u2550\u255D \u255A\u2550\u2550\u2550\u2550\u2550\u255D ",
];

const data = buildPortfolioData();
const lines = [];
const push = (s = "") => lines.push(s);

ART.forEach((row) => push(`${AMBER}${row}${RESET}`));
push();
push(`${BOLD}${WHITE}${data.name}${RESET}`);
push(`${MUTED}${data.role}${RESET}`);
push();
const nextYear = (data.next.joining.match(/\d{4}/) || [""])[0];
push(`${CYAN}next:${RESET} ${data.next.role} @ ${data.next.company}${nextYear ? ` (${nextYear})` : ""}`);
push();

push(`${BOLD}case studies${RESET}`);
data.caseStudies.slice(0, 3).forEach((c) => {
  push(`  ${WHITE}${c.title}${RESET}`);
  push(`  ${MUTED}${c.url}${RESET}`);
});
push();

push(`${BOLD}incidents${RESET}`);
data.incidents.slice(-3).forEach((i) => {
  push(`  ${CYAN}${i.id}${RESET}${i.severity ? ` [${i.severity}]` : ""} ${i.title}`);
  push(`  ${MUTED}${i.url}${RESET}`);
});
push();

push(`${BOLD}contact${RESET}`);
data.contact.forEach((c) => push(`  ${c.label}: ${MUTED}${c.link}${RESET}`));
push();

push(`${MUTED}try: npx laladwesh${RESET}`);
push();

// 80 columns, measured on the visible text only (ANSI escapes don't count); never a NUL byte.
const visibleLen = (s) => s.replace(/\x1b\[[0-9;]*m/g, "").length;
const safe = lines.map((l) => (visibleLen(l) <= 80 ? l : l.slice(0, 80)));
const text = `${safe.join("\n")}\n`;
if (text.includes("\u0000")) throw new Error("cli.txt: refused to write, a NUL byte was found");
fs.writeFileSync(outFile, text, "utf8");
console.log(`cli.txt: ${safe.length} lines`);
