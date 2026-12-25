// Writes public/cli.txt: an ANSI-coloured terminal page for `curl -L avinashgupta.in/cli.txt`.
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
const RED = "\x1b[31m";

const severityColor = (severity) => (severity === "SEV-1" ? RED : severity === "SEV-2" ? AMBER : WHITE);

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

ART.forEach((row) => push(`${AMBER}${BOLD}${row}${RESET}`));
push();
push(`${BOLD}${WHITE}${data.name}${RESET}`);
push(`${MUTED}${data.roleLine}${RESET}`);
push(`${MUTED}${data.highlight}${RESET}`);
push();
const nextYear = (data.next.joining.match(/\d{4}/) || [""])[0];
push(`${BOLD}${AMBER}next${RESET}${CYAN}:${RESET} ${data.next.role} @ ${data.next.company}${nextYear ? ` (${nextYear})` : ""}`);
push();

push(`${BOLD}${AMBER}case studies${RESET}`);
data.featured.caseStudies.forEach((c) => {
  push(`  ${WHITE}${c.title}${RESET}`);
  push(`  ${MUTED}${CYAN}${c.url}${RESET}`);
});
push();

push(`${BOLD}${AMBER}incidents${RESET}`);
data.featured.incidents.forEach((i) => {
  const sev = i.severity ? `${severityColor(i.severity)}[${i.severity}]${RESET} ` : "";
  push(`  ${CYAN}${i.id}${RESET} ${sev}${i.title}`);
  push(`  ${MUTED}${CYAN}${i.url}${RESET}`);
});
push();

push(`${BOLD}${AMBER}contact${RESET}`);
data.contact.forEach((c) => push(`  ${c.label}: ${MUTED}${CYAN}${c.link}${RESET}`));
push();

push(`${MUTED}try: npx laladwesh${RESET}`);
push(`${MUTED}or:  curl -L avinashgupta.in/cli.txt   (Windows: curl.exe -L ...)${RESET}`);
push();

// 80 columns, measured on the visible text only (ANSI escapes don't count); never cut mid-word —
// trim at the last space and mark it with "…" instead. Never a NUL byte either.
const ANSI_RE = /\x1b\[[0-9;]*m/g;
const visibleLen = (s) => s.replace(ANSI_RE, "").length;

const truncate = (line) => {
  if (visibleLen(line) <= 80) return line;
  // Walk the string keeping ANSI escapes intact, stop once 79 visible columns are used (room for
  // the ellipsis), then back up to the last space so no word is cut in half.
  let visible = 0;
  let cut = line.length;
  for (let i = 0; i < line.length; ) {
    const rest = line.slice(i);
    const m = rest.match(ANSI_RE);
    if (m && rest.startsWith(m[0])) {
      i += m[0].length;
      continue;
    }
    if (visible >= 79) {
      cut = i;
      break;
    }
    visible += 1;
    i += 1;
  }
  const head = line.slice(0, cut);
  const lastSpace = head.lastIndexOf(" ");
  const trimmed = lastSpace > 0 ? head.slice(0, lastSpace) : head;
  return `${trimmed}\u2026${RESET}`;
};

const safe = lines.map(truncate);
const text = `${safe.join("\n")}\n`;
if (text.includes("\u0000")) throw new Error("cli.txt: refused to write, a NUL byte was found");
fs.writeFileSync(outFile, text, "utf8");
console.log(`cli.txt: ${safe.length} lines`);
