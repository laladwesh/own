import { useEffect, useMemo, useRef, useState } from "react";
import { aboutMe, projects } from "../constants";
import { projectStatus } from "../lib/data";
import { getKube, subscribeKube, kubeActions, kubeSetImageWithAchievement } from "../kube/store.js";
import { ART as AG_ART } from "./Neofetch.jsx";

// Full-screen modes that take over the terminal body: vim, htop, typespeed.
// Each one listens on the window (capture phase) while it is mounted.

const useKeys = (handler) => {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const on = (e) => ref.current(e);
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, []);
};

// ───────────── vim ─────────────
export const Vim = ({ onExit }) => {
  const [cmd, setCmd] = useState(null); // null = normal mode, string = typing after ":"
  const [insert, setInsert] = useState(false);
  const [msg, setMsg] = useState("");
  const [tries, setTries] = useState(0);

  useKeys((e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    const k = e.key;
    if (cmd === null) {
      if (k === ":") {
        setCmd("");
        setMsg("");
      } else if (k === "i" || k === "a" || k === "o") setInsert(true);
      else if (k === "Escape") setInsert(false);
      else if (k.length === 1 && !insert) setTries((t) => t + 1);
      return;
    }
    if (k === "Escape") setCmd(null);
    else if (k === "Backspace") setCmd((c) => (c.length ? c.slice(0, -1) : null));
    else if (k === "Enter") {
      const c = cmd.trim();
      if (c === "q" || c === "q!") onExit("you escaped vim.");
      else if (c === "wq" || c === "x" || c === "w") setMsg("E212: Can't open file for writing (there is nothing to write)");
      else setMsg(`E492: Not an editor command: ${c}`);
      setTries((t) => t + 1);
      setCmd(null);
    } else if (k.length === 1) setCmd((c) => c + k);
  });

  const rows = Array.from({ length: 12 }, (_, i) => i);
  return (
    <div className="term-vim" aria-label="fake vim">
      <div className="term-vim-body">
        {rows.map((i) => (
          <div key={i} className="term-vim-row">
            {i === 4 ? "                 VIM - Vi IMproved (the fake edition)" : i === 6 ? "                  type  :q<Enter>  to exit" : i === 7 && tries > 3 ? "                  (psst: yes, it is :q)" : "~"}
          </div>
        ))}
      </div>
      <div className="term-vim-status">
        {cmd !== null ? `:${cmd}` : msg || (insert ? "-- INSERT --" : "")}
        {cmd !== null && <span className="term-cursor" aria-hidden="true" />}
      </div>
    </div>
  );
};

// ───────────── htop ─────────────
const bar = (pct, width = 18) => {
  const n = Math.round((pct / 100) * width);
  return `[${"|".repeat(n)}${" ".repeat(width - n)}]`;
};

export const Htop = ({ onExit }) => {
  const procs = useMemo(
    () =>
      projects.map((p, i) => ({
        pid: 1000 + i * 7,
        name: p.title,
        state: projectStatus(p) === "Running" ? "R" : projectStatus(p) === "Completed" ? "S" : "Z",
        cpu: projectStatus(p) === "Running" ? 5 + Math.random() * 30 : 0,
        mem: 2 + Math.random() * 18,
      })),
    []
  );
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      for (const p of procs) {
        if (p.state === "R") p.cpu = Math.min(95, Math.max(1, p.cpu + (Math.random() - 0.5) * 14));
        p.mem = Math.min(60, Math.max(1, p.mem + (Math.random() - 0.5) * 2));
      }
      setTick((t) => t + 1);
    }, 800);
    return () => clearInterval(id);
  }, [procs]);

  useKeys((e) => {
    if (e.key === "q" || e.key === "Q" || e.key === "Escape" || (e.ctrlKey && e.key === "c")) {
      e.preventDefault();
      e.stopPropagation();
      onExit(null);
    }
  });

  const cpu = procs.reduce((a, p) => a + p.cpu, 0) / procs.length;
  const mem = procs.reduce((a, p) => a + p.mem, 0) / procs.length;
  const sorted = [...procs].sort((a, b) => b.cpu - a.cpu);

  return (
    <div className="term-htop">
      <div>CPU {bar(cpu * 2.4)} {cpu.toFixed(1)}%</div>
      <div>MEM {bar(mem * 2.4)} {mem.toFixed(1)}%</div>
      <div className="term-htop-head">  PID S   CPU%  MEM%  PROCESS</div>
      {sorted.map((p) => (
        <div key={p.pid}>
          {String(p.pid).padStart(5)} {p.state} {p.cpu.toFixed(1).padStart(5)} {p.mem.toFixed(1).padStart(5)}  {p.name}
        </div>
      ))}
      <div className="term-muted">simulated numbers  /  q to quit</div>
    </div>
  );
};

