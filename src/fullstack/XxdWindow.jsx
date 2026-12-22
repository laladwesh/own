import { useEffect, useState } from "react";
import Window from "./Window";

// Xxd window content: a real hexdump of the site's own built JS bundle, generated once per build
// by the `hexdump` Vite plugin (see vite.config.js) and fetched here as a plain static asset. In
// dev there's no build output yet, so this quietly shows nothing.
const useHexDump = () => {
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
  return { dump, failed };
};

const Row = ({ row, hoverKey, setHoverKey }) => (
  <div className="fs-hex-row">
    <span className="fs-hex-offset">{row.offset.toString(16).padStart(6, "0")}</span>
    <span>
      {row.hex.map((h, i) => {
        const key = `${row.offset}-${i}`;
        return (
          <span
            key={i}
            className={`fs-hex-byte${hoverKey === key ? " fs-hex-byte--on" : ""}`}
            onMouseEnter={() => setHoverKey(key)}
            onMouseLeave={() => setHoverKey((k) => (k === key ? null : k))}
          >
            {h}{" "}
          </span>
        );
      })}
    </span>
    <span className="fs-hex-ascii">
      {[...row.ascii].map((c, i) => {
        const key = `${row.offset}-${i}`;
        return (
          <span key={i} className={hoverKey === key ? "fs-hex-ascii--on" : undefined}>
            {c}
          </span>
        );
      })}
    </span>
  </div>
);

const XxdWindow = ({ compact = false, className = "", style }) => {
  const { dump, failed } = useHexDump();
  const [hoverKey, setHoverKey] = useState(null);
  if (failed || !dump) return null;
  const rows = dump.head.slice(0, compact ? 8 : 16);

  return (
    <Window title={`xxd dist/assets/${dump.file}`} className={`fs-xxd-window ${className}`} style={style}>
      <div aria-hidden="true">
        {rows.map((row) => (
          <Row key={row.offset} row={row} hoverKey={hoverKey} setHoverKey={setHoverKey} />
        ))}
      </div>
      <p className="vh">A hexdump of this site&apos;s own built JavaScript bundle, {dump.file}.</p>
    </Window>
  );
};

export default XxdWindow;
