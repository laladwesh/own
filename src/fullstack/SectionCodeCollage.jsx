import { useEffect, useRef, useState } from "react";
import sectionCode from "virtual:section-code";
import EditorWindow from "./EditorWindow";
import TraceWindow from "./TraceWindow";
import XxdWindow from "./XxdWindow";
import { rotationFor, widthFor, cropFor } from "./highlight";

// The ≥1280px side-margin collage: trace near the top, one editor window beside each real
// section (alternating left/right, a real "first shown" time, a deterministic crop/rotation so
// it reads as an overlapping stack of real windows), xxd near the bottom. `rootRef` is the page
// wrapper these positions are measured against.
const t0 = typeof performance !== "undefined" ? performance.now() : 0;

const SectionCodeCollage = ({ rootRef }) => {
  const [positions, setPositions] = useState(null);
  const [firstShown, setFirstShown] = useState({});

  useEffect(() => {
    const measure = () => {
      const root = rootRef.current;
      if (!root) return;
      const baseTop = root.getBoundingClientRect().top + window.scrollY;
      const sections = Array.from(root.querySelectorAll("section[id]"));
      const pos = {};
      sections.forEach((el) => {
        pos[el.id] = Math.round(el.getBoundingClientRect().top + window.scrollY - baseTop);
      });
      setPositions(pos);
    };
    measure();
    window.addEventListener("resize", measure);
    const t = setTimeout(measure, 800);
    return () => {
      window.removeEventListener("resize", measure);
      clearTimeout(t);
    };
  }, [rootRef]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return undefined;
    const sections = Array.from(root.querySelectorAll("section[id]"));
    if (!sections.length) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        setFirstShown((prev) => {
          let changed = false;
          const next = { ...prev };
          entries.forEach((e) => {
            if (e.isIntersecting && next[e.target.id] === undefined) {
              next[e.target.id] = Math.round(performance.now() - t0);
              changed = true;
            }
          });
          return changed ? next : prev;
        });
      },
      { threshold: 0.2 }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [rootRef]);

  if (!positions) return null;
  const ids = Object.keys(sectionCode).filter((id) => positions[id] !== undefined);
  const lastTop = ids.length ? positions[ids[ids.length - 1]] : 0;

  return (
    <div className="fs-collage">
      <TraceWindow
        className="fs-collage-item fs-collage-item--left"
        style={{ top: 20, left: cropFor("trace-top"), width: 360 }}
      />
      {ids.map((id, i) => {
        const side = i % 2 === 0 ? "left" : "right";
        const section = sectionCode[id];
        return (
          <EditorWindow
            key={id}
            path={section.path}
            lines={section.lines}
            ms={firstShown[id]}
            maxLines={12}
            className={`fs-collage-item fs-collage-item--${side}`}
            style={{
              top: positions[id] + 60,
              [side]: cropFor(id),
              width: widthFor(id),
              transform: `rotate(${rotationFor(id)}deg)`,
            }}
          />
        );
      })}
      <XxdWindow
        compact
        className="fs-collage-item fs-collage-item--right"
        style={{ top: lastTop + 420, right: cropFor("xxd-bottom"), width: 340 }}
      />
    </div>
  );
};

export default SectionCodeCollage;
