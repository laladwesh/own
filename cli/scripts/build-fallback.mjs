// Regenerates cli/src/data/portfolio.fallback.json from the main site's own build-time data, so
// the CLI has something to show when it can't reach avinashgupta.in. Run from a full checkout of
// the repo (this is what `prepublishOnly` does before every publish) — it reaches up to the
// repo's own scripts/, so it won't work from an installed copy of just the `cli/` package alone.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");
const outFile = path.join(here, "..", "src", "data", "portfolio.fallback.json");

// On Windows, dynamic import() rejects a raw "C:\..." path (ERR_UNSUPPORTED_ESM_URL_SCHEME) —
// it needs a proper file:// URL, which pathToFileURL builds correctly on every OS.
const { buildPortfolioData } = await import(pathToFileURL(path.join(repoRoot, "scripts", "portfolio-data.mjs")).href);
const data = buildPortfolioData();
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
console.log(`cli fallback: ${outFile}`);
