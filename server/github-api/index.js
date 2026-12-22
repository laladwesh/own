/**
 * GitHub proxy for the portfolio.
 *
 * The browser used to call api.github.com with a token baked into the JS bundle.
 * Now it calls this service instead: the token (GITHUB_TOKEN) lives only in this
 * process' environment, responses are cached (CACHE_TTL_MS, default 15 min) and
 * the last good response is served if GitHub fails.
 *
 *   GET /stats     profile numbers, contribution calendar, languages
 *   GET /prs       pull requests in the repos listed in repos.json
 *   GET /calendar  weekly contribution totals, all years (for the topographic background)
 *   GET /deploy    latest deploy workflow run
 *   GET /health
 *
 * Env: GITHUB_TOKEN (required), GITHUB_USERNAME, PORT (4002), ALLOWED_ORIGINS
 * (comma separated), CACHE_TTL_MS.
 */
import express from "express";
import cors from "cors";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

// Minimal .env loader. GITHUB_TOKEN can live in server/github-api/.env or, if it is not
// there (or empty), in the project's root .env (e.g. ~/portfolio/.env on the server). Real
// environment variables win over both files. From the root file only GITHUB_TOKEN is read.
const loadEnv = (url, only) => {
  try {
    for (const line of readFileSync(url, "utf-8").split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq <= 0) continue;
      const key = t.slice(0, eq).trim();
      if ((only && !only.includes(key)) || process.env[key]) continue;
      process.env[key] = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    /* the file is optional */
  }
};
loadEnv(new URL("./.env", import.meta.url));
loadEnv(new URL("../../.env", import.meta.url), ["GITHUB_TOKEN"]);

const PORT = Number(process.env.PORT) || 4002;
const USERNAME = process.env.GITHUB_USERNAME || "laladwesh";
const TOKEN = process.env.GITHUB_TOKEN;
const TTL = Number(process.env.CACHE_TTL_MS) || 15 * 60 * 1000;
const ORIGINS = (process.env.ALLOWED_ORIGINS || "https://avinashgupta.in").split(",").map((s) => s.trim());
const REPOS = JSON.parse(readFileSync(new URL("./repos.json", import.meta.url), "utf-8"));
const PAGE_SIZE = 100;
const MAX_PAGES = 10;

if (!TOKEN) {
  console.error("[github-api] GITHUB_TOKEN is not set. Requests will fail until it is.");
}

async function gql(query, variables = {}) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "portfolio-github-api",
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(json.errors.map((e) => e.message).join("; "));
  return json.data;
}

const STATS_QUERY = `
  query($login: String!) {
    user(login: $login) {
      followers { totalCount }
      publicRepos: repositories(privacy: PUBLIC, ownerAffiliations: OWNER) { totalCount }
      contributionsCollection {
        totalCommitContributions
        totalIssueContributions
        totalPullRequestContributions
        contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
        nodes {
          stargazerCount
          languages(first: 6, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
        }
      }
    }
  }`;

async function fetchStats() {
  const { user } = await gql(STATS_QUERY, { login: USERNAME });
  const c = user.contributionsCollection;
  const totals = {};
  let stars = 0;
  for (const r of user.repositories.nodes) {
    stars += r.stargazerCount || 0;
    for (const { size, node } of r.languages?.edges ?? []) totals[node.name] = (totals[node.name] || 0) + size;
  }
  const sum = Object.values(totals).reduce((a, b) => a + b, 0);
  const languages = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, size]) => ({ name, pct: sum ? (size / sum) * 100 : 0 }));

  return {
    repos: user.publicRepos.totalCount,
    followers: user.followers.totalCount,
    stars,
    commits: c.totalCommitContributions,
    issues: c.totalIssueContributions,
    prs: c.totalPullRequestContributions,
    totalContributions: c.contributionCalendar.totalContributions,
    weeks: c.contributionCalendar.weeks,
    languages,
    fetchedAt: new Date().toISOString(),
  };
}

