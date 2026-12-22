import { h } from "../h.js";
import { Lines, Run } from "../ui.jsx";

// Old background commands; kept as pointers so old muscle memory still lands somewhere.
export default {
  name: "map",
  group: "me",
  summary: "(renamed) see `trace`",
  usage: "map",
  example: "map",
  run(args, ctx) {
    return h(Lines, { lines: [h("span", null, "new background: full stack, literally. try ", h(Run, { cmd: "trace", run: ctx.run }, "trace"), ".")] });
  },
};
