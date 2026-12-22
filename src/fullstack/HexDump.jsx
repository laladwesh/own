import { useEffect, useState } from "react";
import PencilNote from "../components/PencilNote";

// Layer C of the "full stack, literally" background: a real hexdump of the site's own built JS
// bundle, generated once per build by the `hexdump` Vite plugin (see vite.config.js) and fetched
// here as a plain static asset. In dev there's no build output yet, so this quietly shows nothing.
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
  <div className="fullstack-hex-row">
    <span className="fullstack-hex-offset">{row.offset.toString(16).padStart(6, "0")}</span>
    <span>
      {row.hex.map((h, i) => {
        const key = `${row.offset}-${i}`;
        return (
          <span
            key={i}
            className={`fullstack-hex-byte${hoverKey === key ? " fullstack-hex-byte--on" : ""}`}
            onMouseEnter={() => setHoverKey(key)}
            onMouseLeave={() => setHoverKey((k) => (k === key ? null : k))}
          >
            {h}{" "}
          </span>
        );
      })}
    </span>
    <span>
      {[...row.ascii].map((c, i) => {
        const key = `${row.offset}-${i}`;
        return (
          <span key={i} className={hoverKey === key ? "fullstack-hex-ascii--on" : undefined}>
            {c}
          </span>
        );
      })}
    </span>
  </div>
);

const HexDump = () => {
  const { dump, failed } = useHexDump();
  const [hoverKey, setHoverKey] = useState(null);
  if (failed) return null;
  if (!dump) return null;
  const rows = dump.head.slice(0, 16);

  return (
    <div className="fullstack-layer fullstack-hex">
      <PencilNote id="hexdump" />
      <p className="fullstack-hex-head" aria-hidden="true">
        xxd dist/assets/{dump.file} | head
      </p>
      <div aria-hidden="true">
        {rows.map((row) => (
          <Row key={row.offset} row={row} hoverKey={hoverKey} setHoverKey={setHoverKey} />
        ))}
      </div>
      <p className="vh">A hexdump of this site&apos;s own built JavaScript bundle, {dump.file}.</p>
    </div>
  );
};

export default HexDump;
