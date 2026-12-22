import { h } from "../h.js";
import { Muted } from "../ui.jsx";
import { requestReseed } from "../../fullstack/reseedBus.js";

export default {
  name: "reseed",
  group: "me",
  summary: "redraw the background with a new random pattern",
  usage: "reseed   |   reseed --deploy",
  example: "reseed",
  description: "The background is generative Truchet tiles, seeded by the latest commit. This picks a new random seed for this visit and redraws it; `reseed --deploy` goes back to the commit's own seed.",
  run(args) {
    if (args.includes("--deploy")) {
      requestReseed("deploy");
      return "back to the commit seed.";
    }
    requestReseed(Math.floor(Math.random() * 2 ** 31));
    return h(Muted, null, "new pattern for this visit. `reseed --deploy` goes back to the real one.");
  },
};