const PR_QUERY = `
  query($q: String!, $after: String) {
    search(query: $q, type: ISSUE, first: ${PAGE_SIZE}, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes {
        ... on PullRequest { id title state number createdAt url additions deletions }
      }
    }
  }`;async function fetchPrs() {
  const q = `is:pr author:${USERNAME} sort:created-desc ${REPOS.map((r) => `repo:${r}`).join(" ")}`;
  const nodes = [];
  let after = null;
  for (let i = 0; i < MAX_PAGES; i++) {
    const { search } = await gql(PR_QUERY, { q, after });
    nodes.push(...search.nodes);
    if (!search.pageInfo.hasNextPage) break;
    after = search.pageInfo.endCursor;
  }
  // Closed-but-unmerged PRs are not contributions.
  return {
    prs: nodes
      .filter((n) => n.state !== "CLOSED")
      .map((n) => {
        const [, org, repo] = new URL(n.url).pathname.split("/");
        return {
          id: n.id,
          organization: org,
          repo,
          status: n.state,
          title: n.title,
          link: n.url,
          number: n.number,
          createdAt: n.createdAt,
          linesAdded: n.additions,
          linesDeleted: n.deletions,
        };
      }),
    fetchedAt: new Date().toISOString(),
  };
}

// ── calendar: weekly contribution totals, every year, for the topographic background ────────
// contributionsCollection only accepts spans of up to a year, so this fetches one year at a
// time from the account's creation year to now, then groups days into Sunday-start weeks the
// same way GitHub's own calendar does.
const CREATED_QUERY = `query($login: String!) { user(login: $login) { createdAt } }`;
const CALENDAR_YEAR_QUERY = `
  query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar { weeks { contributionDays { date contributionCount } } }
      }
    }
  }`;

async function fetchCalendarLive() {
  const { user: creator } = await gql(CREATED_QUERY, { login: USERNAME });
  const startYear = new Date(creator.createdAt).getUTCFullYear();
  const endYear = new Date().getUTCFullYear();

  const dayTotals = new Map();
  for (let y = startYear; y <= endYear; y++) {
    const from = `${y}-01-01T00:00:00Z`;
    const to = y === endYear ? new Date().toISOString() : `${y}-12-31T23:59:59Z`;
    const { user } = await gql(CALENDAR_YEAR_QUERY, { login: USERNAME, from, to });
    for (const week of user.contributionsCollection.contributionCalendar.weeks) {
      for (const day of week.contributionDays) {
        dayTotals.set(day.date, (dayTotals.get(day.date) ?? 0) + day.contributionCount);
      }
    }
  }

  const byWeek = new Map();
  for (const [date, count] of dayTotals) {
    const d = new Date(`${date}T00:00:00Z`);
    const weekStart = new Date(d);
    weekStart.setUTCDate(d.getUTCDate() - d.getUTCDay());
    const key = weekStart.toISOString().slice(0, 10);
    byWeek.set(key, (byWeek.get(key) ?? 0) + count);
  }

  let weeks = [...byWeek.entries()].map(([date, total]) => ({ date, total })).sort((a, b) => (a.date < b.date ? -1 : 1));
  const firstActive = weeks.findIndex((w) => w.total > 0);
  if (firstActive > 0) weeks = weeks.slice(firstActive); // trim leading zero weeks before any real activity
  return weeks;
}

const CALENDAR_TTL = 3 * 60 * 60 * 1000; // 3h — stale-while-revalidate, see the route below
const CALENDAR_CACHE_FILE = new URL("./.calendar-cache.json", import.meta.url);
const hashOf = (weeks) => createHash("sha1").update(JSON.stringify(weeks)).digest("hex").slice(0, 10);

let calendarState = { weeks: null, updatedAt: 0, hash: null };
let calendarRefreshing = false;

try {
  calendarState = JSON.parse(readFileSync(CALENDAR_CACHE_FILE, "utf-8"));
  console.log(`[github-api] calendar: loaded persisted cache from ${new Date(calendarState.updatedAt).toISOString()}`);
} catch {
  /* no persisted cache yet — the first request will populate one */
}

async function refreshCalendar() {
  if (calendarRefreshing) return;
  calendarRefreshing = true;
  console.log("[github-api] calendar: refreshing from GitHub…");
  try {
    const weeks = await fetchCalendarLive();
    calendarState = { weeks, updatedAt: Date.now(), hash: hashOf(weeks) };
    writeFileSync(CALENDAR_CACHE_FILE, JSON.stringify(calendarState));
    console.log(`[github-api] calendar: refreshed — ${weeks.length} weeks, hash ${calendarState.hash}`);
  } catch (err) {
    console.error(`[github-api] calendar: refresh failed (${err.message})`, err.cause ?? "");
  } finally {
    calendarRefreshing = false;
  }
}

// ── cache with stale-on-error fallback ───────────────────────────────────
const caches = new Map();
const inflight = new Map();

