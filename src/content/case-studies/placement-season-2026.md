---
title: "Placement season 2026: digital walk-ins and a gated interview floor"
summary: "Phase 1 of this year's season: walk-ins moved off paper, interview areas gated by live eligibility, and the backend scaled to carry both."
role: "Lead Student Coordinator, CCD IIT Guwahati"
team: "CCD team"
timeline: "Dec 2026 – ongoing (Phase 2 next)"
stack: [Node.js, Express, MongoDB, React, Docker, PM2, Socket.IO]
status: "Phase 1 complete"
---

## The challenge

Phase 1 of placement season runs on a tight clock: hundreds of students sitting interviews across companies, slots and rooms on the same days, coordinated by a team that still has classes to attend. Two problems kept costing us time every season — walk-ins arriving with no paper trail, and interview rooms that anyone could wander into. Both had to be fixed before Phase 1 started, not during it.

## Digital walk-ins

A walk-in is a student added to a company's process after the job was already finalised — late eligibility, a re-opened role, a POC's discretion. It used to mean a form, a signature and someone keying it into a spreadsheet by hand, usually at the worst possible moment of the day.

This season it moved onto the portals, in two layers. A company's POC can add a walk-in directly against their job, with the student's eligibility (including the OA Check result, where the job is linked to one) checked before the add goes through, instead of after. For the JAF-level case — a specific interview slot, not just a company — a coordinator issues a one-time, password-protected review link instead; whoever reviews it pushes the student in or kicks it back, and the link dies once it's used. Both paths write to the same place the rest of the season already reads from, so nothing downstream has to know a walk-in happened any differently from a normal shortlist.

Some companies later wanted walk-ins open to everyone, not just their own applicants. How I made that work in the middle of placement day → [INC-008](/incidents/INC-008).

## A gated interview floor

The second problem was simpler to state and harder to ignore: the interview floor had no check on who was walking onto it. This season an app-integration endpoint answers one question before anyone's let in — is this student currently shortlisted or waitlisted for *any* job, at *any* slot, and not already placed. Eligible, and the screen shows it; not eligible, and it says which of the two checks failed, so the person on the door isn't just told no.

> A note on scope: I described this to myself, going in, as checking one student against one company's one slot. What actually shipped checks across every job and slot at once — eligible on any of them clears the gate. Simpler than I'd assumed, and it holds up: a student mid-process somewhere is a student who's supposed to be on the floor.

[DIAGRAM: placement-gate-scanner]

## Three systems, one day

None of this works if the placement portal, the live Phase-1 dashboard and the CCD mobile app disagree with each other mid-day. They don't, because they're not three sources of truth — they're one, read from three places. A signed, portal-to-portal sync keeps the live dashboard and the main portal in step without either one polling the other, and the same data reaches the app through its own authenticated integration layer. A walk-in added on a POC's laptop at 11 a.m. is visible on the gate screen by 11:01, not by evening sync.

[DIAGRAM: placement-three-systems]

## The infra underneath

Phase 1 traffic is bursty — everyone checking results and eligibility in the same ten-minute windows, around the same slot times. Over three days in November we moved the backend from a single process to PM2 cluster mode, settling on 8 worker instances after 16 turned out to overload the shared database with connection pools it didn't need. Each worker runs with a 3GB heap ceiling, and the container itself is sized generously as headroom, not because anything came close to using it. Shortlist and waitlist writes that used to go one at a time now batch, and roll-number lookups — the single most repeated query of the day — are cached instead of re-read from the database every time.

## Results, so far

[DIAGRAM: placement-splitflap]

As of the 10 December report, 814 students had placed against 1,653 registered — about half of everyone who signed up for Phase 1, this early in the season. That's 16% ahead of last year, at the 10 Dec count, and already about 81% of last year's entire season, before Phase 2 has even started. By 22 December the live count had moved to 819. For B.Tech students specifically, 624 of 880 registered — 71% — had placed by the 10 December count. None of this is a guess: it's read straight from the [10 Dec report](/reports/CCD_Stats_Dec10_2026.pdf).

Open walk-ins (see [INC-008](/incidents/INC-008)) added to that: the total number of interviews scheduled across the season grew by more than 38%, because students who weren't in a company's original applicant pool could now register and be seen.

Phase 1 didn't speed up because any one of these pieces is clever on its own. It sped up because a walk-in, a gate check and a dashboard number all finally came from the same place, on the same day, instead of catching up with each other overnight.

## What I learned

What went wrong on day one → [INC-007](/incidents/INC-007).

The gate check taught me the most, mostly by being less clever than I expected it to be. I went in planning to check a student against one company's one slot; what shipped checks every job and slot at once, and that's the right call — a student who's eligible anywhere on the floor that day should not be turned away because the door only knew about one process. Simpler rules survive contact with a few hundred students moving between rooms better than precise ones do.

The infra side taught me the opposite lesson: more workers isn't more capacity if they're all fighting over the same database connections. Eight processes that share the load cleanly beat sixteen that spend their time waiting on each other.
