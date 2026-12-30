import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FALLBACK_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), "data", "portfolio.fallback.json");
const PORTFOLIO_URL = "https://avinashgupta.in/portfolio.json";
const DEBUG = process.env.LALADWESH_DEBUG === "1";

const readFallback = () => {
  try {
    if (fs.existsSync(FALLBACK_PATH)) return JSON.parse(fs.readFileSync(FALLBACK_PATH, "utf8"));
  } catch (err) {
    if (DEBUG) console.error(`[laladwesh] reading bundled fallback failed: ${err?.message ?? err}`);
  }
  return null;
};

// Tries the live site first; falls back to the bundled copy (made at publish time, see
// scripts/build-fallback.mjs) if there's no network. The only network call this CLI ever makes.
export const fetchData = async () => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(PORTFOLIO_URL, {
      signal: controller.signal,
      redirect: "follow",
      // Some CDNs/reverse proxies (including this site's) treat a request with no User-Agent as
      // a bot and reject it, even though a browser hitting the same URL works fine. Node's fetch
      // doesn't send one by default, so set one explicitly.
      headers: { "user-agent": "laladwesh-cli (+https://avinashgupta.in)" },
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { data, offline: false };
  } catch (err) {
    if (DEBUG) console.error(`[laladwesh] live fetch failed: ${err?.message ?? err}`);
    return { data: readFallback(), offline: true };
  }
};