async function cached(key, loader, ttl = TTL) {
  const hit = caches.get(key);
  if (hit && Date.now() - hit.at < ttl) return { ...hit.data, stale: false };
  if (!inflight.has(key)) {
    inflight.set(
      key,
      loader()
        .then((data) => {
          caches.set(key, { data, at: Date.now() });
          return data;
        })
        .finally(() => inflight.delete(key))
    );
  }
  try {
    return { ...(await inflight.get(key)), stale: false };
  } catch (err) {
    if (hit) {
      console.error(`[github-api] ${key} failed (${err.message}); serving cache from ${new Date(hit.at).toISOString()}`);
      return { ...hit.data, stale: true };
    }
    throw err;
  }
}

const app = express();
app.set("trust proxy", true); // nginx sets X-Forwarded-For; needed for the rate limiter below
app.use(cors({ origin: ORIGINS }));

// Simple per-IP sliding window: 30 requests/minute. Nothing persists across a restart.
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 30;
const hits = new Map();
app.use((req, res, next) => {
  const now = Date.now();
  const arr = (hits.get(req.ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  arr.push(now);
  hits.set(req.ip, arr);
  if (arr.length > RATE_MAX) return res.status(429).json({ error: "rate limited" });
  next();
});

app.get("/health", (_req, res) => res.json({ ok: true }));

const route = (path, key, loader) =>
  app.get(path, async (_req, res) => {
    try {
      res.json(await cached(key, loader));
    } catch (err) {
      console.error(`[github-api] ${key}: ${err.message}`);
      res.status(502).json({ error: "github unavailable" });
    }
  });

route("/stats", "stats", fetchStats);
route("/prs", "prs", fetchPrs);

// GET /deploy: the latest run of the deploy workflow. Only the status, the short sha and the
// timings leave this process: no URLs, no run ids, no tokens. Cached for 5 minutes.
const DEPLOY_REPO = process.env.DEPLOY_REPO || `${USERNAME}/own`;
const DEPLOY_WORKFLOW = process.env.DEPLOY_WORKFLOW || "deploy.yml";
const DEPLOY_TTL = 5 * 60 * 1000;

async function fetchDeploy() {
  const url = `https://api.github.com/repos/${DEPLOY_REPO}/actions/workflows/${DEPLOY_WORKFLOW}/runs?per_page=1&branch=master`;
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "portfolio-github-api" };
  let res = await fetch(url, { headers: TOKEN ? { ...headers, Authorization: `Bearer ${TOKEN}` } : headers });
  // The repo is public, so a bad token can fall back to an anonymous call.
  if (res.status === 401 && TOKEN) res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
  const run = (await res.json()).workflow_runs?.[0];
  if (!run) throw new Error("no workflow runs");
  const done = run.status === "completed";
  const startedAt = run.run_started_at ?? run.created_at;
  const finishedAt = done ? run.updated_at : null;
  return {
    status: !done ? "running" : run.conclusion === "success" ? "success" : "failure",
    sha: String(run.head_sha).slice(0, 7),
    startedAt,
    durationSec: done ? Math.max(0, Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 1000)) : null,
    finishedAt,
  };
}

app.get("/deploy", async (_req, res) => {
  try {
    const { stale, ...data } = await cached("deploy", fetchDeploy, DEPLOY_TTL);
    res.json(data);
  } catch (err) {
    console.error(`[github-api] deploy: ${err.message}`);
    res.status(502).json({ error: "github unavailable" });
  }
});

// GET /calendar: weekly contribution totals for the topographic background. Always answers
// from cache immediately (even if stale); a stale cache triggers one background refresh.
app.get("/calendar", async (_req, res) => {
  if (!calendarState.weeks) await refreshCalendar(); // first ever request on this process: wait once
  else if (Date.now() - calendarState.updatedAt > CALENDAR_TTL) refreshCalendar(); // fire and forget

  if (!calendarState.weeks) return res.status(503).json({ error: "calendar unavailable" });

  res.set("Cache-Control", "public, max-age=600");
  res.json({
    weeks: calendarState.weeks,
    hash: calendarState.hash,
    updatedAt: new Date(calendarState.updatedAt).toISOString(),
    stale: Date.now() - calendarState.updatedAt > CALENDAR_TTL,
  });
});

app.listen(PORT, "127.0.0.1", () => console.log(`[github-api] listening on 127.0.0.1:${PORT}`));
