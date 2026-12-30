import React, { useEffect, useMemo, useState } from "react";
import { Box, Text, useApp, useInput, useStdin } from "ink";
import { fetchData } from "./fetchData.js";
import { openUrl } from "./openUrl.js";
import { LOGO_LINES } from "./logo.js";

const h = React.createElement;
const AMBER = "yellow";
const GRAPHITE = "gray";
const NARROW_COLUMNS = 70;

// A leftover keystroke from npx's own "Ok to proceed? (y)" prompt, or just terminal startup
// noise, can land in our stdin the instant raw mode turns on. Ignore input for a short warm-up
// window so it can't move the menu or quit the app before the user has actually seen it.
const READY_DELAY_MS = 150;

const MENU = [
  { id: "caseStudies", label: "Case studies" },
  { id: "incidents", label: "Incidents" },
  { id: "about", label: "About / now" },
  { id: "contact", label: "Contact" },
];

// Logo on the left, name/role/next/highlight to the right (two columns, like the website's own
// neofetch) — stacked instead if the terminal is narrower than 70 columns.
const Header = ({ data }) => {
  const columns = process.stdout.columns || 80;
  const narrow = columns < NARROW_COLUMNS;
  const logo = h(
    Box,
    { flexDirection: "column", marginRight: narrow ? 0 : 2, marginBottom: narrow ? 1 : 0 },
    ...LOGO_LINES.map((line, i) => h(Text, { key: i, color: AMBER }, line))
  );
  const info = h(
    Box,
    { flexDirection: "column" },
    data && h(Text, { bold: true }, data.name),
    data && h(Text, { color: GRAPHITE }, data.roleLine ?? data.role),
    data?.next && h(Text, { color: AMBER }, `next: ${data.next.role} @ ${data.next.company}`),
    data?.highlight && h(Text, { color: GRAPHITE }, data.highlight)
  );
  return h(Box, { flexDirection: narrow ? "column" : "row", marginBottom: 1 }, logo, info);
};

const Hint = ({ text }) => h(Text, { color: GRAPHITE }, text);

const StatusBar = ({ offline }) =>
  h(
    Box,
    { flexDirection: "column", marginTop: 1 },
    h(Text, null, h(Text, { color: offline ? "gray" : "green" }, "\u25cf "), offline ? "offline \u00b7 bundled copy" : "live \u00b7 avinashgupta.in"),
    h(Hint, { text: "\u2191\u2193/j k move \u00b7 Enter open \u00b7 o browser \u00b7 q/Esc back" })
  );

const List = ({ items, selected, render }) =>
  h(
    Box,
    { flexDirection: "column" },
    items.map((item, i) =>
      h(
        Text,
        { key: item.id ?? item.slug ?? i, color: i === selected ? AMBER : undefined, bold: i === selected },
        `${i === selected ? "\u276f " : "  "}${render(item)}`
      )
    )
  );

// A plain, non-interactive dump of the same content — used when stdin isn't a TTY (piped output,
// CI, some odd Windows shells) so there's no menu to get stuck in and nothing tries to read input.
const StaticDump = ({ data }) =>
  h(
    Box,
    { flexDirection: "column" },
    h(Header, { data }),
    h(Text, { bold: true }, "Case studies"),
    ...(data?.caseStudies ?? []).map((c) => h(Text, { key: c.slug }, `  ${c.title}  ${c.url}`)),
    h(Text, { bold: true }, "Incidents"),
    ...(data?.incidents ?? []).map((i) => h(Text, { key: i.id }, `  ${i.id}${i.severity ? ` [${i.severity}]` : ""} ${i.title}  ${i.url}`)),
    h(Text, { bold: true }, "Contact"),
    ...(data?.contact ?? []).map((c) => h(Text, { key: c.label }, `  ${c.label}: ${c.link}`))
  );

