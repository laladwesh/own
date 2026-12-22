import { useEffect, useState } from "react";
import { h } from "../h.js";
import { Muted } from "../ui.jsx";
import { MESH_BROADCAST_EVENT, MESH_BROADCAST_RESULT_EVENT } from "../../fullstack/mesh.js";

function Result() {
  const [text, setText] = useState("sending…");
  useEffect(() => {
    const onResult = (e) => {
      const { count = 0, hops = 0, throttled } = e.detail ?? {};
      setText(throttled ? "already sent one in the last second, try again shortly." : `packet sent · reached ${count} nodes in ${hops} hops`);
    };
    window.addEventListener(MESH_BROADCAST_RESULT_EVENT, onResult, { once: true });
    window.dispatchEvent(new CustomEvent(MESH_BROADCAST_EVENT));
    const timeout = setTimeout(() => setText((t) => (t === "sending…" ? "no response (reduced motion is on, or the mesh hasn't loaded yet)" : t)), 1500);
    return () => {
      window.removeEventListener(MESH_BROADCAST_RESULT_EVENT, onResult);
      clearTimeout(timeout);
    };
  }, []);
  return text;
}

export default {
  name: "broadcast",
  group: "me",
  summary: "send a packet across the background mesh",
  usage: "broadcast",
  example: "broadcast",
  description: "The background is a Voronoi mesh. This sends one breadth-first wave across it from the centre of the screen, same as clicking the background does.",
  run() {
    return h(Result);
  },
};
