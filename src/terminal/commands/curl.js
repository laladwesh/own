import { h } from "../h.js";
import { Ext, Muted } from "../ui.jsx";
import { aboutMe, repoLink, resumeLink, siteDomain, socialMedia } from "../../constants/index.js";

const name = aboutMe.name.toUpperCase().split("").join(" ");
const BANNER = [`+${"-".repeat(name.length + 4)}+`, `|  ${name}  |`, `+${"-".repeat(name.length + 4)}+`];

const link = (label) => socialMedia.find((s) => s.label === label)?.link;

export default {
  name: "curl",
  group: "me",
  summary: "fetch the site as a text banner",
  usage: "curl avinashgupta.in   |   curl avinashgupta.in/cli.txt",
  description: "Prints a small ASCII banner with my name and links, the way a terminal would see the site. The real thing: curl avinashgupta.in/cli.txt in an actual terminal gets you an ANSI page generated at build time.",
  example: "curl avinashgupta.in",
  run(args) {
    const raw = args[0] ?? "";
    const target = raw.replace(/^https?:\/\//, "").replace(/\/$/, "");
    const isCliTxt = target === `${siteDomain}/cli.txt` || target === `www.${siteDomain}/cli.txt`;
    if (target !== siteDomain && target !== `www.${siteDomain}` && !isCliTxt) {
      return h(Muted, null, `curl: (6) could not resolve host: ${raw}. try: curl ${siteDomain}`);
    }
    if (isCliTxt) {
      return h(
        "div",
        null,
        h(Muted, null, `(this is a simulation of the real file — in an actual terminal:)`),
        h("pre", { className: "term-pre" }, `$ curl ${siteDomain}/cli.txt`),
        h("div", null, "an ANSI-coloured terminal page: logo, name, next, 3 case studies,"),
        h("div", null, "3 incidents, contact, and `try: npx laladwesh` at the bottom.")
      );
    }
    return h(
      "div",
      null,
      h("pre", { className: "term-pre" }, `${BANNER.join("\n")}\n${aboutMe.name}  /  ${aboutMe.tagLine.split(" | ").join(" / ")}`),
      h("div", null, "site      ", h(Ext, { href: `https://${siteDomain}` }, siteDomain)),
      h("div", null, "github    ", h(Ext, { href: repoLink }, repoLink)),
      h("div", null, "linkedin  ", h(Ext, { href: link("LinkedIn") }, link("LinkedIn"))),
      h("div", null, "email     ", h(Ext, { href: link("Email (Gmail)") }, link("Email (Gmail)").replace("mailto:", ""))),
      h("div", null, "resume    ", h(Ext, { href: resumeLink }, "resume.pdf")),
      h("div", null, h(Muted, null, `also real: curl ${siteDomain}/cli.txt \u00b7 npx laladwesh \u00b7 dig TXT ${siteDomain} +short`))
    );
  },
};
