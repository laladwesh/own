// Shared access to the live contribution calendar (GET /api/github/calendar), used by both the
// topographic background and the terminal `map` command so there's only ever one request per
// page load. Results are mirrored to localStorage so the next visit can draw instantly while a
// fresh copy loads in the background.
import { getJson } from "../lib/api";

const LS_KEY = "topo-calendar-v1";

export function readCachedCalendar() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedCalendar(data) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked — just no instant-draw next visit */
  }
}

let inflight = null;

export function fetchCalendar() {
  if (!inflight) {
    inflight = getJson("/api/github/calendar")
      .then((data) => {
        writeCachedCalendar(data);
        return data;
      })
      .catch((err) => {
        inflight = null; // let the next caller retry
        throw err;
      });
  }
  return inflight;
}

// Runs `fn` once the browser is idle after first paint (or soon after, on browsers without
// requestIdleCallback), so the fetch never competes with first-paint work.
export function onIdle(fn) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(fn, { timeout: 2000 });
  else setTimeout(fn, 300);
}
