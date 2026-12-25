import { useState } from "react";
import { discover } from "../terminal/discovery";
import { canTriggerChaos, liftCover, triggerChaos } from "./chaosStore";

// A small device near the status rack: a red mushroom button under a flip-up safety cover.
// First click lifts the cover, second click presses it — purely a client-side simulation, see
// chaosStore.js. Rate-limited to once a minute (shared with the `chaos` terminal command).
const ChaosButton = () => {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState(null);

  const onClick = () => {
    if (!open) {
      setOpen(true);
      liftCover();
      return;
    }
    if (!canTriggerChaos()) {
      setMsg("already went off once this minute. try again shortly.");
      setTimeout(() => setMsg(null), 3000);
      return;
    }
    triggerChaos();
    discover("chaos");
    setOpen(false);
  };

  return (
    <div className="chaos-button-wrap">
      <p className="chaos-button-plate">DO NOT PRESS &middot; chaos mode</p>
      <button type="button" className={`chaos-button${open ? " chaos-button--open" : ""}`} onClick={onClick} aria-label={open ? "Press the chaos button" : "Lift the chaos button's safety cover"}>
        <span className="chaos-button-cover" aria-hidden="true" />
        <span className="chaos-button-mushroom" aria-hidden="true" />
      </button>
      {msg && <p className="chaos-button-msg">{msg}</p>}
    </div>
  );
};

export default ChaosButton;
