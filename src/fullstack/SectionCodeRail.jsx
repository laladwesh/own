import { useEffect, useRef, useState } from "react";
import sectionCode from "virtual:section-code";
import PencilNote from "../components/PencilNote";

// Layer A of the "full stack, literally" background: as you scroll, the margin shows the real
// source of whichever section is on screen (see virtual:section-code, built in vite.config.js).
// The "first shown" time is real too — it's measured from this component's mount to the moment
// each section first enters the viewport, not a faked render time.
const t0 = typeof performance !== "undefined" ? performance.now() : 0;

const SectionCodeRail = () => {
  const [activeId, setActiveId] = useState(null);
  const firstShown = useRef({});
  const ratios = useRef({});

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll("main section[id]"));
    if (!sections.length || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          ratios.current[e.target.id] = e.intersectionRatio;
          if (e.isIntersecting && firstShown.current[e.target.id] === undefined) {
            firstShown.current[e.target.id] = Math.round(performance.now() - t0);
          }
        });
        const best = Object.entries(ratios.current).sort((a, b) => b[1] - a[1])[0];
        if (best && best[1] > 0.15) setActiveId(best[0]);
      },
      { threshold: [0, 0.15, 0.3, 0.5, 0.75, 1] }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  const section = activeId && sectionCode[activeId];
  if (!section) return null;
  const ms = firstShown.current[activeId];

  return (
    <div className="fullstack-layer fullstack-code-rail">
      <PencilNote id="sectionCode" />
      <p className="fullstack-code-path" aria-hidden="true">
        {section.path}
      </p>
      {ms !== undefined && (
        <p className="fullstack-code-ms" aria-hidden="true">
          first shown {ms}ms after load
        </p>
      )}
      <div aria-hidden="true">
        {section.lines.map((line, i) => (
          <div key={i} className="fullstack-code-line">
            <span className="fullstack-code-gutter">{i + 1}</span>
            <span className="fullstack-code-text">{line || " "}</span>
          </div>
        ))}
      </div>
      <p className="vh">The real source behind this section of the page: {section.path}.</p>
    </div>
  );
};

export default SectionCodeRail;
