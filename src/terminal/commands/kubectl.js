import { useEffect, useState } from "react";
import { h } from "../h.js";
import { Cell, Lines, Muted, Run } from "../ui.jsx";
import { Timeline } from "../funUi.jsx";
import { extraCurricular, projects } from "../../constants/index.js";
import { next } from "../../constants/next.js";
import { describeObject, projectStatus } from "../../lib/data.js";
import { slug } from "../../lib/util.js";
import { caseStudies } from "../../lib/caseStudies.js";
import { linesToText, yamlLines } from "../../lib/yaml.js";
import { getKube, kubeActions, subscribeKube, kubeSetImageWithAchievement } from "../../kube/store.js";

const header = (cells) => h("span", { className: "term-muted" }, ...cells.map(([w, t], i) => h(Cell, { key: i, w }, t)));

// ───────────────────── kube-sim: a Kubernetes control loop I wrote in JavaScript ─────────────────────
// Everything below this line is a client-side simulation. It never calls, stops or changes a real
// cluster, service or server — see src/kube/ for the whole engine.
const age = (ts) => {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};

const RESOURCES = {
  pods: "pods", pod: "pods", po: "pods",
  nodes: "nodes", node: "nodes", no: "nodes",
  deploy: "deploy", deployment: "deploy", deployments: "deploy",
  rs: "rs", replicaset: "rs", replicasets: "rs",
  events: "events", event: "events", ev: "events",
  projects: "projects", project: "projects",
  cronjobs: "cronjobs", cronjob: "cronjobs",
};

const unknownResource = (kind) => h(Muted, null, `error: the server doesn't have a resource type "${kind}"`);

const getPods = (wide) => {
  const kube = getKube();
  return h(Lines, {
    lines: [
      wide
        ? header([[34, "NAME"], [10, "READY"], [20, "STATUS"], [10, "RESTARTS"], [8, "AGE"], [10, "NODE"]])
        : header([[34, "NAME"], [10, "READY"], [20, "STATUS"], [10, "RESTARTS"], [8, "AGE"]]),
      ...kube.pods.map((p) => {
        const ready = p.phase === "Running" ? "1/1" : "0/1";
        const cells = [h(Cell, { w: 34 }, p.name), h(Cell, { w: 10 }, ready), h(Cell, { w: 20 }, p.phase), h(Cell, { w: 10 }, String(p.restarts)), h(Cell, { w: 8 }, age(p.createdAt))];
        if (wide) cells.push(h(Cell, { w: 10 }, p.node ?? "<none>"));
        return h("span", { key: p.name }, ...cells);
      }),
    ],
  });
};

const getNodes = () => {
  const kube = getKube();
  return h(Lines, {
    lines: [
      header([[12, "NAME"], [20, "STATUS"], [10, "CPU"], [10, "MEM"]]),
      ...kube.nodes.map((n) => {
        const used = kube.pods.filter((p) => p.node === n.name && p.phase !== "Terminating");
        const cpu = used.reduce((a, p) => a + p.cpuRequest, 0);
        const mem = used.reduce((a, p) => a + p.memRequest, 0);
        return h(
          "span",
          { key: n.name },
          h(Cell, { w: 12 }, n.name),
          h(Cell, { w: 20 }, n.status),
          h(Cell, { w: 10 }, `${cpu}m/${n.cpuCapacity}m`),
          `${mem}Mi/${n.memCapacity}Mi`
        );
      }),
    ],
  });
};

const getSimDeploy = () => {
  const kube = getKube();
  return h(Lines, {
    lines: [
      header([[20, "NAME"], [10, "DESIRED"], [10, "CURRENT"], [0, "IMAGE"]]),
      ...kube.deployments.map((d) => {
        const current = kube.pods.filter((p) => p.deployment === d.name && p.phase !== "Terminating").length;
        return h("span", { key: d.name }, h(Cell, { w: 20 }, d.name), h(Cell, { w: 10 }, String(d.desired)), h(Cell, { w: 10 }, String(current)), d.image);
      }),
    ],
  });
};

const getRs = () => {
  const kube = getKube();
  return h(Lines, {
    lines: [
      header([[24, "NAME"], [12, "DESIRED"], [10, "REV"], [8, "AGE"]]),
      ...kube.replicaSets.map((r) =>
        h("span", { key: r.id }, h(Cell, { w: 24 }, r.id), h(Cell, { w: 12 }, String(r.desired)), h(Cell, { w: 10 }, String(r.revision)), age(r.createdAt))
      ),
    ],
  });
};

