import { h } from "./h.js";

// Minimal SGR (ANSI colour code) parser for the 16 standard colours + bold + reset — just enough
// to render public/cli.txt's own output inside the terminal. No dependency: a tiny state machine
// over \x1b[<codes>m escapes.
const FG = {
  30: "#3a3a3a", 31: "#e5534b", 32: "#5fb49c", 33: "#e8a33d", 34: "#5b8dd9", 35: "#b57edc", 36: "#45b8d8", 37: "#d8d8d8",
  90: "#8a8a8a", 91: "#ff6b6b", 92: "#7fd9b9", 93: "#f2c14e", 94: "#7aa7ff", 95: "#d79bff", 96: "#6fe0f0", 97: "#ffffff",
};

const SGR_RE = /\x1b\[([0-9;]*)m/g;

export const ansiToReact = (text, keyPrefix = "a") => {
  const nodes = [];
  let bold = false;
  let color = null;
  let buf = "";
  let key = 0;

  const flush = () => {
    if (!buf) return;
    const style = {};
    if (color) style.color = color;
    if (bold) style.fontWeight = 700;
    nodes.push(h("span", { key: `${keyPrefix}${key++}`, style }, buf));
    buf = "";
  };

  let last = 0;
  SGR_RE.lastIndex = 0;
  let m;
  while ((m = SGR_RE.exec(text))) {
    buf += text.slice(last, m.index);
    flush();
    const codes = m[1].split(";").filter(Boolean).map(Number);
    if (!codes.length) codes.push(0);
    for (const code of codes) {
      if (code === 0) {
        bold = false;
        color = null;
      } else if (code === 1) bold = true;
      else if (FG[code]) color = FG[code];
    }
    last = SGR_RE.lastIndex;
  }
  buf += text.slice(last);
  flush();
  return nodes;
};
