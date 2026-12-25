import { siteDomain } from "../constants";
import { useLocation } from "react-router-dom";
import DeployLine from "./DeployLine";
import FollowDevice from "./FollowDevice";
import Invite from "./Invite";
import PencilNote from "./PencilNote";
import { ghLink } from "../lib/follow";
import { BUILD } from "../lib/deploy";
import { siteCountFor } from "../fullstack/mesh";
import DiyaRow from "../festival/DiyaRow";
import FestivalPencilNote from "../festival/FestivalPencilNote";

// A pixel heart in the same style as the daemon, drawn in the ink colour.
const HEART = [
  ".XX...XX.",
  "XXXX.XXXX",
  "XXXXXXXXX",
  "XXXXXXXXX",
  ".XXXXXXX.",
  "..XXXXX..",
  "...XXX...",
  "....X....",
];

// Claude Code is a coding agent that lives in the terminal, so its mark here is a pixel
// terminal window with a prompt.
const TERMINAL = [
  "XXXXXXXXXXXX",
  "X..........X",
  "X.X........X",
  "X..X.......X",
  "X.X........X",
  "X.....XXX..X",
  "X..........X",
  "XXXXXXXXXXXX",
];

const ClaudeCodeMark = () => (
  <svg className="footer-mark" viewBox="0 0 12 8" width="30" height="20" role="img" aria-label="Claude Code" fill="currentColor" shapeRendering="crispEdges">
    <title>Claude Code</title>
    {TERMINAL.flatMap((row, y) =>
      [...row].map((c, x) => (c === "X" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null))
    )}
  </svg>
);

const Heart = () => (
  <svg className="footer-heart" viewBox="0 0 9 8" width="14" height="12" role="img" aria-label="love" fill="currentColor" shapeRendering="crispEdges">
    {HEART.flatMap((row, y) =>
      [...row].map((c, x) => (c === "X" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null))
    )}
  </svg>
);

// Static status line. The deploy date is injected at build time (vite.config.js).
// The follow device sits with the status rack on the homepage; on every other page a compact one lives here.
const Footer = () => {
  const { pathname } = useLocation();
  return (
    <footer className="site-footer">
      {pathname !== "/" && <FollowDevice compact />}
      <p>
        <DeployLine /> / {siteDomain}
        <Invite priority={4} className="footer-follow">
          {" "}
          &middot; built in public &middot; <a {...ghLink}>follow along &#8599;</a>
        </Invite>
      </p>
      <p className="footer-credit">
        Made with <Heart /> by Avinash and <ClaudeCodeMark />
      </p>
      <p className="footer-pattern">
        <PencilNote id="mesh" />
        network seed: {BUILD.sha} &middot; {siteCountFor(typeof window !== "undefined" ? window.innerWidth : 1280)} nodes &middot; re-drawn on every deploy
      </p>
      <DiyaRow />
      <FestivalPencilNote />
    </footer>
  );
};

export default Footer;
