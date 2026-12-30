import { CONTACT_EMAIL, mailto } from "../lib/email";

// A tiny pixel mailbox, in the site's device style (see PixelPrinter). Hovering raises its flag
// (~200ms) and shows the address; clicking it opens a compose draft, same as the [compose] button.
const SHELL = [
  "....BBBBBBBB....",
  "...B........B...",
  "..B..........B..",
  ".B............B.",
  ".B....DDDD....B.",
  ".B....DDDD....B.",
  ".BBBBBBBBBBBBBB.",
  "......PP........",
  "......PP........",
  "......PP........",
];
const FILL = { B: "#A33B2E", D: "#5A1F18" };

const MailboxButton = () => (
  <a className="mailbox-btn" href={mailto("Hello from avinashgupta.in")} aria-label={`Email me at ${CONTACT_EMAIL}`}>
    <svg className="mailbox-svg" viewBox="0 0 16 10" width={56} height={36} aria-hidden="true" shapeRendering="crispEdges">
      {SHELL.flatMap((row, y) =>
        [...row].map((c, x) => (c === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={FILL[c]} />))
      )}
      <rect className="mailbox-flag" x="0" y="1" width="2" height="2" fill="#E8A33D" />
    </svg>
    <span className="mailbox-tip" aria-hidden="true">
      {CONTACT_EMAIL}
    </span>
  </a>
);

export default MailboxButton;
