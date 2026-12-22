import { h } from "../h.js";
import { Lines, Run } from "../ui.jsx";

// Old background commands; kept as pointers so old muscle memory still lands somewhere.
export default {
  name: "map",
  group: "me",
  summary: "(renamed) see `route`",
  usage: "map",
  example: "map",
  run(args, ctx) {
    return h(Lines, { lines: [h("span", null, "new background: next station. try ", h(Run, { cmd: "route", run: ctx.run }, "route"), ".")] });
  },
};
