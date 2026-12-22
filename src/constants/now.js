// What I'm doing right now. Shown in the hero terminal's status bar, the `now` command, the
// contact section, `hire avinash` and the homepage meta description.
//
// next and nextShort feed the "what's next" lines, replacing the old "open to" ones now that
// I've accepted an offer (see src/constants/next.js for the structured version of the same facts).
export const now = {
  building: "Onawie, a self-hosted mini Vercel",
  learning: "Kubernetes, ArgoCD, Terraform",
  working: "Lead Student Coordinator, CCD IIT Guwahati",
  next: "Joining Houlihan Lokey (Data Strategy Group) as a DevOps Platform Engineer after graduation, 2027.",
  // the same, short enough for the status bar
  nextShort: "next: DevOps Platform Engineer @ Houlihan Lokey",
  updated: "2026-12-22",
};

// Slugs of the notes that `now` links to.
export const nowNotes = {
  building: "building-my-own-mini-vercel",
  learning: "what-im-learning-devops",
};
