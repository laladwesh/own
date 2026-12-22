// Station-board content, built only from data already on the site — nothing invented here.
import { achievements } from "../constants";
import { next } from "../constants/next";
import { oaCheckStats, fmtNum } from "../constants/oaCheck";

const findAch = (re) => achievements.find((a) => re.test(a.event));

export function cityBoards() {
  const hackto2024 = findAch(/Hacktoberfest 2024/);
  const hackto2025 = findAch(/Hacktoberfest 2025/);
  const kriti = findAch(/Kriti/);

  const guwahati = [
    hackto2024 && {
      id: "hackto2024",
      line1: "HACKTOBERFEST ’24",
      line2: "1ST PLACE · SWC",
      date: "Oct 2024",
      detail: hackto2024.content1,
      href: hackto2024.project,
    },
    kriti && {
      id: "kriti",
      line1: "KRITI — GOLD",
      line2: "AI WEBSITE GENERATOR",
      date: "Jan 2025",
      detail: kriti.content1,
      href: kriti.project,
    },
    {
      id: "oacheck",
      line1: `${fmtNum(oaCheckStats.total)} OA CHECKS`,
      line2: "LAPTOPS CLEARED PRE-EXAM",
      date: "ongoing",
      detail: "Checks hundreds of laptops before every online assessment.",
      href: "/projects/oa-check",
    },
    hackto2025 && {
      id: "hackto2025",
      line1: "HACKTOBERFEST ’25",
      line2: "2ND PLACE · SWC",
      date: "Oct 2025",
      detail: hackto2025.content1,
      href: hackto2025.project,
    },
  ].filter(Boolean);

  const gurugram = [
    {
      id: "offer",
      line1: next.company.toUpperCase(),
      line2: next.team.toUpperCase(),
      date: next.joining,
      detail: `Accepted ${next.offerDate}.`,
      href: "/#next",
    },
    {
      id: "role",
      line1: "DEVOPS PLATFORM ENGINEER",
      line2: next.location.toUpperCase(),
      date: next.joining,
      detail: `Status: ${next.status}.`,
      href: "/#next",
    },
  ];

  return { lucknow: [], guwahati, gurugram };
}
