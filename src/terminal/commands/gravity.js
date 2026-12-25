import { h } from "../h.js";
import { Muted } from "../ui.jsx";
import { isGravityOn, startGravity, stopGravity } from "../../chaos/gravity.js";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = () => "ontouchstart" in window || navigator.maxTouchPoints > 0;

export default {
  name: "gravity",
  group: "fun",
  hidden: true,
  easter: true,
  summary: "everything falls down, with real physics",
  usage: "gravity | gravity off",
  description: "Drops every sheet, card and device to the bottom with matter-js (loaded only when you run this). `gravity off` or Esc brings everything back.",
  run(args) {
    if (args[0] === "off") {
      stopGravity();
      return "back to normal.";
    }
    if (isGravityOn()) return h(Muted, null, "already falling. `gravity off` or Esc to undo.");
    if (reduced() || isTouch()) return h(Muted, null, "gravity is off on this device.");
    startGravity();
    return h("span", null, "gravity engaged. `gravity off` or Esc to undo.");
  },
};
