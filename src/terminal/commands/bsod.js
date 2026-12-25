import { useState } from "react";
import { h } from "../h.js";
import BsodOverlay from "../../chaos/BsodOverlay.jsx";

function BsodRun() {
  const [active, setActive] = useState(true);
  if (!active) return "back.";
  return h(BsodOverlay, { onDone: () => setActive(false) });
}

export default {
  name: "bsod",
  group: "fun",
  hidden: true,
  easter: true,
  summary: "a simulated crash screen (nothing is actually wrong)",
  usage: "bsod",
  description: "A full-screen simulated crash, original design. Esc skips straight to the end.",
  run() {
    return h(BsodRun);
  },
};