// ───────────── k9s (kube-sim's own TUI) ─────────────
// Original layout, not a copy of the real k9s: a header, a live table, a command bar. Everything
// shown is kube-sim — a Kubernetes control loop written in JavaScript, never a real cluster.
const K9S_VIEWS = ["pods", "nodes", "deploy", "events"];
const STATUS_CLASS = {
  Running: "k9s-up", Ready: "k9s-up",
  Pending: "k9s-warn", ContainerCreating: "k9s-warn", NotReady: "k9s-down", SchedulingDisabled: "k9s-warn",
  CrashLoopBackOff: "k9s-down", Terminating: "k9s-warn",
};

export const K9s = ({ onExit }) => {
  const [, setTick] = useState(0);
  const [view, setView] = useState("pods");
  const [selected, setSelected] = useState(0);
  const [detail, setDetail] = useState(null);
  const [filter, setFilter] = useState("");
  const [filtering, setFiltering] = useState(false);
  const [prompt, setPrompt] = useState(null); // { kind: "scale", value }
  const [cmd, setCmd] = useState("");
  const [msg, setMsg] = useState("k9s-sim \u00b7 : to switch view, / to filter, q to quit");

  useEffect(() => {
    const unsub = subscribeKube(() => setTick((t) => t + 1));
    return unsub;
  }, [subscribeKube]);

  const kube = getKube();
  const rows = useMemo(() => {
    if (view === "pods") return kube.pods;
    if (view === "nodes") return kube.nodes;
    if (view === "deploy") return kube.deployments;
    return kube.events.slice(-100).reverse();
  }, [view, kube]);
  const filtered = filter ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(filter.toLowerCase())) : rows;
  const row = filtered[selected];

  const describeRow = () => {
    if (!row) return;
    if (view === "pods") setDetail({ kind: "pod", name: row.name });
    else if (view === "nodes") setDetail({ kind: "node", name: row.name });
    else setDetail(null);
  };

  useKeys((e) => {
    if (prompt) {
      if (e.key === "Escape") {
        setPrompt(null);
        e.preventDefault();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (prompt.kind === "scale" && row) {
          const n = Number(prompt.value);
          if (Number.isFinite(n)) {
            const target = view === "pods" ? row.deployment : row.name;
            const r = kubeActions.scale(target, n);
            setMsg(r.message);
          }
        }
        setPrompt(null);
        return;
      }
      if (e.key === "Backspace") {
        setPrompt((p) => ({ ...p, value: p.value.slice(0, -1) }));
        e.preventDefault();
        return;
      }
      if (e.key.length === 1) {
        setPrompt((p) => ({ ...p, value: p.value + e.key }));
        e.preventDefault();
      }
      return;
    }
    if (filtering) {
      if (e.key === "Escape" || e.key === "Enter") {
        setFiltering(false);
        e.preventDefault();
        return;
      }
      if (e.key === "Backspace") {
        setFilter((f) => f.slice(0, -1));
        e.preventDefault();
        return;
      }
      if (e.key.length === 1) {
        setFilter((f) => f + e.key);
        e.preventDefault();
      }
      return;
    }
    if (cmd !== "") {
      if (e.key === "Escape") {
        setCmd("");
        e.preventDefault();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const target = cmd.replace(/^:/, "");
        if (K9S_VIEWS.includes(target)) {
          setView(target);
          setSelected(0);
          setDetail(null);
        } else setMsg(`unknown view "${target}"`);
        setCmd("");
        return;
      }
      if (e.key === "Backspace") {
        setCmd((c) => c.slice(0, -1));
        e.preventDefault();
        return;
      }
      if (e.key.length === 1) {
        setCmd((c) => c + e.key);
        e.preventDefault();
      }
      return;
    }

    if (e.key === "q" || e.key === "Escape" || (e.ctrlKey && e.key === "c")) {
      e.preventDefault();
      e.stopPropagation();
      onExit(null);
      return;
    }
    if (e.key === ":") {
      setCmd(":");
      e.preventDefault();
      return;
    }
    if (e.key === "/") {
      setFiltering(true);
      setFilter("");
      e.preventDefault();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "j") {
      setSelected((i) => Math.min(filtered.length - 1, i + 1));
      e.preventDefault();
      return;
    }
    if (e.key === "ArrowUp" || e.key === "k") {
      setSelected((i) => Math.max(0, i - 1));
      e.preventDefault();
      return;
    }
    if (e.key === "Enter" || e.key === "d") {
      describeRow();
      e.preventDefault();
      return;
    }
    if (e.ctrlKey && e.key === "k" && view === "pods" && row) {
      const r = kubeActions.deletePod(row.name);
      setMsg(r.message ?? `pod "${row.name}" killed`);
      e.preventDefault();
      return;
    }
    if (e.key === "s" && row) {
      setPrompt({ kind: "scale", value: "" });
      e.preventDefault();
      return;
    }
    if (e.key === "r" && row) {
      const name = view === "pods" ? row.deployment : row.name;
      const result = kubeSetImageWithAchievement(name, "v2");
      setMsg(result.message ?? `deployment "${name}" rolled out`);
      e.preventDefault();
    }
  });

  const columns =
    view === "pods"
      ? [["NAME", (r) => r.name, 34], ["STATUS", (r) => r.phase, 20], ["RESTARTS", (r) => r.restarts, 10], ["NODE", (r) => r.node ?? "<none>", 10]]
      : view === "nodes"
      ? [["NAME", (r) => r.name, 14], ["STATUS", (r) => r.status, 20]]
      : view === "deploy"
      ? [["NAME", (r) => r.name, 20], ["DESIRED", (r) => r.desired, 10], ["IMAGE", (r) => r.image, 0]]
      : [["TYPE", (r) => r.type, 8], ["REASON", (r) => r.reason, 20], ["OBJECT", (r) => r.object, 26], ["MESSAGE", (r) => r.message, 0]];

  return (
    <div className="k9s">
      <div className="k9s-header">
        kube-sim \u00b7 {kube.nodes.length} nodes \u00b7 {kube.pods.length} pods \u00b7 view: {view}
      </div>
      <div className="k9s-table">
        <div className="k9s-row k9s-row--head">
          {columns.map(([label, , w]) => (
            <span key={label} style={{ minWidth: w ? `${w}ch` : undefined, flex: w ? undefined : 1 }}>
              {label}
            </span>
          ))}
        </div>
        {filtered.map((r, i) => {
          const statusVal = view === "pods" ? r.phase : view === "nodes" ? r.status : null;
          return (
            <div key={r.name ?? r.id ?? i} className={`k9s-row${i === selected ? " k9s-row--sel" : ""}`}>
              {columns.map(([label, get, w]) => (
                <span key={label} className={label === "STATUS" ? STATUS_CLASS[statusVal] : undefined} style={{ minWidth: w ? `${w}ch` : undefined, flex: w ? undefined : 1 }}>
                  {String(get(r))}
                </span>
              ))}
            </div>
          );
        })}
        {!filtered.length && <div className="term-muted">no rows</div>}
      </div>
      {detail && (
        <div className="k9s-detail">
          {detail.kind === "pod" &&
            (() => {
              const p = kube.pods.find((x) => x.name === detail.name);
              return p ? (
                <>
                  <div>name: {p.name}</div>
                  <div>node: {p.node ?? "<none>"}</div>
                  <div>status: {p.phase}</div>
                  <div>restarts: {p.restarts}</div>
                  <div>image: {p.image}</div>
                </>
              ) : (
                <div className="term-muted">(gone)</div>
              );
            })()}
          {detail.kind === "node" &&
            (() => {
              const n = kube.nodes.find((x) => x.name === detail.name);
              return n ? (
                <>
                  <div>name: {n.name}</div>
                  <div>status: {n.status}</div>
                  <div>capacity: {n.cpuCapacity}m / {n.memCapacity}Mi</div>
                </>
              ) : (
                <div className="term-muted">(gone)</div>
              );
            })()}
        </div>
      )}
      <div className="k9s-cmdbar">
        {prompt ? `scale to: ${prompt.value}_` : filtering ? `/${filter}_` : cmd ? `${cmd}_` : msg}
      </div>
      <div className="term-muted k9s-hint">
        \u2191\u2193/j k move \u00b7 Enter/d describe \u00b7 ctrl+k kill \u00b7 s scale \u00b7 r rollout restart \u00b7 :view \u00b7 / filter \u00b7 q/Esc quit
      </div>
    </div>
  );
};

