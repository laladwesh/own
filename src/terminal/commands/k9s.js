export default {
  name: "k9s",
  group: "kube",
  summary: "kube-sim's own TUI \u2014 takes over the terminal",
  usage: "k9s   (q or Esc quits)",
  description: "kube-sim's own TUI, original layout, not a copy of the real k9s. \u2191\u2193/j k move, Enter/d describe, ctrl+k kill a pod, s scale, r rollout restart, :pods/:nodes/:deploy/:events switch view, / filter, q/Esc quit. Everything shown is kube-sim \u2014 a Kubernetes control loop I wrote in JavaScript, never a real cluster.",
  example: "k9s",
  run(args, ctx) {
    ctx.startMode("k9s");
    return null;
  },
};
