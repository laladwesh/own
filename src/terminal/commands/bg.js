import { h } from "../h.js";
import { Lines, Run } from "../ui.jsx";

export default {
  name: "bg",
  group: "me",
  summary: "what the background behind the page is",
  usage: "bg",
  example: "bg",
  run(args, ctx) {
    return h(Lines, { lines: [h("span", null, "new background: next station. try ", h(Run, { cmd: "route", run: ctx.run }, "route"), ".")] });
  },
};
