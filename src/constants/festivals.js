// Festival mode: which festival (if any) is active right now, by the visitor's clock for fixed
// festivals, and by IST for the India-specific ones (so everyone sees the same Diwali/Holi/New
// Year window regardless of timezone). Diwali and Holi are lunar: these dates are my best
// available estimate without a live calendar lookup — worth checking before relying on a year
// that isn't 2026.
const pad = (n) => String(n).padStart(2, "0");

export const MOVABLE = {
  diwali: { 2026: "2026-11-08", 2027: "2027-10-29", 2028: "2028-10-17" },
  holi: { 2026: "2026-03-04", 2027: "2027-03-22", 2028: "2028-03-11" },
};

const FESTIVAL_NAMES = { christmas: "Christmas", newyear: "New Year", diwali: "Diwali", holi: "Holi", independence: "Independence Day", republic: "Republic Day" };

// IST is UTC+5:30, no daylight saving.
export const nowIST = (base = new Date()) => new Date(base.getTime() + (330 + base.getTimezoneOffset()) * 60000);

const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (iso, delta) => {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return ymd(dt);
};

// `local` is the visitor's own clock (fixed festivals), `ist` is the India-time version
// (New Year's cutoff, Diwali, Holi, the two national days — all IST-anchored).
export const activeFestival = (local = new Date(), ist = nowIST(local)) => {
  const lm = local.getMonth() + 1;
  const ld = local.getDate();
  if (lm === 12 && ld >= 24 && ld <= 26) return { id: "christmas", name: FESTIVAL_NAMES.christmas };

  const im = ist.getMonth() + 1;
  const id = ist.getDate();
  const ih = ist.getHours();
  if ((im === 12 && id === 31 && ih >= 18) || (im === 1 && id === 1)) return { id: "newyear", name: FESTIVAL_NAMES.newyear };
  if (im === 8 && id === 15) return { id: "independence", name: FESTIVAL_NAMES.independence };
  if (im === 1 && id === 26) return { id: "republic", name: FESTIVAL_NAMES.republic };

  const iso = ymd(ist);
  const year = ist.getFullYear();
  for (const key of Object.keys(MOVABLE)) {
    const main = MOVABLE[key][year] ?? MOVABLE[key][year - 1];
    if (!main) continue;
    if (iso >= addDays(main, -2) && iso <= addDays(main, 2)) return { id: key, name: FESTIVAL_NAMES[key] };
  }
  return null;
};

// How many days until the next festival (searching forward from `from`), for the "no festival
// today" message.
export const nextFestival = (from = new Date()) => {
  for (let i = 1; i <= 400; i++) {
    const t = new Date(from.getTime() + i * 86_400_000);
    const f = activeFestival(t, nowIST(t));
    if (f) return { ...f, days: i };
  }
  return null;
};

// A New Year countdown target: the next 1 Jan 00:00 IST, as a real Date (UTC-correct).
export const nextMidnightIST = (from = new Date()) => {
  const ist = nowIST(from);
  const year = ist.getMonth() === 11 ? ist.getFullYear() + 1 : ist.getFullYear();
  // 00:00 IST = 18:30 UTC the previous day.
  return new Date(Date.UTC(year - 1, 11, 31, 18, 30, 0));
};

export const FESTIVAL_NAME = FESTIVAL_NAMES;
