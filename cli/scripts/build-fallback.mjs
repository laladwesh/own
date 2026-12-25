// Regenerates cli/src/data/portfolio.fallback.json from the main site's own build-time data, so
// the CLI has something to show when it can't reach avinashgupta.in. Run from a full checkout of
// the repo (this is what `prepublishOnly` does before every publish) — it reaches up to the
// repo's own scripts/, so it won't work from an installed copy of just the `cli/` package alone.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");
const outFile = path.join(here, "..", "src", "data", "portfolio.fallback.json");

const { buildPortfolioData } = await import(path.join(repoRoot, "scripts", "portfolio-data.mjs"));
const data = buildPortfolioData();
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
console.log(`cli fallback: ${outFile}`);
