// Festival mode: on/off and a preview override, both remembered for the session only. Same
// non-React pub/sub shape as the other stores (presence, chaos).
import { activeFestival, FESTIVAL_NAME } from "../constants/festivals";

const OFF_KEY = "festival-off";
const PREVIEW_KEY = "festival-preview";

const readOff = () => {
  try {
    return sessionStorage.getItem(OFF_KEY) === "1";
  } catch {
    return false;
  }
};
const readPreview = () => {
  try {
    return sessionStorage.getItem(PREVIEW_KEY) || null;
  } catch {
    return null;
  }
};

let state = { enabled: !readOff(), preview: readPreview() };
const listeners = new Set();
export const getFestivalFlags = () => state;
export const subscribeFestivalFlags = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const patch = (p) => {
  state = { ...state, ...p };
  listeners.forEach((fn) => fn());
};

export const setFestivalEnabled = (on) => {
  try {
    if (on) sessionStorage.removeItem(OFF_KEY);
    else sessionStorage.setItem(OFF_KEY, "1");
  } catch {
    /* ignore */
  }
  patch({ enabled: on });
};

export const setFestivalPreview = (id) => {
  try {
    if (id) sessionStorage.setItem(PREVIEW_KEY, id);
    else sessionStorage.removeItem(PREVIEW_KEY);
  } catch {
    /* ignore */
  }
  patch({ preview: id });
};

// The festival actually in effect right now: a preview override, the real date, or none.
export const currentFestival = () => {
  if (!state.enabled) return null;
  if (state.preview) return { id: state.preview, name: FESTIVAL_NAME[state.preview] ?? state.preview, previewing: true };
  return activeFestival();
};
