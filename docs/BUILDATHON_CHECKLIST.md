# Silicon Valley Buildathon handover

Checked December 15, 2026. CAIRA appears suitable as an original working AI prototype. Sri Kumaran confirmed student status, legal age and a November 30 start. Country/territory eligibility still needs the builder's confirmation against the official rules. No claim of guaranteed eligibility or award is made.

Official references: [event](https://silicon-valley-buildathon.devpost.com/) and [rules](https://silicon-valley-buildathon.devpost.com/rules).

The listed deadline is December 15, 2026 at 11:45 p.m. EST, equivalent to **December 16 at 12:45 p.m. Singapore time**. Confirm the countdown on Devpost before submitting. The listed build window is November 8–December 15. This event does not list the earlier hackathon's Rethinking Waste track.

## Submission steps

1. Join the event and create the Devpost project as Sri Kumaran (solo).
2. Use SUBMISSION_DRAFT.md for the problem, users, functionality, technical approach and credits. Replace remaining evidence placeholders using the two chosen run exports.
3. Explain the four AI roles and show an actual proposal, criticism and revision. Do not equate agreement with scientific proof.
4. Add the accessible prototype URL and a short demo or visual walkthrough. A video is useful; the reviewed event page does not specify a required video length. The guide PDF supports the walkthrough but should be accompanied by the actual live-run examples.
5. Add an accessible repository link if publishing it. Run `npm run check:publish`, review staged files, and confirm `.dev.vars`, `.env`, local databases and credentials are excluded before pushing. Never paste keys into Devpost or screenshots.
6. Credit pre-existing libraries, provider models and ChatGPT/Codex assistance. Explain what Sri Kumaran built during this event.
7. Describe one failure case and how it was tested. Useful examples: repetitive proposals, premature parking, invalid model JSON or percentage-checking mistakes. Synthetic scenarios are not field trials.
8. Open all review links in a signed-out browser, confirm both sample graphs and downloads, and complete one public trial. Submit before the deadline; save the final confirmation.

## Current release state

- Full visitor workspace, both original sample exports and isolated sample continuation implemented and deployed December 15. Automated verification includes both samples continuing for exactly five new cycles with mocked providers; no API credits were consumed by these tests.
- Trials enabled in deployment configuration, capped at five additional cycles per new trial. Shared daily defaults: two trial admissions and 60 provider attempts, resetting at 00:00 UTC. Provider errors and exhausted budgets can stop a trial sooner.
- Both supplied JSON exports are packaged under public/examples, including ten branches and 40 model messages each. Both were recorded in Research mode. The waste-ideas sample is labelled accordingly; it must not be claimed as a Solutions-mode execution.
- Browser automation is unavailable in the current session. Hosted visual verification and fresh screenshots remain outstanding.
- A deployment has been performed. No Devpost submission or Git commit/push has been performed. Commit and push the local changes so a later GitHub deployment does not replace this release with older code.

## Suggested short walkthrough

Show the public workspace, open an original run, inspect one proposal and its critic/auditor feedback, select its graph node, and open its detailed report. Then create a five-cycle continuation, pause it, add a correction and resume. Finish with the Research/Solutions distinction, downloadable JSON/HTML/PDF, and the explicit free-credit limitation. Clearly distinguish recorded examples from live responses.
