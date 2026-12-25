import { currentFestival } from "./festivalStore";
import { useHuman } from "../view/store";

// Same visual language as PencilNote.jsx, but with the festival name filled in at render time —
// PencilNote itself only looks up a fixed id, and this text changes with the date.
const FestivalPencilNote = () => {
  const human = useHuman();
  const festival = currentFestival();
  if (!human || !festival) return null;
  return (
    <aside className="pencil" data-state="in" role="note">
      <svg className="pencil-arrow" viewBox="0 0 64 42" aria-hidden="true">
        <path pathLength="1" d="M58 3 C52 8 49 15 41 19 S24 28 12 34 M12 34 L21 33.5 M12 34 L15.5 26" />
      </svg>
      <span className="pencil-text">
        <span className="sr-only">note: </span>
        the site decorates itself for festivals. today: {festival.name}.
      </span>
    </aside>
  );
};

export default FestivalPencilNote;
