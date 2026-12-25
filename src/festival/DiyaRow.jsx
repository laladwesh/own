import { useSyncExternalStore } from "react";
import { subscribeFestivalFlags, currentFestival } from "./festivalStore";

// A row of flickering pixel diyas along the footer, Diwali only.
const DiyaRow = () => {
  const flags = useSyncExternalStore(subscribeFestivalFlags, () => null);
  void flags;
  const festival = currentFestival();
  if (festival?.id !== "diwali") return null;
  return (
    <p className="festival-diya-row" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="festival-diya">
          {"\u{1FA94}"}
        </span>
      ))}
    </p>
  );
};

export default DiyaRow;