const App = () => {
  const { exit } = useApp();
  const { isRawModeSupported } = useStdin();
  const [data, setData] = useState(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stack, setStack] = useState([{ screen: "home", idx: 0 }]);
  const [ready, setReady] = useState(false);
  const [quit, setQuit] = useState(false);
  const top = stack[stack.length - 1];

  useEffect(() => {
    fetchData()
      .then(({ data: d, offline: off }) => {
        setData(d);
        setOffline(off);
        if (!d) setError("No data yet. Run `npm run build-fallback` or try again after the site is deployed.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setReady(true), READY_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  // No TTY: nothing to read input from. Let the static dump render once data is in, then exit —
  // never call useInput's setRawMode here, it would throw.
  useEffect(() => {
    if (!isRawModeSupported && !loading) exit();
  }, [isRawModeSupported, loading, exit]);

  // Quitting goes through state, not a direct exit() call, so the "thanks for visiting" line
  // gets one real Ink render before the process actually exits.
  useEffect(() => {
    if (quit) exit();
  }, [quit, exit]);

  const push = (screen, idx = 0) => setStack((s) => [...s, { screen, idx }]);
  const pop = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  const setIdx = (idx) => setStack((s) => [...s.slice(0, -1), { ...s[s.length - 1], idx }]);

  const caseStudies = data?.caseStudies ?? [];
  const incidents = data?.incidents ?? [];

  const currentList = useMemo(() => {
    if (top.screen === "home") return MENU;
    if (top.screen === "caseStudies") return caseStudies;
    if (top.screen === "incidents") return incidents;
    return [];
  }, [top.screen, caseStudies, incidents]);

  const currentUrl = () => {
    if (top.screen === "caseStudyDetail") return caseStudies[top.idx]?.url;
    if (top.screen === "incidentDetail") return incidents[top.idx]?.url;
    return null;
  };

  useInput(
    (input, key) => {
      if (loading || !ready || quit) return;
      if (key.escape || input === "q") {
        if (stack.length > 1) pop();
        else setQuit(true);
        return;
      }
      if (input === "o") {
        openUrl(currentUrl());
        return;
      }
      const isList = ["home", "caseStudies", "incidents"].includes(top.screen);
      if (isList && (key.downArrow || input === "j")) {
        setIdx(Math.min(currentList.length - 1, top.idx + 1));
        return;
      }
      if (isList && (key.upArrow || input === "k")) {
        setIdx(Math.max(0, top.idx - 1));
        return;
      }
      if (key.return) {
        if (top.screen === "home") {
          const item = MENU[top.idx];
          if (item.id === "about" || item.id === "contact") push(item.id);
          else push(item.id, 0);
        } else if (top.screen === "caseStudies") push("caseStudyDetail", top.idx);
        else if (top.screen === "incidents") push("incidentDetail", top.idx);
      }
    },
    { isActive: isRawModeSupported && !quit }
  );

  if (quit) return h(Text, { color: GRAPHITE }, "thanks for visiting \u00b7 avinashgupta.in");
  if (loading) return h(Box, { flexDirection: "column" }, h(Header, { data }), h(Text, null, "loading\u2026"));
  if (!isRawModeSupported) return h(StaticDump, { data });
  if (error) return h(Box, { flexDirection: "column" }, h(Header, { data: null }), h(Text, { color: "red" }, error));

  let body = null;
  if (top.screen === "home") {
    body = h(
      Box,
      { flexDirection: "column" },
      h(Box, { borderStyle: "round", borderColor: AMBER, paddingX: 1, flexDirection: "column" }, h(List, { items: MENU, selected: top.idx, render: (m) => m.label }))
    );
  } else if (top.screen === "caseStudies") {
    body = h(List, { items: caseStudies, selected: top.idx, render: (c) => c.title });
  } else if (top.screen === "caseStudyDetail") {
    const c = caseStudies[top.idx];
    body = h(
      Box,
      { flexDirection: "column" },
      h(Text, { bold: true }, c?.title ?? "(not found)"),
      c && h(Text, null, c.summary),
      c && h(Text, { color: AMBER }, c.url)
    );
  } else if (top.screen === "incidents") {
    body = h(List, { items: incidents, selected: top.idx, render: (i) => `${i.id}${i.severity ? ` [${i.severity}]` : ""} ${i.title}` });
  } else if (top.screen === "incidentDetail") {
    const i = incidents[top.idx];
    body = h(
      Box,
      { flexDirection: "column" },
      h(Text, { bold: true }, `${i?.id ?? ""} ${i?.severity ? `[${i.severity}]` : ""}`),
      i && h(Text, null, i.title),
      i && h(Text, { color: AMBER }, i.url)
    );
  } else if (top.screen === "about") {
    body = h(
      Box,
      { flexDirection: "column" },
      h(Text, null, `building: ${data.now.building}`),
      h(Text, null, `learning: ${data.now.learning}`),
      h(Text, null, `working: ${data.now.working}`),
      h(Text, { color: AMBER }, data.now.nextShort),
      h(Text, { color: GRAPHITE }, `updated ${data.now.updated}`)
    );
  } else if (top.screen === "contact") {
    body = h(
      Box,
      { flexDirection: "column" },
      ...data.contact.map((c) => h(Text, { key: c.label }, `${c.label}: `, h(Text, { color: AMBER }, c.link)))
    );
  }

  return h(Box, { flexDirection: "column" }, h(Header, { data }), body, h(StatusBar, { offline }));
};

export default App;
