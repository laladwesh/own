import { h } from "../h.js";
import { Lines, Run } from "../ui.jsx";

// The topographic background this used to describe is gone; kept as a pointer so old muscle
// memory still lands somewhere.
export default {
  name: "map",
  group: "me",
  summary: "(renamed) see `sky`",
  usage: "map",
  example: "map",
  run(args, ctx) {
    return h(Lines, { lines: [h("span", null, "new background: night at IITG. try ", h(Run, { cmd: "sky", run: ctx.run }, "sky"), ".")] });
  },
};
