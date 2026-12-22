// Real placement numbers for Season 2026, Phase 1. Update the raw counts and dates below; every
// percentage and phrase that uses them (the case study, the split-flap board, the homepage card,
// neofetch, /summary) is worked out here, not typed by hand. Same shape as src/constants/oaCheck.js.
export const placements = {
  // The newest figure, as of the date below — ahead of the Dec 10 report.
  latest: { placed: 819, asOf: "2026-12-22" },
  // The last official report: raw counts only, everything else below is derived from these.
  report: {
    asOf: "2026-12-10",
    registered: 1653,
    appeared: 1504,
    placed: 814,
    btech: { registered: 880, placed: 624 },
    lastYear: { sameDateDate: "2025-12-10", sameDatePlaced: 702, wholeSeasonDate: "2026-06-30", wholeSeasonPlaced: 1004 },
    file: "/reports/CCD_Stats_Dec10_2026.pdf",
  },
};

const R = placements.report;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parts = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m: m - 1, d };
};
export const fmtDate = (iso) => {
  const { y, m, d } = parts(iso);
  return `${d} ${MONTHS[m]} ${y}`;
};

export const fmtNum = (n) => n.toLocaleString("en-US");
export const pct = (n, total) => Math.round((n / total) * 100);

export const placedVsRegisteredPct = () => pct(R.placed, R.registered); // ~49, "about half"
export const placedVsAppearedPct = () => pct(R.placed, R.appeared);
export const btechPct = () => pct(R.btech.placed, R.btech.registered);
export const aheadOfLastYearPct = () => Math.round(((R.placed - R.lastYear.sameDatePlaced) / R.lastYear.sameDatePlaced) * 100);
export const vsLastSeasonPct = () => pct(R.placed, R.lastYear.wholeSeasonPlaced);

// Approved phrasings — use these, not a raw "50%+" or an unrounded decimal.
export const aboutHalfLine = () => "about half";
export const aheadOfLastYearLine = () => `${aheadOfLastYearPct()}% ahead of last year, at the 10 Dec count`;
export const vsLastSeasonLine = () => `about ${vsLastSeasonPct()}% of last year's entire season, before Phase 2`;
