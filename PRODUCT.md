# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Public website: Astro, built by GitHub Actions and served from GitHub Pages. (The platform itself is
a Rust backend and a React console; the site cannot run the backend.)

## Users

Primary: recruiters and interviewers who arrive from a resume link and have about two minutes to
judge what this is and whether the person who built it is good.

Secondary: engineers who then want the detail: architecture, the safety model, the decisions and the
measurements.

## Product Purpose

IntelliOps is an incident platform that watches services, groups anomalies into incidents, proposes a
cause and a runbook, waits for a person to approve, performs the fix on Kubernetes, checks the result,
and records every decision. The website exists to show that to someone who will not install it.
Success: a visitor understands the loop, believes it is real, and opens the repository.

## Positioning

Automation that has to earn autonomy: a fix runs only after a person approves it, actions come from a
closed list that neither a person nor a language model can extend, a runbook may act alone only after
a record of successful runs, and recovery is claimed only when it was measured.

## Operating Context

Visitors read on a laptop or phone, usually between other candidates. The site links to
https://github.com/CodexManvik/intelliops. The product is demonstrated by short screen recordings,
one per part of the loop, not one long video.

## Capabilities and Constraints

- Static site only. No live backend.
- Layered: a skimmable front page, with detailed pages behind it.
- Recordings: professionally produced, zooming toward the pointer on clicks, showing rich realistic
  data. Any simulated data must be recognisable as demo data.
- Design is chosen from visible prototypes, then iterated with the owner.

## Brand Commitments

- Name: IntelliOps.
- The author is credited only as CodexManvik with a link to the repository. No personal name, email
  or other personal details.
- The console has an existing light and dark visual identity (frontend/).

## Evidence on Hand

Real and citable:

- Python to Rust measurements, in README.md and docs/rust/baselines/: platform images 495 MiB to
  42-54 MiB (correlation and action from 3,916 MiB); idle memory of seven services 486-507 MiB to
  111 MiB; ingest 1,763-2,617 to 18,282-20,000 events per second; p99 156-234 ms to 31-32 ms. Caveats
  that travel with them: part of the ingest gain is a batching design change; cold start did not
  meaningfully change; end-to-end incident time did not change.
- Behaviour parity: recorded cases replayed by tests (testdata/).
- Bugs the rewrite found, listed in README.md.
- Decision records: docs/rust/DECISIONS.md.
- Diagrams: docs/diagrams/ (describe an earlier version; check before reuse).
- A detector benchmark: docs/BENCHMARKS.md (synthetic streams).

Absent, and not to be invented: users, customers, testimonials, production deployments, adoption or
cost-saving figures. There is no hosted live demo yet.

## Product Principles

1. Claim only what is measured; say what is simulated.
2. Show the product doing its job before describing it.
3. Two-minute reading first; depth is opt-in.
4. The human stays in control, and the site should make that visible.

## Accessibility & Inclusion

WCAG 2.1 AA. Recordings need captions or adjacent text, no autoplay with sound, and must respect
reduced motion.
