// Shared build-time data for the "portfolio from any terminal" family: public/portfolio.json,
// public/cli.txt, and the npx CLI's offline fallback copy. Reads the same plain constants and
// markdown content the site itself renders — nothing here is separate or hand-maintained.
// Deliberately not importing src/constants/index.js: it pulls in image assets Vite resolves but
// a plain Node script can't, so the few bits of public contact data this needs are duplicated
// here instead (same values shown on the site itself).
import { aboutMe } from "../src/constants/profile.js";
import { SITE as siteOrigin } from "../src/lib/seo.js";
import { now } from "../src/constants/now.js";
import { next } from "../src/constants/next.js";
import { oaCheckStats } from "../src/constants/oaCheck.js";
import { placements } from "../src/constants/placements.js";
import { incidents } from "../src/lib/incidents.js";
import { loadCaseStudies } from "./case-studies.mjs";
import { loadNotes } from "./notes.mjs";
import { mailto } from "../src/lib/email.js";

export const SITE = siteOrigin;

// Same values shown in src/constants/index.js's socialMedia — duplicated here on purpose (see
// the import note above). The email itself comes from the shared helper, so it only lives in one
// place in source.
const CONTACT = [
  { label: "Email", link: mailto() },
  { label: "GitHub", link: "https://github.com/laladwesh" },
  { label: "LinkedIn", link: "https://www.linkedin.com/in/avinash-gupta-58171828a/" },
];

// Same batch/degree shown in src/constants/profile.js's tagLine and educationList (that second
// one lives in the same risky constants/index.js module — duplicated here for the same reason).
const PROGRAM = "ECE '27";
const fmtNum = (n) => n.toLocaleString("en-US");

// Same publish order as src/lib/caseStudies.js's ORDER — kept in sync by hand since that file
// can't be imported here (it pulls in the Vite-only virtual:case-studies module).
const CASE_STUDY_ORDER = ["placement-season-2026", "oa-check", "intern-portal", "dday-live-portal", "status-monitor"];
const rank = (slug) => (CASE_STUDY_ORDER.includes(slug) ? CASE_STUDY_ORDER.indexOf(slug) : CASE_STUDY_ORDER.length);

const FEATURED_CASE_STUDY_SLUGS = ["placement-season-2026", "oa-check", "intern-portal"];
const FEATURED_INCIDENT_IDS = ["INC-001", "INC-007", "INC-002"];

// Picks items by exact key first (in the order given), then fills any remaining slots from the
// rest of the list in publish order — so a missing slug/id degrades to "newest published" instead
// of shrinking the featured list.
const pickFeatured = (list, wantedKeys, keyOf, orderOf) => {
  const byKey = new Map(list.map((item) => [keyOf(item), item]));
  const ranked = [...list].sort((a, b) => orderOf(a) - orderOf(b));
  const chosen = [];
  const used = new Set();
  for (const key of wantedKeys) {
    const item = byKey.get(key);
    if (item && !used.has(key)) {
      chosen.push(item);
      used.add(key);
    }
  }
  for (const item of ranked) {
    if (chosen.length >= wantedKeys.length) break;
    const key = keyOf(item);
    if (!used.has(key)) {
      chosen.push(item);
      used.add(key);
    }
  }
  return chosen.slice(0, wantedKeys.length);
};

export const buildPortfolioData = () => {
  const caseStudies = loadCaseStudies()
    .map((c) => ({ slug: c.slug, title: c.title, summary: c.summary, url: `${SITE}/projects/${c.slug}` }));

  const incidentList = incidents.map((i) => ({
    id: i.id,
    severity: i.severity ?? null,
    title: i.title,
    url: `${SITE}/incidents/${i.id}`,
  }));

  const notes = loadNotes()
    .map((n) => ({ slug: n.slug, title: n.title, date: n.date, url: `${SITE}/notes/${n.slug}` }));

  const contact = CONTACT;

  // "Lead Student Coordinator @ CCD, IIT Guwahati · ECE '27" — built from now.working (which
  // reads "<title>, <org>"), not hand-typed.
  const [workTitle, workOrg] = now.working.split(/,\s*/);
  const roleLine = `${workTitle} @ ${workOrg ?? now.working} \u00b7 ${PROGRAM}`;
  const highlight = `${fmtNum(placements.latest.placed)} placed in phase 1 \u00b7 ${fmtNum(oaCheckStats.total)} OA checks \u00b7 ${incidents.length} incidents survived`;

  const featured = {
    caseStudies: pickFeatured(caseStudies, FEATURED_CASE_STUDY_SLUGS, (c) => c.slug, (c) => rank(c.slug)),
    incidents: pickFeatured(incidentList, FEATURED_INCIDENT_IDS, (i) => i.id, (i) => incidentList.indexOf(i)),
  };

  return {
    site: SITE,
    generatedAt: new Date().toISOString(),
    name: aboutMe.name,
    role: aboutMe.tagLine,
    roleLine,
    highlight,
    now: { building: now.building, learning: now.learning, working: now.working, nextShort: now.nextShort, updated: now.updated },
    next: { company: next.company, team: next.team, role: next.role, location: next.location, joining: next.joining, status: next.status, website: next.website ?? null },
    caseStudies,
    incidents: incidentList,
    featured,
    notes,
    contact,
    placements: { latest: placements.latest, asOf: placements.report.asOf },
    oaCheck: { total: oaCheckStats.total, passed: oaCheckStats.passed, failed: oaCheckStats.failed, asOf: oaCheckStats.asOf },
  };
};
