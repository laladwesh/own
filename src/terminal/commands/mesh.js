import { useEffect, useState } from "react";
import { h } from "../h.js";
import { Lines, Muted, Cell } from "../ui.jsx";
import { BUILD } from "../../lib/deploy.js";
import { loadStatus } from "../../lib/status.js";
import { siteCountFor } from "../../fullstack/mesh.js";

function MeshStatus() {
  const [services, setServices] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadStatus()
      .then((list) => !cancelled && setServices(list))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const nodes = siteCountFor(typeof window !== "undefined" ? window.innerWidth : 1280);
  const lines = [
    `nodes: ${nodes} ambient + ${services?.length ?? "?"} service`,
    `seed: ${BUILD.sha}`,
    " ",
    failed
      ? h(Muted, null, "services: couldn't reach /api/status")
      : services
      ? h("span", null, h(Muted, null, "live services:"))
      : h(Muted, null, "services: checking…"),
    ...(services ?? []).map((s) =>
      h("span", { key: s.name }, h(Cell, { w: 18 }, s.name), h(Cell, { w: 10 }, s.status), s.latencyMs === null ? "--" : `${s.latencyMs}ms`)
    ),
  ];
  return h(Lines, { lines });
}

export default {
  name: "mesh",
  group: "me",
  summary: "what's in the background mesh right now",
  usage: "mesh",
  example: "mesh",
  description: "The background is a Voronoi mesh, seeded by the latest commit. This prints how many nodes are in it and the real services among them.",
  run() {
    return h(MeshStatus);
  },
};
