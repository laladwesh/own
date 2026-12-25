import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FALLBACK_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), "data", "portfolio.fallback.json");
const PORTFOLIO_URL = "https://avinashgupta.in/portfolio.json";

const readFallback = () => {
  try {
    if (fs.existsSync(FALLBACK_PATH)) return JSON.parse(fs.readFileSync(FALLBACK_PATH, "utf8"));
  } catch {
    /* ignore, treated as no fallback below */
  }
  return null;
};

// Tries the live site first; falls back to the bundled copy (made at publish time, see
// scripts/build-fallback.mjs) if there's no network. The only network call this CLI ever makes.
export const fetchData = async () => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(PORTFOLIO_URL, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { data, offline: false };
  } catch {
    return { data: readFallback(), offline: true };
  }
};
