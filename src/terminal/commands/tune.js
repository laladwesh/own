import { h } from "../h.js";
import { Muted } from "../ui.jsx";
import { getTune, setTune } from "../../view/store.js";

export default {
  name: "tune",
  group: "navigate",
  summary: "tune the site for engineers or for humans",
  usage: "tune human   |   tune engineer",
  example: "tune human",
  description:
    "Same switch as 'View as' in the navbar. human adds plain-English help: readable versions of the technical blocks, margin notes, and short summaries. engineer is the site as it always was.",
  run(args) {
    const arg = (args[0] ?? "").toLowerCase();
    if (arg === "human" || arg === "everyone" || arg === "engineer") {
      setTune(arg === "engineer" ? "engineer" : "human");
      return arg === "engineer" ? "viewing as engineer: the raw signal." : "viewing as everyone: the clean signal. margin notes are on.";
    }
    if (arg) return h(Muted, null, "usage: tune human | tune engineer");
    return `viewing as ${getTune()}. (tune ${getTune() === "human" ? "engineer" : "human"} to switch)`;
  },
};
