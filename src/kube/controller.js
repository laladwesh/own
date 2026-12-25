// kube-sim's control loop: reconcile desired vs actual, schedule Pending pods onto the best
// node, advance each pod's lifecycle, recover from a node going NotReady, and ratchet a rolling
// update one pod at a time (maxSurge 1, maxUnavailable 0). Call `tick(state)` once a second.
import { shortId } from "./util.js";

const FAILED_SCHEDULE_RETRY_TICKS = 4;
const CRASH_CHANCE = 0.03;
const TERMINATE_MS = 1000;

const emit = (state, type, reason, object, message) => {
  state.eventSeq += 1;
  state.events.push({ id: state.eventSeq, t: Date.now(), type, reason, object, message });
  if (state.events.length > 200) state.events.splice(0, state.events.length - 200);
};

const activePods = (state, filterFn) => state.pods.filter((p) => p.phase !== "Terminating" && filterFn(p));

const nodeFree = (state, node) => {
  const onNode = activePods(state, (p) => p.node === node.name);
  const cpuUsed = onNode.reduce((a, p) => a + p.cpuRequest, 0);
  const memUsed = onNode.reduce((a, p) => a + p.memRequest, 0);
  return { cpu: node.cpuCapacity - cpuUsed, mem: node.memCapacity - memUsed };
};

const createPod = (state, rs, dep) => {
  const name = `${dep.name}-${rs.id.split("-").pop()}-${shortId(state.rand, 5)}`;
  state.pods.push({
    name,
    deployment: dep.name,
    rsId: rs.id,
    phase: "Pending",
    restarts: 0,
    phaseSince: Date.now(),
    createdAt: Date.now(),
    node: null,
    cpuRequest: dep.cpuRequest,
    memRequest: dep.memRequest,
    image: rs.image,
    lastFailedScheduleTick: null,
    crashAt: null,
    crashRolled: false,
  });
  emit(state, "Normal", "Created", name, `Created pod: ${name}`);
  return name;
};

const terminatePod = (state, pod) => {
  pod.phase = "Terminating";
  pod.phaseSince = Date.now();
  emit(state, "Normal", "Killing", pod.name, `Stopping container ${pod.deployment}`);
};

// A rollout in progress (2 active ReplicaSets for the same deployment): ratchet one pod at a
// time, never going below `desired` Running and never more than `desired + 1` in flight.
const reconcileRollout = (state, dep, rss) => {
  const oldRs = rss[rss.length - 2];
  const newRs = rss[rss.length - 1];
  const oldPods = activePods(state, (p) => p.rsId === oldRs.id);
  const newPods = activePods(state, (p) => p.rsId === newRs.id);
  const newRunning = newPods.filter((p) => p.phase === "Running").length;
  const total = oldPods.length + newPods.length;

  if (total < dep.desired + 1 && newPods.length < dep.desired) createPod(state, newRs, dep);

  const available = newRunning + oldPods.length;
  if (oldPods.length > 0 && available > dep.desired) terminatePod(state, oldPods[0]);

  if (oldPods.length === 0 && newPods.length >= dep.desired && !oldRs.done) {
    oldRs.done = true;
    oldRs.desired = 0;
    emit(state, "Normal", "ScalingReplicaSet", dep.name, `Scaled down replica set ${oldRs.id} to 0`);
  }
};

const reconcile = (state) => {
  for (const dep of state.deployments) {
    const rss = state.replicaSets.filter((r) => r.deployment === dep.name && !r.done);
    if (rss.length >= 2) {
      reconcileRollout(state, dep, rss);
      continue;
    }
    const rs = rss[rss.length - 1];
    if (!rs) continue;
    const mine = activePods(state, (p) => p.rsId === rs.id);
    const diff = rs.desired - mine.length;
    if (diff > 0) {
      for (let i = 0; i < diff; i++) createPod(state, rs, dep);
    } else if (diff < 0) {
      mine.slice(diff).forEach((p) => terminatePod(state, p));
    }
  }
};

