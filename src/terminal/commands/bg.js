import { h } from "../h.js";
import { Lines, Run } from "../ui.jsx";

export default {
  name: "bg",
  group: "me",
  summary: "what the background behind the page is",
  usage: "bg",
  example: "bg",
  run(args, ctx) {
    return h(Lines, {
      lines: [
        h(
          "span",
          null,
          "a living Voronoi mesh, seeded by the latest commit. try ",
          h(Run, { cmd: "mesh", run: ctx.run }, "mesh"),
          ", ",
          h(Run, { cmd: "broadcast", run: ctx.run }, "broadcast"),
          ", ",
          h(Run, { cmd: "reseed", run: ctx.run }, "reseed"),
          " or ",
          h(Run, { cmd: "trace", run: ctx.run }, "trace"),
          "."
        ),
      ],
    });
  },
};
