import { useState } from "react";
import { copyText } from "../lib/clipboard";
import PencilNote from "./PencilNote";

// "Other ways in": the site from any terminal, no browser needed. See public/cli.txt,
// public/portfolio.json, cli/ (the npx package) and the DNS TXT records.
const COMMANDS = ["curl -L avinashgupta.in/cli.txt", "npx laladwesh", "dig TXT avinashgupta.in +short"];

const CopyLine = ({ cmd }) => {
  const [status, setStatus] = useState("");
  const onCopy = async () => {
    const ok = await copyText(cmd);
    setStatus(ok ? "copied" : "copy failed");
    setTimeout(() => setStatus(""), 1500);
  };
  return (
    <p className="other-ways-line">
      <span className="describe-cmd">$ {cmd}</span>
      <span className="copy-wrap">
        <span className="copy-status" role="status" aria-live="polite">
          {status}
        </span>
        <button type="button" className="btn copy-btn" onClick={onCopy}>
          copy
        </button>
      </span>
    </p>
  );
};

const OtherWaysIn = () => (
  <div className="other-ways-in">
    <p className="other-ways-title">Other ways in</p>
    {COMMANDS.map((cmd) => (
      <CopyLine key={cmd} cmd={cmd} />
    ))}
    <p className="other-ways-hint describe-cmd">Windows PowerShell: use curl.exe -L avinashgupta.in/cli.txt</p>
    <PencilNote id="otherWaysIn" />
  </div>
);

export default OtherWaysIn;
