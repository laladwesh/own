import { h } from "../h.js";
import { Reveal } from "../ui.jsx";
import { CONTACT_EMAIL, mailto } from "../../lib/email.js";

const LINES = [
  "$ nc avinashgupta.in 25",
  "220 avinashgupta.in ESMTP ready \u00b7 usually replies within a day",
  "HELO you",
  "250 hello, nice to meet you",
  `RCPT TO:<${CONTACT_EMAIL}>`,
  "250 OK \u00b7 I read every one",
  "opening your mail app...",
];

export default {
  name: "mail",
  group: "me",
  summary: "say hello the way two mail servers do",
  usage: "mail   |   mail hello",
  description: `Types out a small SMTP handshake with ${CONTACT_EMAIL}, then opens a pre-filled email draft.`,
  example: "mail",
  run(args, ctx) {
    return h(Reveal, {
      interval: 260,
      lines: LINES,
      onDone: () => ctx.openMail(mailto("Hello from avinashgupta.in")),
    });
  },
};
