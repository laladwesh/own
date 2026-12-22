// Peak names for the topographic background — every date and label here comes from data already
// on the site (achievements, experience dates, the accepted offer). Each is attached to the
// tallest real contribution week near its date; if that period was actually quiet, it's dropped
// rather than mislabeled.
import { next } from "../constants/next";
import { now } from "../constants/now";

export const median = (weeks) => {
  if (!weeks.length) return 0;
  const sorted = [...weeks].map((w) => w.total).sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

export const nearestPeak = (weeks, anchorISO, windowDays) => {
  const anchor = new Date(`${anchorISO}T00:00:00Z`).getTime();
  const win = windowDays * 86400000;
  let best = null;
  for (const w of weeks) {
    const t = new Date(`${w.date}T00:00:00Z`).getTime();
    if (Math.abs(t - anchor) > win) continue;
    if (!best || w.total > best.total) best = w;
  }
  return best;
};

// Candidate peaks: label, a short sub-label, a real anchor date, a search window around it, and
// (for the hover card) a link to what actually happened then.
const CANDIDATES = [
  {
    label: "Mt. Hacktoberfest",
    sub: "Oct 2024",
    anchor: "2024-10-01",
    window: 45,
    href: "https://github.com/swciitg/bestkc_temp",
  },
  {
    label: "Placement Ridge",
    sub: "Dec 2025",
    anchor: "2025-12-01",
    window: 45,
    href: "/projects/dday-live-portal",
  },
  {
    label: "Offer Summit",
    sub: "1 Dec 2026",
    anchor: next.offerDate,
    window: 20,
    href: "/#next",
  },
];

export function buildPeaks(weeks) {
  if (!weeks.length) return [];
  const floor = Math.max(median(weeks) * 1.5, 3);
  return CANDIDATES.map((c) => ({ ...c, week: nearestPeak(weeks, c.anchor, c.window) })).filter(
    (c) => c.week && c.week.total >= floor
  );
}

// The present: a flat "Maintenance Plain" only if the last few weeks really are quiet;
// otherwise the label is what I'm actually doing right now.
export function hereInfo(weeks) {
  if (!weeks.length) return { quiet: true, label: "Maintenance Plain" };
  const recent = weeks.slice(-3);
  const m = median(weeks);
  const quiet = recent.every((w) => w.total <= Math.max(m, 4));
  return { quiet, label: quiet ? "Maintenance Plain" : now.building };
}
