import { useEffect, useRef, useState } from "react";
import { CONTACT_EMAIL, mailto } from "../lib/email";
import { copyText } from "../lib/clipboard";
import PencilNote from "./PencilNote";
import MailboxButton from "./MailboxButton";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// who: "client" types in, char by char; "server" lines appear whole, instantly — the way a real
// SMTP session looks from either side of the wire.
const LINES = [
  { who: "client", text: "$ nc avinashgupta.in 25" },
  { who: "server", text: "220 avinashgupta.in ESMTP ready \u00b7 usually replies within a day" },
  { who: "client", text: "HELO you" },
  { who: "server", text: "250 hello, nice to meet you" },
  { who: "client", text: `RCPT TO:<${CONTACT_EMAIL}>` },
  { who: "server", text: "250 OK \u00b7 I read every one" },
];

const CHAR_MS = 18;

// A small dark terminal (same device chrome as the hero terminal) that, once scrolled into view,
// types out a real-looking SMTP conversation — a creative way to show one plain fact: my email.
const SmtpHandshake = () => {
  const rootRef = useRef(null);
  const [started, setStarted] = useState(() => reduced());
  const [done, setDone] = useState(() => reduced());
  const [shownLines, setShownLines] = useState(() => (reduced() ? LINES.length : 0));
  const [typedLen, setTypedLen] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (started) return undefined;
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setStarted(true);
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setStarted(true);
    });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!started || done) return undefined;
    let cancelled = false;
    let lineIdx = shownLines;
    let charIdx = typedLen;

    const step = () => {
      if (cancelled) return;
      if (lineIdx >= LINES.length) {
        setDone(true);
        return;
      }
      const line = LINES[lineIdx];
      if (line.who === "server") {
        lineIdx += 1;
        setShownLines(lineIdx);
        setTypedLen(0);
        setTimeout(step, 160);
        return;
      }
      charIdx += 1;
      setTypedLen(charIdx);
      if (charIdx >= line.text.length) {
        lineIdx += 1;
        setShownLines(lineIdx);
        setTypedLen(0);
        setTimeout(step, 160);
      } else {
        setTimeout(step, CHAR_MS);
      }
    };
    const t = setTimeout(step, CHAR_MS);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const skip = () => {
    if (done) return;
    setDone(true);
    setShownLines(LINES.length);
    setTypedLen(0);
  };

  const finished = LINES.slice(0, shownLines);
  const typingLine = !done && LINES[shownLines] && LINES[shownLines].who === "client" ? LINES[shownLines].text.slice(0, typedLen) : null;
  const fullText = LINES.map((l) => l.text).join(". ");

  const copy = async (e) => {
    e.stopPropagation();
    const ok = await copyText(CONTACT_EMAIL);
    setCopied(ok);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="smtp-wrap">
      <div className="smtp" ref={rootRef} onClick={skip} role="img" aria-label={`SMTP handshake with avinashgupta.in. ${fullText}`}>
        <div className="smtp-bar">
          <span className="smtp-dots" aria-hidden="true">
            <span className="smtp-dot smtp-dot--a" />
            <span className="smtp-dot smtp-dot--b" />
            <span className="smtp-dot smtp-dot--c" />
          </span>
          <span className="smtp-title">smtp \u00b7 avinashgupta.in</span>
        </div>
        <div className="smtp-body" aria-hidden="true">
          {finished.map((l, i) => (
            <div key={i} className={`smtp-line${l.who === "client" ? " smtp-line--client" : ""}`}>
              {l.text}
            </div>
          ))}
          {typingLine !== null && (
            <div className="smtp-line smtp-line--client">
              {typingLine}
              <span className="term-cursor" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
      <div className="smtp-side">
        <div className="smtp-actions">
          <a className="btn-primary" href={mailto("Hello from avinashgupta.in")} onClick={(e) => e.stopPropagation()}>
            compose
          </a>
          <button type="button" className="btn" onClick={copy}>
            {copied ? "copied \u2713" : "copy"}
          </button>
        </div>
        <MailboxButton />
      </div>
      <PencilNote id="smtp" />
    </div>
  );
};

export default SmtpHandshake;
