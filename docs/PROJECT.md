# CAIRA autonomous research architecture

CAIRA runs one continuous research program through four role calls per cycle. Hundreds or thousands of messages are scheduled sequentially across branching questions. It does not launch hundreds of simultaneous API requests, which would exhaust free rate limits immediately.

## Execution and memory

The server owns all scheduling. Each provider call is checkpointed with its role before it starts, and its successful result and state transition commit atomically to SQLite. Browser polling only displays state. Closing a browser does not terminate the loop.

The thinker proposes a hypothesis, the mentor guides it, the critic reviews it, and the auditor reviews the criticism. The scheduler first requests three materially different approaches, then expands reviewed nodes into up to three queued child possibilities. Auditor rankings choose the next child. It descends for up to five cycles, backtracks to a saved sibling, and gives another available root a turn every second block. Two consecutive revisions without progress park a path; requests for external evidence pause that path. A cycle is still four sequential role calls, not four separate branches.

Recent critic/auditor corrections and a compact parent hypothesis, mentor disclosure and audit summary are included in future prompts. This can support correction and adaptation but is not training or a guarantee that models learn the right lesson. Prompt context is deliberately bounded; full past records remain in SQLite. The model sees selected recent memory, not the entire historical transcript.

Termination requires both critic and auditor agreement. Reviewed candidates finish their path; other active paths continue. When no active paths remain, the run enters exhausted status instead of inventing more angles indefinitely. Reports allows reopening a path with new evidence or changed conditions, then explicit Resume. Originality remains unverified.

Each reviewed node retains its complete proposal, mechanism, resolved objections, open questions, next test and compact outcomes of all revisions. Prompts receive recent work from the current path and the most relevant entries from other paths. Token similarity with a small synonym map flags possible overlap; it never automatically proves duplication. An explicit auditor decision with no material distinction links a duplicate and excludes it from the overview while preserving its history. This reduces repetition but cannot guarantee semantic deduplication. Existing runs are migrated by ancestry, without inventing retrospective semantic judgments.

## Persistence and recovery

Local development uses Node's built-in SQLite, WAL journaling and atomic transactions in .caira/research.sqlite. Run metadata, all model messages, branch records, reports, errors and approved model changes are retained. New runs archive previous runs instead of deleting them. Only the latest program can run at once; previous runs remain exportable.

Cloudflare uses the same engine and record store with SQLite-backed Durable Objects and alarms. Each alarm executes at most one role and schedules the next. This permits browser-independent work without holding a single HTTP response open indefinitely.

Manual pause aborts the local fetch and prevents subsequent calls. A remote provider might already have processed the request. A provider call interrupted by a server crash has an unknown outcome; recovery blocks rather than silently duplicating it. There is no claim of exactly-once execution at the external provider.

Payment-required, authentication and unrecoverable configuration errors stop the run. Rate limits can be per minute or per day; a 429 alone does not prove daily exhaustion. Gemini recovery persists shared model cooldowns, waits on confirmed temporary limits and stops on exhausted daily quotas. Unknown quota errors and format errors receive bounded retries. Configured same-provider fallbacks can recover model availability failures.

Manual model changes beyond the configured fallback chain require a paused/blocked run, a configured provider key, an exact model ID, explicit approval and confirmation of free account access. The change is audited and leaves the run paused for resume. Keys are never returned to the browser. OpenRouter models must end in :free; provider fallback routing is disabled. Free eligibility on Gemini/Groq is an account constraint and cannot be inferred from an arbitrary model name.

## Interface and reports

The dashboard occupies the viewport with independent message scrolling. Drag headers to move panels; drag lower-right corners to resize. Keyboard arrows on resize handles also work. Full, left/right half and quarter presets are available; Reset restores three columns. Layout persists in browser storage.

The dashboard shows the most recent 120 messages for responsiveness. Full transcripts are retained and downloadable. Research reports use paper sections and latest path proposals; solution overviews show one concise outcome per distinct path. Individual reports contain complete proposals and revision milestones, while full reviews are shown only through Read path history. Reports are built from stored records without extra model calls. Formatted HTML downloads and browser print-to-PDF use the same presentation. PDF generation is not automatic.

In-app error alerts persist across reconnects. Optional browser notifications work while the page is open and permission is granted. When the browser is closed, errors remain stored and the local terminal logs them; email, mobile and background push delivery are not configured.

## Remaining research features

- Verified source retrieval and a claim/evidence ledger, with source excerpts and citation checks.
- Novelty comparisons against literature and reproducible experimental validation.
- Cross-branch evidence links beyond parent–child ancestry in the radial graph.
- Automatic PDF rendering and report indexing.
- Long-term semantic memory retrieval beyond recent compact summaries.
- Multi-user authentication and service-level daily usage budgets.

## Source map

| File | Responsibility |
| --- | --- |
| src/engine.js | Role loop, branch scheduler, memory, pause, retries and approvals |
| src/providers.js | Provider calls, prompts, schema and error classification |
| src/exploration.js | Focused scheduling, persistent path memory and duplicate decisions |
| src/reports.js | Current and archived run reports grouped by path |
| public/report-view.js | Safe report formatting for preview, HTML downloads and printing |
| src/store.js | Shared transactional research record store |
| src/api.js | Research control and archive endpoints |
| src/worker.js | Hosted authentication, Durable Object coordinator and alarms |
| scripts/dev.mjs | Local HTTP server, SQLite adapter and background timer |
| public/app.js | Dashboard, panel layout, model approval and archives |
| test/engine.test.js | Autonomous stress, pause, recovery, feedback and quota tests |
| test/worker.test.js | API authentication and provider boundary tests |


## Solution mode and bounded runs

The persistent purpose field distinguishes research from solution work; legacy runs default to research. Every solution-cycle report retains the thinker proposal, short solutionSummary, complete solution, reviews and original seed constraints. The auditor must return constraintsSatisfied and violations; failed or missing checks prevent candidate status. All original constraints are supplied on every call.

maxCycles is a total completed-cycle limit, with 0 meaning unlimited. Status completed retains path state and history. POST /api/limit updates the cap; POST /api/resume continues when capacity remains. The same lifecycle is used locally and by Durable Object alarms. Provider backups are handled inside callModel, with attempt counts and fallback provenance returned to the engine.

The exploration state is version 2. Migration from version 1 preserves legacy paths and partial cycles. Child tasks have stable IDs and parent-node/path links; the queue is persisted, not limited to the previous 24-item frontier. Only selected memory and nearby siblings enter model context. Queue growth is approximately linear in completed cycles (at most three children generated per cycle), rather than an eagerly generated exponential tree. Candidate reports consolidate reviewed ancestor paths, while raw records and graph ancestry remain intact.
