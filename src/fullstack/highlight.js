// A small, deliberately imperfect syntax highlighter for the editor windows — good enough to look
// right in a decorative margin, not a real parser. Order: comments, strings, JSX-ish tags, keywords.
const KEYWORDS = new Set([
  "import", "from", "export", "default", "const", "let", "var", "function", "return",
  "if", "else", "for", "while", "of", "in", "new", "class", "extends", "typeof", "async",
  "await", "true", "false", "null", "undefined", "this", "switch", "case", "break", "try",
  "catch", "finally", "throw", "static", "get", "set", "yield", "void", "delete", "instanceof",
]);

const TOKEN_RE = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(<\/?[A-Za-z][\w.]*)|\b([A-Za-z_$][\w$]*)\b/gm;

export const highlightLine = (line) => {
  const spans = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN_RE)) {
    if (m.index > last) spans.push({ t: line.slice(last, m.index), c: "" });
    const [, comment, str, tag, word] = m;
    if (comment) spans.push({ t: comment, c: "cm" });
    else if (str) spans.push({ t: str, c: "str" });
    else if (tag) spans.push({ t: tag, c: "tag" });
    else if (word && KEYWORDS.has(word)) spans.push({ t: word, c: "kw" });
    else spans.push({ t: m[0], c: "" });
    last = m.index + m[0].length;
  }
  if (last < line.length) spans.push({ t: line.slice(last), c: "" });
  return spans;
};

// A short, deterministic rotation (-2..2deg) and size pick, from a string id — no Math.random,
// so layout is stable between renders.
export const hashOf = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};
export const rotationFor = (id) => (hashOf(id) % 9) / 2 - 2; // -2 .. 2, in 0.5 steps
export const widthFor = (id) => [300, 340, 380, 420][hashOf(id) % 4];
export const cropFor = (id) => -(hashOf(id) % 30); // 0 .. -29px, some cropped by the viewport edge
