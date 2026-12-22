import { useEffect, useState } from "react";
import { h } from "../h.js";
import { Lines, Muted } from "../ui.jsx";

const hexRow = (row) => `${row.offset.toString(16).padStart(6, "0")}  ${row.hex.join(" ")}  |${row.ascii}|`;

function Dump() {
  const [dump, setDump] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch("/hexdump.json")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => !cancelled && setDump(d))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);
  if (failed) return h(Muted, null, "xxd: available after npm run build (no built bundle in dev)");
  if (!dump) return h(Muted, null, "xxd: reading dist/assets/*.js…");
  return h(Lines, {
    lines: [
      `xxd dist/assets/${dump.file} | head`,
      " ",
      ...dump.head.slice(0, 16).map(hexRow),
      ...(dump.eggs.length ? [" ", h(Muted, null, "easter eggs found in the built bytes:"), ...dump.eggs.flatMap((e) => [`// "${e.label}" @ offset ${e.offset}`, ...e.rows.map(hexRow)])] : []),
    ],
  });
}

export default {
  name: "xxd",
  group: "me",
  summary: "hexdump of this site's own built JS bundle",
  usage: "xxd",
  example: "xxd",
  description: "The page's background includes a real hexdump of its own built bundle. This prints it the same way the Unix tool would.",
  run() {
    return h(Dump);
  },
};
