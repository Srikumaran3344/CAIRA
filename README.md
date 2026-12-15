
# CAIRA — Collective AI Research Associates

A persistent four-role research loop: thinker → mentor → critic → auditor. CAIRA explores three starting approaches, then recursively expands reviewed nodes into up to three child possibilities. It follows promising children for up to five cycles before backtracking, with periodic turns for other root approaches. It stops at your cycle limit, a blocking error, manual pause, or when every path is finished or needs new evidence. Choose 0 cycles for no numerical limit; historical branches are retained.

Start with [SETUP.md](SETUP.md) for keys, GitHub and hosting, or [docs/PROJECT.md](docs/PROJECT.md) for architecture.

For submission preparation, see the [Silicon Valley Buildathon checklist](docs/BUILDATHON_CHECKLIST.md), [Devpost draft and credits](docs/SUBMISSION_DRAFT.md), and [hosting guide](docs/HOSTING.md). The [quick guide](public/guide.pdf) explains the controls. Demo mode is scripted; Live mode uses provider APIs. The creator workspace is private; the hosted public page opens the full workspace with two recorded runs and isolated trials capped at five new cycles. Public trials are enabled and share a daily budget of two starts and 60 provider attempts.

```powershell
npm.cmd run dev
```

Open http://localhost:8787. Choose New run / Settings and start Demo. Node.js 22.13+ is required for built-in SQLite. No packages or API keys are required for local demo operation.

```powershell
npm.cmd test
```

Features:
- Server-owned background execution independent of browser tabs.
- SQLite history, persistent path outcomes, shared duplicate checks, focused development blocks and review feedback.
- Manual pause cancels the local in-flight request; provider usage may still count.
- Provider recovery uses bounded retries, cooldowns and configured same-provider fallbacks. Exhaustion and unrecoverable errors stop the run; cross-provider changes require explicit approval.
- Three movable, resizable panels, full/half/quarter presets and reset; the page fits the viewport.
- Separate live Branch graph tab with radial ancestry, status colors, branch counts, pan/zoom and clickable reviews.
- Research-paper reports and concise ideas overviews, with individual path reports and optional full revision history. Download formatted HTML or print to PDF; raw run JSON remains available.
- Cloudflare SQLite Durable Object and alarm adapter for hosted background operation.

Local history lives in .caira/research.sqlite (Git-ignored). Keep the server terminal open and the PC awake. On a crash during a provider request, the run stops for explicit recovery because the provider outcome is unknown. Normal browser closure does not stop research.

This is adaptive research memory, not model training. It cannot guarantee originality, truth, or permanent zero-cost availability. No automatic web search, verified citation retrieval, browser-closed push alerts or automatic PDF rendering is implemented. New local server history is separate from the older browser-only prototype; old localStorage data is not deleted or automatically imported.

Free accounts and selected free model IDs remain essential. Live API integrations and real Cloudflare deployment need owner accounts; the test suite uses simulated responses.

Development used substantial OpenAI ChatGPT/Codex assistance for code, tests, debugging and documentation. The creator supplied the concept, requirements and iterative feedback. See the submission draft for the contribution timeline and pending final-test evidence.


