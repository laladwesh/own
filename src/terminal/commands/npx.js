import { h } from "../h.js";
import { Muted } from "../ui.jsx";

export default {
  name: "npx",
  group: "me",
  summary: "npx laladwesh \u2014 this portfolio, as a real terminal app",
  usage: "npx laladwesh",
  description: "The real one: an Ink (React for CLIs) app with five screens \u2014 home, case studies, incidents, about/now, contact. Fetches portfolio.json live, falls back to a bundled copy if you're offline.",
  example: "npx laladwesh",
  run(args) {
    if ((args[0] ?? "") !== "laladwesh") return h(Muted, null, "usage: npx laladwesh");
    return h(
      "div",
      null,
      h(Muted, null, "(this is a simulation \u2014 in an actual terminal:)"),
      h("div", null, "\u2191\u2193/j k move \u00b7 Enter open \u00b7 o opens it in your browser \u00b7 q/Esc back"),
      h("div", null, "no telemetry, no files written, only one network call: portfolio.json")
    );
  },
};
