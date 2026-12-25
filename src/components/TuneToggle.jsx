import { setTune, useTune } from "../view/store";

// "View as" — a segmented pill in the navbar: Engineer (the site as it always was) or Everyone
// (the same site, with plain-English help). Replaces the old tuning-dial device; the choice is
// still remembered for the session (src/view/store.js).
const OPTIONS = [
  { value: "engineer", icon: "</>", label: "Engineer", title: "the full technical version" },
  { value: "human", icon: "Aa", label: "Everyone", title: "everything explained in plain English" },
];

const TuneToggle = ({ className = "" }) => {
  const tune = useTune();
  const activeIdx = tune === "human" ? 1 : 0;

  const onKeyDown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setTune(OPTIONS[activeIdx === 0 ? 1 : 0].value);
    }
  };

  return (
    <div
      className={`view-switch ${className}`}
      role="radiogroup"
      aria-label="View the site as"
      onKeyDown={onKeyDown}
    >
      <span className="view-switch-label" aria-hidden="true">
        View as
      </span>
      <span className="view-switch-pill">
        <span className="view-switch-thumb" style={{ transform: `translateX(${activeIdx * 100}%)` }} aria-hidden="true" />
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={tune === o.value}
            title={o.title}
            className={`view-switch-opt${tune === o.value ? " view-switch-opt--on" : ""}`}
            tabIndex={tune === o.value ? 0 : -1}
            onClick={() => setTune(o.value)}
          >
            <span className="view-switch-icon" aria-hidden="true">
              {o.icon}
            </span>
            <span className="view-switch-text">{o.label}</span>
          </button>
        ))}
      </span>
    </div>
  );
};

export default TuneToggle;
