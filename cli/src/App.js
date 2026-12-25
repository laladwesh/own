import React, { useEffect, useMemo, useState } from "react";
import { Box, Text, useApp, useInput } from "ink";
import { fetchData } from "./fetchData.js";
import { openUrl } from "./openUrl.js";

const h = React.createElement;
const AMBER = "yellow";
const GRAPHITE = "gray";

const MENU = [
  { id: "caseStudies", label: "Case studies" },
  { id: "incidents", label: "Incidents" },
  { id: "about", label: "About / now" },
  { id: "contact", label: "Contact" },
];

const Header = ({ data }) =>
  h(
    Box,
    { flexDirection: "column", marginBottom: 1 },
    h(Text, { color: AMBER, bold: true }, "AG"),
    data && h(Text, { bold: true }, data.name),
    data && h(Text, { color: GRAPHITE }, data.role),
    data?.next && h(Text, { color: AMBER }, `next: ${data.next.role} @ ${data.next.company}`)
  );

const Hint = ({ text }) => h(Text, { color: GRAPHITE }, text);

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

const App = () => {
  const { exit } = useApp();
  const [data, setData] = useState(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stack, setStack] = useState([{ screen: "home", idx: 0 }]);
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

  useInput((input, key) => {
    if (loading) return;
    if (key.escape || input === "q") {
      if (stack.length > 1) pop();
      else exit();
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
  });

  if (loading) return h(Box, { flexDirection: "column" }, h(Header, { data }), h(Text, null, "loading\u2026"));
  if (error) return h(Box, { flexDirection: "column" }, h(Header, { data: null }), h(Text, { color: "red" }, error));

  let body = null;
  if (top.screen === "home") {
    body = h(
      Box,
      { flexDirection: "column" },
      h(List, { items: MENU, selected: top.idx, render: (m) => m.label }),
      offline && h(Text, { color: "red" }, "(offline \u2014 showing the bundled copy)")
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

  return h(
    Box,
    { flexDirection: "column" },
    h(Header, { data }),
    body,
    h(Box, { marginTop: 1 }, h(Hint, { text: "\u2191\u2193/j k move \u00b7 Enter open \u00b7 o browser \u00b7 q/Esc back" }))
  );
};

export default App;
