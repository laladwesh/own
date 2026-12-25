// Writes public/portfolio.json: the one shared data file behind cli.txt, npx laladwesh, and
// anyone else who wants a machine-readable copy of the public parts of this site. Runs before
// `vite build` so it ships as a static file, same as the rest of public/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPortfolioData } from "./portfolio-data.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outFile = path.join(root, "public", "portfolio.json");

const data = buildPortfolioData();
fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
console.log(`portfolio.json: ${data.caseStudies.length} case studies, ${data.incidents.length} incidents, ${data.notes.length} notes`);
