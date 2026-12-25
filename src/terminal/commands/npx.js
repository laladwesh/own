import { h } from "../h.js";
import { Muted } from "../ui.jsx";

export default {
  name: "npx",
  group: "me",
  summary: "npx laladwesh \u2014 this portfolio, as a real terminal app",
  usage: "npx laladwesh",
  description: "A mini web preview of the real thing: an Ink (React for CLIs) app with five screens \u2014 home, case studies, incidents, about/now, contact. This preview fetches portfolio.json live, same as the real CLI does.",
  example: "npx laladwesh",
  run(args, ctx) {
    if ((args[0] ?? "") !== "laladwesh") return h(Muted, null, "usage: npx laladwesh");
    ctx.startMode("npx");
    return null;
  },
};
