import { h } from "../h.js";
import { Muted } from "../ui.jsx";
import CurlCliTxt from "../CurlCliTxt.jsx";
import { siteDomain } from "../../constants/index.js";

const strip = (raw) =>
  raw
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");

export default {
  name: "curl",
  aliases: ["curl.exe"],
  group: "me",
  summary: "fetch the site as a text banner",
  usage: "curl -L avinashgupta.in/cli.txt   (Windows: curl.exe -L ...)",
  description: "The real thing, for real: curl -L avinashgupta.in/cli.txt fetches the build-time ANSI page this site serves, and renders it right here. -L matters \u2014 the server redirects http to https, and curl doesn't follow redirects by default.",
  example: "curl -L avinashgupta.in/cli.txt",
  run(args) {
    const target = strip((args.filter((a) => !a.startsWith("-"))[0] ?? ""));
    const bare = target.replace(/\/cli\.txt$/, "");
    const isSite = bare === siteDomain || bare === `www.${siteDomain}`;
    if (!isSite) {
      return h(Muted, null, `curl: (6) could not resolve host: ${args[0] ?? ""}. try: curl -L ${siteDomain}/cli.txt`);
    }
    return h(CurlCliTxt, null);
  },
};
