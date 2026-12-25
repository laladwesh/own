import { useEffect, useState } from "react";
import { Muted } from "./ui.jsx";
import { ansiToReact } from "./ansi.js";

const REAL_LINE = "run it for real in your own terminal \u2192 curl -L avinashgupta.in/cli.txt \u00b7 npx laladwesh";

// `curl -L avinashgupta.in/cli.txt` inside the terminal: fetches the real, build-time generated
// /cli.txt from this same site and renders its ANSI colours, instead of describing it.
const CurlCliTxt = () => {
  const [state, setState] = useState({ loading: true, text: null, failed: false });

  useEffect(() => {
    let cancelled = false;
    fetch("/cli.txt")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then((text) => {
        if (!cancelled) setState({ loading: false, text, failed: false });
      })
      .catch(() => {
        if (!cancelled) setState({ loading: false, text: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.loading) return <Muted>fetching /cli.txt\u2026</Muted>;

  if (state.failed || !state.text) {
    return (
      <div>
        <Muted>(couldn't reach /cli.txt from here \u2014 in an actual terminal:)</Muted>
        <div>curl -L avinashgupta.in/cli.txt gets you a build-time ANSI page: logo, name,</div>
        <div>roleline, next, 3 case studies, 3 incidents, contact, and a footer.</div>
        <Muted>{REAL_LINE}</Muted>
      </div>
    );
  }

  const lines = state.text.replace(/\n$/, "").split("\n");
  return (
    <div>
      <pre className="term-pre">
        {lines.map((line, i) => (
          <div key={i}>{ansiToReact(line, `l${i}-`)}</div>
        ))}
      </pre>
      <Muted>{REAL_LINE}</Muted>
    </div>
  );
};

export default CurlCliTxt;
