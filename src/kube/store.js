// kube-sim's single shared cluster: one state object, ticking every second for as long as the
// tab is visible, regardless of which component (the mesh, kubectl, k9s) is reading it. Same
// non-React pub/sub shape as the other stores (presence, chaos, festival).
import { createInitialState } from "./state.js";
import { tick as advance } from "./controller.js";
import * as actions from "./actions.js";
import { discover } from "../terminal/discovery.js";

const state = createInitialState();
const listeners = new Set();

export const getKube = () => state;
export const subscribeKube = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const notify = () => listeners.forEach((fn) => fn());

let intervalId = null;
const startTicking = () => {
  if (intervalId) return;
  intervalId = setInterval(() => {
    advance(state);
    notify();
  }, 1000);
};
const stopTicking = () => {
  clearInterval(intervalId);
  intervalId = null;
};
if (typeof document !== "undefined") {
  startTicking();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopTicking();
    else startTicking();
  });
}

// Scrolling/clicking on the page adds a little simulated load (read by `kubectl top`).
export const addActivityLoad = (amount) => {
  state.activityLoad = Math.min(100, state.activityLoad + amount);
};

const wrap = (fn) => (...args) => {
  const result = fn(state, ...args);
  notify();
  return result;
};

export const kubeActions = {
  scale: wrap(actions.scaleDeployment),
  setImage: wrap(actions.setImage),
  rolloutRestart: wrap(actions.rolloutRestart),
  deletePod: (name) => {
    const result = actions.deletePod(state, name);
    if (result.ok) discover("kube-heal");
    notify();
    return result;
  },
  cordon: (name) => wrap(actions.cordonNode)(name, true),
  uncordon: (name) => wrap(actions.cordonNode)(name, false),
  drain: (name) => {
    const result = actions.drainNode(state, name);
    if (result.ok) discover("kube-drain");
    notify();
    return result;
  },
  failNode: wrap(actions.failNode),
  killRandomPods: wrap(actions.killRandomPods),
};

export const kubeSetImageWithAchievement = (name, tag) => {
  const result = kubeActions.setImage(name, tag);
  if (result.ok) discover("kube-rollout");
  return result;
};
