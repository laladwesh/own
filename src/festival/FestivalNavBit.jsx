import { useEffect, useState } from "react";
import { currentFestival } from "./festivalStore";
import { nextMidnightIST, nowIST } from "../constants/festivals";

const pad = (n) => String(n).padStart(2, "0");

// The New Year countdown chip and the Independence/Republic Day flag strip — both tiny, both
// only ever shown during their own festival window.
const FestivalNavBit = () => {
  const [festival, setFestival] = useState(() => currentFestival());

  useEffect(() => {
    const id = setInterval(() => setFestival(currentFestival()), 1000);
    return () => clearInterval(id);
  }, []);

  if (festival?.id === "newyear" && nowIST().getMonth() === 11) {
    const target = nextMidnightIST();
    const year = nowIST().getFullYear() + 1;
    const ms = Math.max(0, target.getTime() - Date.now());
    const totalS = Math.floor(ms / 1000);
    const h = Math.floor(totalS / 3600);
    const m = Math.floor((totalS % 3600) / 60);
    const s = totalS % 60;
    return (
      <span className="festival-chip" aria-label={`${year} in ${h} hours ${m} minutes ${s} seconds`}>
        {year} in {pad(h)}:{pad(m)}:{pad(s)}
      </span>
    );
  }

  if (festival?.id === "independence" || festival?.id === "republic") {
    return <span className="festival-flag-strip" aria-hidden="true" />;
  }

  return null;
};

export default FestivalNavBit;