const getEvents = () => {
  const kube = getKube();
  const list = kube.events.slice(-30); // newest last
  return h(Lines, {
    lines: [
      header([[8, "TYPE"], [8, "AGE"], [20, "REASON"], [26, "OBJECT"], [0, "MESSAGE"]]),
      ...list.map((e) =>
        h(
          "span",
          { key: e.id },
          h(Cell, { w: 8 }, e.type),
          h(Cell, { w: 8 }, age(e.t)),
          h(Cell, { w: 20 }, e.reason),
          h(Cell, { w: 26 }, e.object),
          e.message
        )
      ),
    ],
  });
};

const describePod = (name) => {
  const kube = getKube();
  const pod = kube.pods.find((p) => p.name === name);
  if (!pod) return h(Muted, null, `Error from server (NotFound): pods "${name}" not found`);
  const events = kube.events.filter((e) => e.object === name).slice(-8);
  return h(Lines, {
    lines: [
      `Name:         ${pod.name}`,
      `Node:         ${pod.node ?? "<none>"}`,
      `Status:       ${pod.phase}`,
      `Restarts:     ${pod.restarts}`,
      `Image:        ${pod.image}`,
      `Requests:     cpu: ${pod.cpuRequest}m, memory: ${pod.memRequest}Mi`,
      " ",
      "Events:",
      ...(events.length ? events.map((e) => `  ${age(e.t)}   ${e.reason}   ${e.message}`) : ["  <none>"]),
    ],
  });
};

const describeNode = (name) => {
  const kube = getKube();
  const node = kube.nodes.find((n) => n.name === name);
  if (!node) return h(Muted, null, `Error from server (NotFound): nodes "${name}" not found`);
  const onNode = kube.pods.filter((p) => p.node === name && p.phase !== "Terminating");
  return h(Lines, {
    lines: [
      `Name:         ${node.name}`,
      `Status:       ${node.status}`,
      `Capacity:     cpu: ${node.cpuCapacity}m, memory: ${node.memCapacity}Mi`,
      " ",
      "Conditions:",
      `  Ready       ${node.status === "Ready" ? "True" : "False"}`,
      `  Schedulable ${node.status !== "SchedulingDisabled" ? "True" : "False"}`,
      " ",
      "Non-terminated Pods:",
      ...(onNode.length ? onNode.map((p) => `  ${p.name}  (${p.phase})`) : ["  <none>"]),
    ],
  });
};

