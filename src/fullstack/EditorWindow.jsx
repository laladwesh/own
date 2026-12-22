import { highlightLine } from "./highlight";
import Window from "./Window";

// Editor window content: the real, trimmed source of one homepage section (see virtual:section-
// code in vite.config.js), with a line-number gutter and a small syntax highlighter.
const EditorWindow = ({ path, lines, ms, maxLines, className = "", style }) => {
  const shown = maxLines ? lines.slice(0, maxLines) : lines;
  return (
    <Window
      title={path}
      footer={ms !== undefined ? `rendered in ${ms}ms` : undefined}
      className={`fs-editor-window ${className}`}
      style={style}
    >
      <div aria-hidden="true">
        {shown.map((line, i) => (
          <div key={i} className="fs-code-line">
            <span className="fs-code-gutter">{i + 1}</span>
            <span className="fs-code-text">
              {highlightLine(line || " ").map((s, j) => (
                <span key={j} className={s.c ? `fs-tok-${s.c}` : undefined}>
                  {s.t}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
      <p className="vh">The real source behind this section of the page: {path}.</p>
    </Window>
  );
};

export default EditorWindow;
