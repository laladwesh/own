// Real current moon phase, computed from the date — no API, no lookup table of positions.
const SYNODIC_DAYS = 29.530588853;
const REF_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14, 0); // a known new moon, any will do as an anchor

// 0 = new, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter, back to 1 = new.
export function moonPhase(date = new Date()) {
  const days = (date.getTime() - REF_NEW_MOON) / 86400000;
  const frac = ((days % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS;
  return frac / SYNODIC_DAYS;
}

const NAMES = [
  [0.02, "New Moon"],
  [0.23, "Waxing Crescent"],
  [0.27, "First Quarter"],
  [0.48, "Waxing Gibbous"],
  [0.52, "Full Moon"],
  [0.73, "Waning Gibbous"],
  [0.77, "Last Quarter"],
  [0.98, "Waning Crescent"],
  [1.01, "New Moon"],
];

export function moonPhaseName(phase) {
  for (const [upTo, name] of NAMES) if (phase <= upTo) return name;
  return "New Moon";
}

// Whether a point (nx, ny), normalised to the unit disc (-1..1, inside x²+y²≤1), falls on the
// lit side of the terminator for this phase. Northern-hemisphere convention: waxing lights the
// right side first, waning empties it last.
export function isMoonPointLit(nx, ny, phase) {
  const theta = phase * 2 * Math.PI;
  const a = Math.cos(theta);
  const edge = Math.sqrt(Math.max(0, 1 - ny * ny));
  return Math.sin(theta) >= 0 ? nx >= a * edge : nx <= -a * edge;
}
