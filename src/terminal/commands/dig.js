import { h } from "../h.js";
import { Muted } from "../ui.jsx";
import { siteDomain } from "../../constants/index.js";

const RECORDS = [
  "Avinash Gupta \u00b7 DevOps Platform Engineer (2027) \u00b7 IIT Guwahati",
  "contact: guptaavinash302@gmail.com \u00b7 github.com/laladwesh",
  `try: curl -L ${siteDomain}/cli.txt \u00b7 npx laladwesh`,
];

export default {
  name: "dig",
  group: "me",
  summary: `dig TXT ${siteDomain} +short \u2014 the same contact card, from DNS`,
  usage: `dig TXT ${siteDomain} +short`,
  description: "A few TXT records on the domain, so even a DNS lookup finds a way to reach me. Added alongside any existing TXT records (SPF, verification) \u2014 never replacing them.",
  example: `dig TXT ${siteDomain} +short`,
  run() {
    return h("div", null, ...RECORDS.map((r, i) => h("div", { key: i }, `"${r}"`)));
  },
};