function WatchPods({ ctx }) {
  const [, force] = useState(0);
  useEffect(() => {
    const unsub = subscribeKube(() => force((n) => n + 1));
    const onKey = (e) => {
      if (e.key === "c" && e.ctrlKey) {
        unsub();
        ctx.stopWatch?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      unsub();
      window.removeEventListener("keydown", onKey);
    };
  }, [ctx]);
  return h(
    "div",
    null,
    h(Muted, null, "(watching \u2014 Ctrl+C to stop)"),
    getPods(false)
  );
}

const rollout = (args) => {
  const [action, target, name] = args;
  if (action === "restart" && target?.startsWith("deploy") && name) {
    const r = kubeActions.rolloutRestart(name);
    return r.ok ? `deployment.apps/${name} restarted` : h(Muted, null, `Error: ${r.message}`);
  }
  if (action === "status" && target?.startsWith("deploy") && name) {
    const kube = getKube();
    const rss = kube.replicaSets.filter((r) => r.deployment === name && !r.done);
    if (rss.length < 2) return `deployment "${name}" successfully rolled out`;
    const newRs = rss[rss.length - 1];
    const newReady = kube.pods.filter((p) => p.rsId === newRs.id && p.phase === "Running").length;
    const dep = kube.deployments.find((d) => d.name === name);
    return `Waiting for deployment "${name}" rollout to finish: ${newReady} of ${dep?.desired ?? 0} updated replicas are available...`;
  }
  return h(Muted, null, "usage: kubectl rollout restart deploy <name>   |   kubectl rollout status deploy <name>");
};

// ───────────────────── the old, non-sim content: real projects as deployments ─────────────────────
const projectDeployments = (ctx) =>
  h(Lines, {
    lines: [
      header([[34, "NAME"], [12, "STATUS"], [0, "STACK"]]),
      ...projects.map((p) =>
        h(
          "span",
          null,
          h(Cell, { w: 34 }, h(Run, { cmd: `kubectl describe deployment ${slug(p.title)}`, run: ctx.run }, slug(p.title))),
          h(Cell, { w: 12 }, projectStatus(p)),
          p.stack.slice(0, 4).map((t) => t.name).join(", ")
        )
      ),
    ],
  });

const cronjobs = () =>
  h(Lines, {
    lines: [
      header([[24, "NAME"], [24, "SCHEDULE"], [0, "ORGANISATION"]]),
      ...extraCurricular.map((e) => h("span", null, h(Cell, { w: 24 }, slug(e.title)), h(Cell, { w: 24 }, e.duration), e.organisation)),
    ],
  });

const scheduledProjects = () =>
  h(Lines, {
    lines: [
      header([[10, "NAME"], [36, "DESTINATION"], [12, "STATUS"], [0, "WHEN"]]),
      h(
        "span",
        null,
        h(Cell, { w: 10 }, "avinash"),
        h(Cell, { w: 36 }, `${slug(next.company)}/${slug(next.team)}`),
        h(Cell, { w: 12 }, next.status),
        next.joining
      ),
      " ",
      h("span", null, "role: ", next.role, ", base: ", next.location),
    ],
  });

const describeProject = (name, ctx) => {
  const p = projects.find((x) => slug(x.title) === name || x.id === name);
  if (!p) return h(Muted, null, `Error from server (NotFound): deployments "${name}" not found`);
  const lines = linesToText(yamlLines(describeObject(p))).split("\n");
  if (caseStudies[p.caseStudy]) {
    const cmd = `open projects/${slug(p.title)}/CASE_STUDY.md`;
    lines.push(" ", h("span", { key: "cs" }, h(Run, { cmd, run: ctx.run, title: cmd }, `case study \u2192 /projects/${p.caseStudy}`)));
  }
  return h(Lines, { lines });
};

export default {
  name: "kubectl",
  group: "devops",
  summary: "kube-sim (get/describe/delete/scale/rollout/cordon/drain/top) + my real projects",
  usage: "kubectl get pods|nodes|deploy|rs|events[ -o wide]|-w   |   kubectl describe pod|node <name>   |   kubectl scale deploy <name> --replicas=N   |   kubectl rollout restart|status deploy <name>   |   kubectl set image deploy/<name> app=<name>:tag   |   kubectl cordon|uncordon|drain <node>   |   kubectl top nodes|pods   |   kubectl get projects[ --scheduled]|cronjobs",
  example: "kubectl get pods",
  subcommands: ["get", "describe", "delete", "scale", "rollout", "set", "cordon", "uncordon", "drain", "top", "version"],
  run(args, ctx) {
    const [sub, ...rest] = args;

    if (sub === "version") {
      return h(Lines, {
        lines: [
          "client: learning",
          "server: kube-sim \u2014 a Kubernetes control loop I wrote in JavaScript",
          h("span", { key: "log" }, "learning log \u2192 ", h(Run, { cmd: "open notes/what-im-learning-devops", run: ctx.run }, "/notes/what-im-learning-devops")),
        ],
      });
    }

    if (sub === "get") {
      const rawKind = rest[0];
      const wide = rest.includes("-o") && rest.includes("wide");
      const watch = rest.includes("-w") || rest.includes("--watch");
      const kind = RESOURCES[rawKind];
      if (!rawKind) return h(Muted, null, "usage: kubectl get pods|nodes|deploy|rs|events|projects|cronjobs");
      if (!kind) return unknownResource(rawKind);
      if (kind === "pods" && watch) return h(WatchPods, { ctx });
      if (kind === "pods") return getPods(wide);
      if (kind === "nodes") return getNodes();
      if (kind === "deploy") return getSimDeploy();
      if (kind === "rs") return getRs();
      if (kind === "events") return getEvents();
      if (kind === "cronjobs") return cronjobs();
      if (kind === "projects") {
        if (rest.includes("--scheduled")) {
          ctx.discover?.("scheduled");
          return scheduledProjects();
        }
        return projectDeployments(ctx);
      }
      return unknownResource(rawKind);
    }

    if (sub === "describe") {
      const rawKind = rest[0];
      const name = rest[1];
      const kind = RESOURCES[rawKind];
      if (rawKind === "deployment" || rawKind === "deploy" || rawKind === "deployments") {
        // Ambiguous with the old "real projects" usage on purpose: describe deployment <name>
        // still means a real project (describe pod/node are the kube-sim resources).
        if (!name) return h(Muted, null, "usage: kubectl describe deployment <name>");
        return describeProject(name, ctx);
      }
      if (!kind) return unknownResource(rawKind ?? "");
      if (kind === "pods" && name) return describePod(name);
      if (kind === "nodes" && name) return describeNode(name);
      return h(Muted, null, "usage: kubectl describe pod <name>   |   kubectl describe node <name>   |   kubectl describe deployment <name>");
    }

    if (sub === "delete" && /^pods?$/.test(rest[0] ?? "") && rest[1] === "avinash") {
      return h(Timeline, {
        items: [
          { at: 0, node: "pod/avinash deleted" },
          { at: 900, node: "Pod restarted. Status: CrashLoopBackOff (reason: needs chai)" },
        ],
      });
    }
    if (sub === "delete" && /^pods?$/.test(rest[0] ?? "") && rest[1]) {
      const r = kubeActions.deletePod(rest[1]);
      return r.ok ? h(Muted, null, `pod "${rest[1]}" deleted`) : h(Muted, null, `Error from server (NotFound): ${r.message}`);
    }

    if (sub === "scale" && /^deploy/.test(rest[0] ?? "")) {
      const name = rest[1];
      const n = Number((rest.find((a) => a.startsWith("--replicas=")) ?? "").split("=")[1]);
      if (!name || !Number.isFinite(n)) return h(Muted, null, "usage: kubectl scale deploy <name> --replicas=N");
      const r = kubeActions.scale(name, n);
      return r.ok ? r.message : h(Muted, null, `Error: ${r.message}`);
    }

    if (sub === "set" && rest[0]?.startsWith("image")) {
      // kubectl set image deploy/<name> app=<name>:tag
      const target = rest[0].includes("/") ? rest[0].split("/")[1] : rest[1];
      const spec = rest.find((a) => a.includes(":"));
      const tag = spec?.split(":")[1];
      if (!target || !tag) return h(Muted, null, "usage: kubectl set image deploy/<name> app=<name>:tag");
      const r = kubeSetImageWithAchievement(target, tag);
      return r.ok ? r.message : h(Muted, null, `Error: ${r.message}`);
    }

    if (sub === "rollout") return rollout(rest);

    if (sub === "cordon" || sub === "uncordon") {
      const name = rest[0];
      if (!name) return h(Muted, null, `usage: kubectl ${sub} <node>`);
      const r = kubeActions[sub](name);
      return r.ok ? r.message : h(Muted, null, `Error: ${r.message}`);
    }

    if (sub === "drain") {
      const name = rest[0];
      if (!name) return h(Muted, null, "usage: kubectl drain <node>");
      const r = kubeActions.drain(name);
      return r.ok ? r.message : h(Muted, null, `Error: ${r.message}`);
    }

    if (sub === "top") {
      const what = rest[0];
      const kube = getKube();
      if (what === "nodes" || what === "node") {
        return h(Lines, {
          lines: [
            header([[12, "NAME"], [10, "CPU"], [10, "CPU%"], [10, "MEM"], [10, "MEM%"]]),
            ...kube.nodes.map((n) => {
              const onNode = kube.pods.filter((p) => p.node === n.name && p.phase !== "Terminating");
              const load = 1 + kube.activityLoad / 200;
              const cpu = Math.round(onNode.reduce((a, p) => a + p.cpuRequest, 0) * load);
              const mem = Math.round(onNode.reduce((a, p) => a + p.memRequest, 0) * load);
              return h(
                "span",
                { key: n.name },
                h(Cell, { w: 12 }, n.name),
                h(Cell, { w: 10 }, `${cpu}m`),
                h(Cell, { w: 10 }, `${Math.round((cpu / n.cpuCapacity) * 100)}%`),
                h(Cell, { w: 10 }, `${mem}Mi`),
                `${Math.round((mem / n.memCapacity) * 100)}%`
              );
            }),
          ],
        });
      }
      if (what === "pods" || what === "pod") {
        const load = 1 + kube.activityLoad / 200;
        return h(Lines, {
          lines: [
            header([[34, "NAME"], [10, "CPU"], [0, "MEM"]]),
            ...kube.pods
              .filter((p) => p.phase === "Running")
              .map((p) => h("span", { key: p.name }, h(Cell, { w: 34 }, p.name), h(Cell, { w: 10 }, `${Math.round(p.cpuRequest * load)}m`), `${Math.round(p.memRequest * load)}Mi`)),
          ],
        });
      }
      return h(Muted, null, "usage: kubectl top nodes|pods");
    }

    return h(Muted, null, "usage: kubectl get | describe | delete | scale | rollout | set | cordon | uncordon | drain | top | version");
  },
};
