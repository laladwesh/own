import { h } from "../h.js";
import { Lines, Run } from "../ui.jsx";

// Old background command; kept as a pointer so old muscle memory still lands somewhere.
export default {
  name: "route",
  group: "me",
  summary: "(renamed) see `trace`",
  usage: "route",
  example: "route",
  run(args, ctx) {
    return h(Lines, { lines: [h("span", null, "the train left. try ", h(Run, { cmd: "trace", run: ctx.run }, "trace"), ".")] });
  },
};