const scheduler = (state) => {
  const pending = state.pods.filter((p) => p.phase === "Pending" && !p.node);
  for (const pod of pending) {
    const candidates = state.nodes
      .filter((n) => n.status === "Ready")
      .map((n) => ({ node: n, free: nodeFree(state, n) }))
      .filter((c) => c.free.cpu >= pod.cpuRequest && c.free.mem >= pod.memRequest)
      .sort((a, b) => b.free.cpu - a.free.cpu);

    if (!candidates.length) {
      if (pod.lastFailedScheduleTick === null || state.tick - pod.lastFailedScheduleTick > FAILED_SCHEDULE_RETRY_TICKS) {
        emit(state, "Warning", "FailedScheduling", pod.name, `0/${state.nodes.length} nodes available: insufficient cpu`);
        pod.lastFailedScheduleTick = state.tick;
      }
      continue;
    }

    const node = candidates[0].node;
    pod.node = node.name;
    pod.phase = "ContainerCreating";
    pod.phaseSince = Date.now();
    pod.creatingDurMs = 1000 + Math.floor(state.rand() * 1000);
    emit(state, "Normal", "Scheduled", pod.name, `Successfully assigned default/${pod.name} to ${node.name}`);
  }
};

const kubelet = (state) => {
  const t = Date.now();
  for (const pod of state.pods) {
    if (pod.phase === "ContainerCreating" && t - pod.phaseSince >= (pod.creatingDurMs ?? 1500)) {
      pod.phase = "Running";
      pod.phaseSince = t;
      emit(state, "Normal", "Pulling", pod.name, `Pulling image "${pod.image}"`);
      emit(state, "Normal", "Started", pod.name, `Started container ${pod.deployment}`);
      continue;
    }
    if (pod.phase === "Running" && !pod.crashRolled) {
      pod.crashRolled = true;
      if (state.rand() < CRASH_CHANCE) pod.crashAt = t + 2000 + state.rand() * 4000;
    }
    if (pod.phase === "Running" && pod.crashAt && t >= pod.crashAt) {
      pod.phase = "CrashLoopBackOff";
      pod.phaseSince = t;
      pod.restarts += 1;
      pod.crashAt = null;
      pod.crashRolled = false;
      emit(state, "Warning", "BackOff", pod.name, `Back-off restarting failed container ${pod.deployment}`);
      continue;
    }
    if (pod.phase === "CrashLoopBackOff") {
      const backoffMs = Math.min(16000, 1000 * 2 ** pod.restarts);
      if (t - pod.phaseSince >= backoffMs) {
        pod.phase = "ContainerCreating";
        pod.phaseSince = t;
        pod.creatingDurMs = 1000 + state.rand() * 1000;
      }
      continue;
    }
    if (pod.phase === "Terminating" && t - pod.phaseSince >= TERMINATE_MS) pod.remove = true;
  }
  if (state.pods.some((p) => p.remove)) state.pods = state.pods.filter((p) => !p.remove);
};

const nodeFailureRecovery = (state) => {
  const t = Date.now();
  for (const node of state.nodes) {
    if (node.status !== "NotReady") {
      node.failedAt = null;
      node.evicted = false;
      continue;
    }
    if (node.failedAt === null) node.failedAt = t;
    if (t - node.failedAt >= 5000 && !node.evicted) {
      node.evicted = true;
      state.pods.forEach((p) => {
        if (p.node === node.name && p.phase !== "Terminating") {
          emit(state, "Warning", "Evicted", p.name, `Pod evicted: node ${node.name} is NotReady`);
          terminatePod(state, p);
          p.node = null;
        }
      });
    }
  }
};

export const tick = (state) => {
  state.tick += 1;
  nodeFailureRecovery(state);
  reconcile(state);
  scheduler(state);
  kubelet(state);
  state.activityLoad = Math.max(0, state.activityLoad - 2);
};
