import { h } from "../h.js";
import { Lines, Run } from "../ui.jsx";

// Old background commands; kept as pointers so old muscle memory still lands somewhere.
export default {
  name: "map",
  group: "me",
  summary: "(renamed) see `bg`",
  usage: "map",
  example: "map",
  run(args, ctx) {
    return h(Lines, { lines: [h("span", null, "new background: generative Truchet tiles. try ", h(Run, { cmd: "bg", run: ctx.run }, "bg"), ".")] });
  },
};
