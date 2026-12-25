import { h } from "../h.js";
import { Muted } from "../ui.jsx";
import { activeFestival, nextFestival, nowIST } from "../../constants/festivals.js";
import { getFestivalFlags, setFestivalEnabled, setFestivalPreview, currentFestival } from "../../festival/festivalStore.js";

const KNOWN = ["christmas", "newyear", "diwali", "holi", "independence", "republic"];

export default {
  name: "festival",
  group: "me",
  summary: "today's festival decoration, if any",
  usage: "festival   |   festival off | on   |   festival preview <name>",
  example: "festival",
  description: "The site decorates itself for a handful of festivals (IST for the India-specific ones). `festival preview <name>` lets you see one without waiting for the date.",
  run(args) {
    const sub = args[0];
    if (sub === "off" || sub === "on") {
      setFestivalEnabled(sub === "on");
      return `festival mode ${sub}.`;
    }
    if (sub === "preview") {
      const name = args[1];
      if (name === "off") {
        setFestivalPreview(null);
        return "preview off.";
      }
      if (!name) return h(Muted, null, `usage: festival preview <${KNOWN.join("|")}>`);
      if (!KNOWN.includes(name)) return h(Muted, null, `festival: unknown '${name}'. options: ${KNOWN.join(", ")}`);
      setFestivalPreview(name);
      return `previewing ${name}. \`festival preview off\` to stop.`;
    }

    if (!getFestivalFlags().enabled) return h(Muted, null, "festival mode is off. `festival on` to turn it back on.");
    const f = currentFestival() ?? activeFestival();
    if (f) {
      const ist = nowIST();
      if (f.id === "newyear" && ist.getMonth() === 0 && ist.getDate() === 1) {
        return `happy ${ist.getFullYear()} \u00b7 see you in Gurugram`;
      }
      return `today: ${f.name}.${f.previewing ? " (previewing)" : ""}`;
    }
    const next = nextFestival();
    return next ? `no festival today. next: ${next.name} in ${next.days} days` : "no festival today.";
  },
};