// ───────────── npx (a mini in-browser preview of `npx laladwesh`) ─────────────
// The real thing is an Ink app in cli/; this is a web-preview pass over the same data
// (/portfolio.json), not a reimplementation of its screens.
const NPX_MENU = ["Case studies", "Incidents", "About", "Contact"];

const npxBoxWidth = (lines) => Math.max(8, ...lines.map((l) => l.length));

export const Npx = ({ onExit }) => {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [screen, setScreen] = useState("home"); // home | caseStudies | incidents | about | contact
  const [selected, setSelected] = useState(0);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/portfolio.json")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const list = screen === "caseStudies" ? data?.caseStudies ?? [] : screen === "incidents" ? data?.incidents ?? [] : [];

  useKeys((e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key;
    if (key === "q" || key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (detail) {
        setDetail(null);
        return;
      }
      if (screen !== "home") {
        setScreen("home");
        setSelected(0);
        return;
      }
      onExit(null);
      return;
    }
    if (detail) {
      if (key === "o") {
        e.preventDefault();
        window.open(detail.url, "_blank", "noopener,noreferrer");
      }
      return;
    }
    if (screen === "home") {
      if (key === "ArrowDown" || key === "j") {
        setSelected((i) => Math.min(NPX_MENU.length - 1, i + 1));
        e.preventDefault();
      } else if (key === "ArrowUp" || key === "k") {
        setSelected((i) => Math.max(0, i - 1));
        e.preventDefault();
      } else if (key === "Enter") {
        e.preventDefault();
        const label = NPX_MENU[selected];
        if (label === "Case studies") {
          setScreen("caseStudies");
          setSelected(0);
        } else if (label === "Incidents") {
          setScreen("incidents");
          setSelected(0);
        } else setScreen(label === "About" ? "about" : "contact");
      }
      return;
    }
    if (screen === "caseStudies" || screen === "incidents") {
      if (key === "ArrowDown" || key === "j") {
        setSelected((i) => Math.min(Math.max(list.length - 1, 0), i + 1));
        e.preventDefault();
      } else if (key === "ArrowUp" || key === "k") {
        setSelected((i) => Math.max(0, i - 1));
        e.preventDefault();
      } else if (key === "Enter" && list[selected]) {
        e.preventDefault();
        setDetail(list[selected]);
      }
    }
  });

  const statusDot = failed ? "offline \u00b7 trying again won't help here" : data ? "live \u00b7 avinashgupta.in" : "loading\u2026";

  return (
    <div className="term-npx" aria-label="npx laladwesh, a web preview">
      <div className="term-npx-head">
        <pre className="term-npx-art" aria-hidden="true">
          {AG_ART.join("\n")}
        </pre>
        <div className="term-npx-info">
          <div className="term-strong">{data?.name ?? aboutMe.name}</div>
          <div className="term-muted">{data?.roleLine ?? "\u2026"}</div>
          <div className="term-muted">{data?.highlight ?? ""}</div>
        </div>
      </div>

      {detail ? (
        <div className="term-npx-detail">
          <div className="term-strong">{detail.title}</div>
          {"summary" in detail && <div>{detail.summary}</div>}
          {"severity" in detail && detail.severity && <div className="term-muted">{detail.severity}</div>}
          <div className="term-muted">{detail.url}</div>
          <div className="term-muted">press o to open in your browser \u00b7 q/Esc back</div>
        </div>
      ) : screen === "home" ? (
        <div className="term-npx-box">
          <div className="term-muted">{"\u250c" + "\u2500".repeat(npxBoxWidth(NPX_MENU) + 4) + "\u2510"}</div>
          {NPX_MENU.map((label, i) => (
            <div key={label} className={`term-npx-row${i === selected ? " term-npx-row--sel" : ""}`}>
              {"\u2502"} {i === selected ? "\u276f" : " "} {label.padEnd(npxBoxWidth(NPX_MENU))} {"\u2502"}
            </div>
          ))}
          <div className="term-muted">{"\u2514" + "\u2500".repeat(npxBoxWidth(NPX_MENU) + 4) + "\u2518"}</div>
        </div>
      ) : screen === "about" ? (
        <div className="term-npx-detail">
          <div>{data?.now?.building}</div>
          <div>{data?.now?.learning}</div>
          <div className="term-muted">{data?.now?.updated}</div>
        </div>
      ) : screen === "contact" ? (
        <div className="term-npx-detail">
          {(data?.contact ?? []).map((c) => (
            <div key={c.label}>
              {c.label}: <span className="term-muted">{c.link}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="term-npx-box">
          {list.length ? (
            list.map((item, i) => (
              <div key={item.id ?? item.slug} className={`term-npx-row${i === selected ? " term-npx-row--sel" : ""}`}>
                {i === selected ? "\u276f " : "  "}
                {item.id ? `${item.id} ${item.severity ? `[${item.severity}] ` : ""}` : ""}
                {item.title}
              </div>
            ))
          ) : (
            <div className="term-muted">{failed ? "couldn't load portfolio.json" : "loading\u2026"}</div>
          )}
        </div>
      )}

      <div className="term-muted term-npx-status">
        web preview \u00b7 run it for real: npx laladwesh \u00b7 {statusDot}
      </div>
      <div className="term-muted term-npx-hint">\u2191\u2193/j k move \u00b7 Enter open \u00b7 q/Esc back</div>
    </div>
  );
};

// ───────────── typespeed ─────────────
const sentences = () => {
  const pool = [];
  const add = (text) =>
    text
      .split(/(?<=[.!?])\s+/)
      .map((t) => t.replace(/\s+/g, " ").trim())
      .filter((t) => t.length >= 30 && t.length <= 92 && !/[^\x20-\x7E]/.test(t))
      .forEach((t) => pool.push(t));
  add(aboutMe.intro);
  projects.forEach((p) => add(p.content));
  return pool;
};
const SENTENCES = sentences();
const pick = () => SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
const DURATION = 30;
const BEST_KEY = "term-best-wpm";

export const bestWpm = () => {
  try {
    return Number(sessionStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};

export const TypeSpeed = ({ onExit }) => {
  const [lines, setLines] = useState(() => [pick(), pick()]);
  const [typed, setTyped] = useState("");
  const [left, setLeft] = useState(DURATION);
  const stats = useRef({ total: 0, correct: 0, started: 0 });
  const [started, setStarted] = useState(false);

  useKeys((e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onExit({ cancelled: true });
      return;
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      e.stopPropagation();
      setTyped((t) => t.slice(0, -1));
      return;
    }
    if (e.key.length !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    if (!stats.current.started) {
      stats.current.started = performance.now();
      setStarted(true);
    }
    const target = lines[0];
    const next = typed + e.key;
    stats.current.total += 1;
    if (e.key === target[typed.length]) stats.current.correct += 1;
    if (next.length >= target.length) {
      setLines(([, ...rest]) => [...rest, pick()]);
      setTyped("");
    } else setTyped(next);
  });

  useEffect(() => {
    if (!started) return undefined;
    const id = setInterval(() => {
      const elapsed = (performance.now() - stats.current.started) / 1000;
      const remaining = Math.max(0, DURATION - elapsed);
      setLeft(remaining);
      if (remaining <= 0) {
        clearInterval(id);
        const { total, correct } = stats.current;
        const wpm = Math.round(correct / 5 / (DURATION / 60));
        const accuracy = total ? Math.round((correct / total) * 100) : 0;
        const prev = bestWpm();
        const best = Math.max(prev, wpm);
        try {
          sessionStorage.setItem(BEST_KEY, String(best));
        } catch {
          /* ignore */
        }
        onExit({ wpm, accuracy, best, newBest: wpm > prev });
      }
    }, 200);
    return () => clearInterval(id);
  }, [started, onExit]);

  const target = lines[0];
  return (
    <div className="term-type">
      <div className="term-muted">
        typespeed / {started ? `${Math.ceil(left)}s left` : "press any key to start"} / Esc quits
      </div>
      <div className="term-type-line">
        {[...target].map((c, i) => (
          <span key={i} className={i < typed.length ? (typed[i] === c ? "term-type-ok" : "term-type-bad") : i === typed.length ? "term-type-cur" : ""}>
            {c}
          </span>
        ))}
      </div>
      {lines.slice(1).map((l, i) => (
        <div key={i} className="term-muted term-type-next">
          {l}
        </div>
      ))}
    </div>
  );
};
