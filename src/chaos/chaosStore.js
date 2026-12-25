// Chaos mode: a client-side-only simulated incident. Nothing here ever calls, stops or changes
// any real service — it only picks a real service NAME to display and makes up the rest.
// Same non-React, pub/sub shape as src/presence/store.js.
import { loadStatus } from "../lib/status";
import { getKube, kubeActions } from "../kube/store";

const RATE_KEY = "chaos-last-run";
const FALLBACK_SERVICES = ["github-api", "leetcode-api", "status-api", "presence-api"];

let state = {
  phase: "idle", // idle | covered | running | resolved
  serviceName: null,
  startedAt: null,
  resolvedAt: null,
  timeline: [], // { t: ms since start, text }
  mttr: null,
};

const listeners = new Set();
export const getChaos = () => state;
export const subscribeChaos = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const patch = (p) => {
  state = { ...state, ...p };
  listeners.forEach((fn) => fn());
};

export const canTriggerChaos = () => {
  try {
    const last = Number(sessionStorage.getItem(RATE_KEY) || 0);
    return Date.now() - last > 60_000;
  } catch {
    return true;
  }
};

export const liftCover = () => {
  if (state.phase === "idle") patch({ phase: "covered" });
};

const pickServiceName = () =>
  loadStatus()
    .then((list) => (list?.length ? list[Math.floor(Math.random() * list.length)].name : FALLBACK_SERVICES[Math.floor(Math.random() * FALLBACK_SERVICES.length)]))
    .catch(() => FALLBACK_SERVICES[Math.floor(Math.random() * FALLBACK_SERVICES.length)]);

const push = (startedAt, text) => {
  // Only append if this event's run is still the current one (a reseed/reload clears timeline).
  if (state.startedAt !== startedAt) return;
  patch({ timeline: [...state.timeline, { t: Date.now() - startedAt, text }] });
};

export const triggerChaos = () => {
  if (!canTriggerChaos()) return false;
  try {
    sessionStorage.setItem(RATE_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
  const startedAt = Date.now();
  patch({ phase: "running", serviceName: null, startedAt, resolvedAt: null, timeline: [], mttr: null });

  // kube-sim tie-in: the chaos button also roughs up the simulated cluster — it heals itself,
  // same as the "real" incident above does.
  kubeActions.killRandomPods(2 + Math.round(Math.random()));
  const readyNode = getKube().nodes.find((n) => n.status === "Ready");
  if (readyNode) kubeActions.failNode(readyNode.name, 10_000);

  pickServiceName().then((name) => {
    if (state.startedAt !== startedAt) return; // superseded
    patch({ serviceName: name });
    push(startedAt, `[ALERT] ${name} health check failed`);

    setTimeout(() => push(startedAt, "[ALERT] p99 latency > 2000ms"), 1500);
    setTimeout(() => push(startedAt, "[PAGE]  on-call: avinash (it's always avinash)"), 3000);
    setTimeout(() => push(startedAt, `[AUTO]  restarting ${name}... attempt 1/3`), 4500);
    setTimeout(() => push(startedAt, `[AUTO]  restarting ${name}... attempt 2/3`), 9000);
    setTimeout(() => push(startedAt, `[AUTO]  restarting ${name}... attempt 3/3`), 13500);

    const resolveAfter = 16000 + Math.random() * 6000; // 16-22s after the service name resolves
    setTimeout(() => {
      if (state.startedAt !== startedAt) return;
      const resolvedAt = Date.now();
      push(startedAt, `[AUTO]  ${name} healthy again`);
      patch({ phase: "resolved", resolvedAt, mttr: (resolvedAt - startedAt) / 1000 });
    }, resolveAfter);
  });

  return true;
};

export const dismissChaos = () => patch({ phase: "idle", serviceName: null, startedAt: null, resolvedAt: null, timeline: [], mttr: null });
