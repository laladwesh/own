import { h } from "../h.js";
import { MapOutput } from "../mapUi.jsx";

export default {
  name: "map",
  group: "me",
  summary: "an ASCII look at the topographic background",
  usage: "map",
  example: "map",
  description:
    "The page's background is a contour map built from my real GitHub contribution history — busy weeks are hills, quiet ones are plains. This prints a small text version, with the named peaks.",
  run(args, ctx) {
    ctx.discover?.("map");
    return h(MapOutput);
  },
};
