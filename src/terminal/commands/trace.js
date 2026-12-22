import { h } from "../h.js";
import { Lines, Muted, Cell, barText } from "../ui.jsx";
import { buildTrace } from "../../lib/trace.js";

const row = (span, max) =>
  h("span", null, h(Cell, { w: 28 }, span.name), h(Cell, { w: 8 }, `${Math.round(span.duration)}ms`), barText((span.duration / max) * 100));

export default {
  name: "trace",
  group: "me",
  summary: "this page's own load, as a request waterfall",
  usage: "trace",
  example: "trace",
  description: "The page's background is this visitor's own request trace. This prints it as ASCII, from the real Navigation + Resource Timing APIs.",
  run(args, ctx) {
    ctx.discover?.("trace");
    const data = buildTrace();
    if (!data || !data.spans.length) return h(Muted, null, "trace: timing not ready yet, try again in a moment");
    const max = Math.max(...data.spans.map((s) => s.duration), 1);
    return h(Lines, {
      lines: [
        `trace · GET / · ${data.total}ms`,
        " ",
        ...data.spans.map((s) => row(s, max)),
      ],
    });
  },
};
