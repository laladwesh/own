// kube-sim: initial cluster state. This is clearly-labelled theatre — "kube-sim: a Kubernetes
// control loop I wrote in JavaScript" — never a real cluster. See controller.js for the tick
// logic and actions.js for what kubectl/k9s/the chaos button can do to it.
import { BUILD } from "../lib/deploy.js";
import { mulberry32, hashOf, shortId } from "./util.js";

export const NODE_COUNT = 5;
export const NODE_CPU_M = 2000; // millicores
export const NODE_MEM_MI = 4096; // Mi (4Gi)

export const DEPLOYMENT_SPECS = [
  { name: "portfolio", desired: 3, cpuRequest: 100, memRequest: 128 },
  { name: "leetcode-proxy", desired: 2, cpuRequest: 80, memRequest: 96 },
  { name: "oa-check", desired: 2, cpuRequest: 120, memRequest: 160 },
  { name: "dday-portal", desired: 2, cpuRequest: 100, memRequest: 128 },
  { name: "status-monitor", desired: 1, cpuRequest: 60, memRequest: 96 },
];

export const DEPLOYMENT_COLOR = {
  portfolio: "#0078bf",
  "leetcode-proxy": "#ff48b0",
  "oa-check": "#e8a33d",
  "dday-portal": "#3e8e7e",
  "status-monitor": "#8a6fd4",
};

const seedFromCommit = () => hashOf(BUILD?.sha || "dev");

export const createInitialState = () => {
  const rand = mulberry32(seedFromCommit());
  const nodes = Array.from({ length: NODE_COUNT }, (_, i) => ({
    name: `node-${i + 1}`,
    status: "Ready", // Ready | NotReady | SchedulingDisabled
    cpuCapacity: NODE_CPU_M,
    memCapacity: NODE_MEM_MI,
    failedAt: null,
    evicted: false,
  }));

  const replicaSets = DEPLOYMENT_SPECS.map((d) => ({
    id: `${d.name}-${shortId(rand, 4)}`,
    deployment: d.name,
    image: `${d.name}:v1`,
    revision: 1,
    desired: d.desired,
    createdAt: Date.now(),
  }));

  const deployments = DEPLOYMENT_SPECS.map((d) => ({ ...d, image: `${d.name}:v1` }));

  return {
    tick: 0,
    startedAt: Date.now(),
    rand,
    nodes,
    deployments,
    replicaSets,
    pods: [],
    events: [],
    activityLoad: 0,
    eventSeq: 0,
  };
};
