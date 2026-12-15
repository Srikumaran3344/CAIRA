# CAIRA release and submission checklist

## 1. Confirm eligibility and deadline

For the current submission, use [BUILDATHON_CHECKLIST.md](BUILDATHON_CHECKLIST.md). Sri Kumaran reports a 30 November 2026 start and solo student participation. Confirm geographic eligibility on [Silicon Valley Buildathon](https://silicon-valley-buildathon.devpost.com/). Project fit does not certify personal eligibility.

The [official deadline](https://silicon-valley-buildathon.devpost.com/) is **15 December 2026, 11:45 p.m. EST**, equivalent to **16 December 2026, 12:45 p.m. Singapore time**. The [rules](https://silicon-valley-buildathon.devpost.com/rules) require crediting reused components and original event-period work. ChatGPT/Codex assistance is disclosed in the submission draft.

## 2. Run final tests and collect real evidence

```powershell
npm.cmd test
npm.cmd run check:publish
```

Use a short Live run after a Demo smoke test. Start with 8 cycles; extend only if quota permits. For every test record date, mode, exact input, actual model/fallback IDs, cycles completed and observed behavior. Do not use an invented output or a simulated stress-test count as evidence of live reasoning quality.

| Test | Expected behavior | Final observation |
| --- | --- | --- |
| Three initial approaches | Meaningfully different mechanisms, or explicit overlap detection | Pending live test |
| Focused development | Resolve a concrete objection within a five-cycle block | Pending live test |
| Duplicate proposal | Link overlapping work rather than rename it as new | Pending live test |
| Constraint adherence | Flag prohibited reward points or paid services in the suggested sample task | Pending live test |
| Pause and resume | Stop subsequent calls; continue the unfinished cycle | Pending final manual check |
| Reports | Overview is concise; individual proposal and history remain available | Pending final user review |
| Quota/invalid response | Visible error/recovery without silent cross-provider switching | Covered by simulated tests; record live occurrence only if observed |

Capture at least one useful revision and one limitation. If a path still repeats itself, show and explain that honestly.

## 3. Keep credentials out of GitHub

`.dev.vars` contains real local keys and must stay on your computer. `.dev.vars.example` is the blank template intended for GitHub. `.gitignore` also excludes the research database, temporary extracts, dependencies and local build state.

```powershell
git check-ignore -v .dev.vars .caira/research.sqlite .env .dev.vars.backup
git ls-files .dev.vars
npm.cmd run check:publish
```

The first command should show ignore rules. The second should show nothing. The check scans publishable files for known local secret values and common key formats without printing their values. It is a precaution, not a complete secret audit; review screenshots, reports, staged changes and existing commit history too.

Git ignores only untracked files. If a key file was already tracked, `git rm --cached .dev.vars` stops tracking it while keeping the local copy. That does not erase earlier commits. If a real key was pushed or exposed, revoke/rotate it at its provider and clean the affected history before republishing. Never use `git add -f` on ignored private files. See [GitHub's ignore-file guide](https://docs.github.com/en/get-started/git-basics/ignoring-files).

## 4. Create the GitHub repository

The local project already has a Git repository. Create an empty repository on GitHub named `caira`; do not initialize another README or .gitignore. Starting private is fine while preparing. For permission-free judging, make the sanitized repository public before submission, or provide another fully accessible prototype/walkthrough. A private link alone will not let judges inspect it.

From the project terminal:

```powershell
git status
npm.cmd run check:publish
git add .gitignore .dev.vars.example README.md SETUP.md package.json package-lock.json wrangler.jsonc src public scripts test docs
git diff --cached --stat
git diff --cached --name-only
git diff --cached
```

Inspect the staged files. There must be no `.dev.vars`, `.caira`, `.wrangler`, `node_modules`, temporary report extracts or private content. Then:

```powershell
git commit -m "Prepare CAIRA working prototype"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/caira.git
git push -u origin main
```

Replace YOUR_USERNAME. If Git asks for author identity, configure your chosen name and GitHub-provided no-reply email locally before committing. If origin already exists, inspect `git remote -v` instead of adding it again. Do not force-push over an existing repository. Authenticate through Git Credential Manager when prompted; never paste provider keys into Git commands.

Afterward, open GitHub and verify that the README renders, the example has blank API-key fields, and private files are absent. Choose a source license deliberately if you want to grant reuse rights; this preparation does not assign one automatically.

## 5. Prepare screenshots and a short walkthrough

Suggested length: 2–3 minutes, unless the submission form specifies otherwise.

1. 0:00–0:20 — Explain the problem: repeatedly steering and correcting a chatbot while remembering explored ideas.
2. 0:20–0:40 — Show Research/Solutions choice, the exact input, constraints and cycle limit.
3. 0:40–1:15 — Show a real thinker proposal, critic objection, auditor review and subsequent correction. Label any time-lapse or edited waiting period.
4. 1:15–1:40 — Show the graph and explain why the scheduler focuses on one path before switching. Demonstrate Pause and a human note.
5. 1:40–2:10 — Open the concise overview, select one idea and show its detailed report/history.
6. 2:10–2:40 — Explain one observed failure, the four-role design and AI-assisted development. State what remains unverified.

Screenshots: setup with non-private input; three-panel workspace; path graph; concise overview and selected detailed report. Avoid keys, passwords, account pages and private inputs. Label scripted material prominently.

Upload the walkthrough somewhere viewable without permission requests and test the link while signed out. Do not add artificial claims of discovery or novelty. Use [SUBMISSION_DRAFT.md](SUBMISSION_DRAFT.md) for project text and credits.

## 6. Hosting and final submission

Follow [HOSTING.md](HOSTING.md) to move beyond localhost. Hosting and GitHub are separate: a repository stores code; Cloudflare runs the backend. GitHub Pages alone cannot run this server-side prototype.

- Fill the team display name and final model IDs in the submission draft.
- Replace sample-output placeholders with actual excerpts and a sanitized report.
- Add screenshots, video, source credits and the final tested prototype/repository URLs.
- Open every review link while signed out; verify which functionality is public and whether it is scripted or live.
- Join the event, create the Devpost entry, select CAIRA and complete all required form fields.
- Submit explicitly; saving a draft is not submission. Verify the submitted status and keep the confirmation.
- Preserve the submitted version with a Git tag or release after final review. Do not include keys or the local database in a release ZIP.
