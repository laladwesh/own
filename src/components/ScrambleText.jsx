import { useEffect, useRef, useState } from "react";

// Used for the "View as" switch effect: a line of text scrambles through random characters and
// resolves left to right into its new value. `scrambleKey` is whatever changed (here, the tune) —
// the animation plays whenever it changes, not on first mount. prefers-reduced-motion: instant.
const CHARS = "#$/{}01";
const DURATION_MS = 450;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ScrambleText = ({ text, scrambleKey, maxDelayMs = 150 }) => {
  const [display, setDisplay] = useState(text);
  const prevKey = useRef(scrambleKey);
  const prevText = useRef(text);

  useEffect(() => {
    if (prevKey.current === scrambleKey && prevText.current === text) return undefined;
    prevKey.current = scrambleKey;
    prevText.current = text;
    if (reduced()) {
      setDisplay(text);
      return undefined;
    }
    let raf;
    const delay = Math.random() * maxDelayMs;
    let start = null;
    const tick = (now) => {
      if (start === null) start = now + delay;
      const t = Math.max(0, Math.min(1, (now - start) / DURATION_MS));
      const resolved = Math.floor(t * text.length);
      let out = "";
      for (let i = 0; i < text.length; i++) {
        out += i < resolved || text[i] === " " ? text[i] : CHARS[Math.floor(Math.random() * CHARS.length)];
      }
      setDisplay(out);
      if (now < start + DURATION_MS) raf = requestAnimationFrame(tick);
      else setDisplay(text);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrambleKey, text]);

  return display;
};

export default ScrambleText;
