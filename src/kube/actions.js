// kube-sim's mutations: what kubectl, k9s and the chaos button are allowed to do to the cluster
// state. Each returns a short result the caller can turn into an event/message; the next tick()
// picks up the consequences (the actual rollout ratcheting lives in controller.js).
import { shortId } from "./util.js";

export const scaleDeployment = (state, name, replicas) => {
  const dep = state.deployments.find((d) => d.name === name);
  if (!dep) return { ok: false, message: `deployment.apps "${name}" not found` };
  const n = Math.max(1, Math.min(8, Math.round(replicas)));
  dep.desired = n;
  const rs = state.replicaSets.filter((r) => r.deployment === name && !r.done).pop();
  if (rs) rs.desired = n;
  return { ok: true, message: `deployment.apps/${name} scaled to ${n}` };
};

export const setImage = (state, name, tag) => {
  const dep = state.deployments.find((d) => d.name === name);
  if (!dep) return { ok: false, message: `deployment.apps "${name}" not found` };
  const prevRs = state.replicaSets.filter((r) => r.deployment === name).pop();
  dep.image = `${name}:${tag}`;
  state.replicaSets.push({
    id: `${name}-${shortId(state.rand, 4)}`,
    deployment: name,
    image: dep.image,
    revision: (prevRs?.revision ?? 1) + 1,
    desired: dep.desired,
    createdAt: Date.now(),
  });
  return { ok: true, message: `deployment.apps/${name} image updated to ${dep.image}` };
};

export const rolloutRestart = (state, name) => {
  const dep = state.deployments.find((d) => d.name === name);
  if (!dep) return { ok: false, message: `deployment.apps "${name}" not found` };
  const [, ...rest] = dep.image.split(":");
  const tag = (rest.join(":") || "v1").replace(/-r\d*$/, "");
  const restartNum = (dep.image.match(/-r(\d+)$/)?.[1] ? Number(dep.image.match(/-r(\d+)$/)[1]) : 0) + 1;
  return setImage(state, name, `${tag}-r${restartNum}`);
};

// The classic joke stays exactly as it was: `kubectl delete pod avinash` (handled by the
// terminal command before this ever runs) — this is for real simulated pods only.
export const deletePod = (state, podName) => {
  const pod = state.pods.find((p) => p.name === podName && p.phase !== "Terminating");
  if (!pod) return { ok: false, message: `pods "${podName}" not found` };
  pod.phase = "Terminating";
  pod.phaseSince = Date.now();
  return { ok: true, message: `pod "${podName}" deleted` };
};

export const cordonNode = (state, name, on) => {
  const node = state.nodes.find((n) => n.name === name);
  if (!node) return { ok: false, message: `node "${name}" not found` };
  if (node.status === "NotReady") return { ok: false, message: `node/${name} is NotReady` };
  node.status = on ? "SchedulingDisabled" : "Ready";
  return { ok: true, message: `node/${name} ${on ? "cordoned" : "uncordoned"}` };
};

export const drainNode = (state, name) => {
  const node = state.nodes.find((n) => n.name === name);
  if (!node) return { ok: false, message: `node "${name}" not found` };
  node.status = "SchedulingDisabled";
  const t = Date.now();
  state.pods.forEach((p) => {
    if (p.node === name && p.phase !== "Terminating") {
      p.phase = "Terminating";
      p.phaseSince = t;
      p.node = null;
    }
  });
  return { ok: true, message: `node/${name} drained` };
};

// Used by the chaos button tie-in and by anything else that wants a node to misbehave for a
// while; it recovers on its own (see controller.js's nodeFailureRecovery, which only evicts
// after 5s — this timer just brings the node back up afterwards).
export const failNode = (state, name, durationMs = 10_000) => {
  const node = state.nodes.find((n) => n.name === name);
  if (!node) return { ok: false, message: `node "${name}" not found` };
  node.status = "NotReady";
  node.failedAt = null;
  node.evicted = false;
  setTimeout(() => {
    if (node.status === "NotReady") {
      node.status = "Ready";
      node.failedAt = null;
      node.evicted = false;
    }
  }, durationMs);
  return { ok: true, message: `node/${name} is NotReady` };
};

// Kills 2-3 random running pods (for the chaos tie-in).
export const killRandomPods = (state, count = 3) => {
  const running = state.pods.filter((p) => p.phase === "Running");
  const victims = [...running].sort(() => state.rand() - 0.5).slice(0, count);
  victims.forEach((p) => {
    p.phase = "Terminating";
    p.phaseSince = Date.now();
  });
  return victims.map((p) => p.name);
};
