# CAIRA — Collective AI Research Associates

**One question. Multiple minds. New possibilities.**

A solo project by **Sri Kumaran**: a persistent workspace where four AI roles explore, challenge and refine research hypotheses and practical solutions.

[Try CAIRA](https://caira-research.xephyronix.workers.dev/) · [Illustrated user guide](public/guide.pdf)

## Inspiration

Human research involves thinking, guessing, calculating, imagining and sometimes following a wrong path before finding a useful one. Could a group of AI models carry out more of that exploration together, without a person directing every exchange?

CAIRA's vision is an autonomous research system for researchers, students and individuals, exploring numerous possibilities over long runs. Thousands of small steps could gradually develop a hypothesis, preserving alternatives when one path fails. The current prototype is an early implementation of that vision, not proof of autonomous scientific discovery.

## What it does

Choose Research or Solutions, enter a question and evidence or constraints, and set a cycle budget. CAIRA starts with three approaches, then can branch into up to three possibilities per explored node. It follows promising children in blocks of up to five cycles before backtracking, retaining alternatives, outcomes and objections for later work.

| Role | Default provider | Responsibility |
| --- | --- | --- |
| Thinker | Google Gemini | Develop proposals, assumptions and alternative paths |
| Mentor | Google Gemini | Guide development and question the approach |
| Critic | Groq | Challenge contradictions, assumptions and feasibility |
| Auditor | OpenRouter | Review criticism, constraints, progress and overlap |

Four roles do not necessarily mean four different models. Configured backups can be tried automatically; model changes apply to the selected role.

Three movable, resizable panels show the thinker–mentor conversation, critic and auditor. An interactive graph displays branch ancestry and status. Pause to add guidance, then resume. Research reports use a paper-style structure; Solutions reports emphasize proposed outcomes, with detailed path reports and histories available separately. Download HTML, print to PDF, or export structured run JSON.

Hosted execution continues independently of the browser. Runs stop at the cycle limit, manual pause, blocking error, or when no actionable paths remain. Creator runs support an unlimited numerical cycle setting, subject to provider and infrastructure limits.

## How it is built

- Interface: HTML, CSS, JavaScript and an SVG branch graph, without a frontend framework.
- Local execution: Node.js and built-in SQLite for persistent state and history.
- Hosting: Cloudflare Workers, SQLite Durable Objects and alarms for background execution.
- AI integration: server-side Gemini, Groq and OpenRouter API calls, structured output validation, fallback models, cooldowns and retries.
- Exploration: bounded-depth scheduling, saved alternatives, shared path memory and duplicate checks combining lexical similarity with model review.

No custom model training or training dataset is used. Dependencies and versions are recorded in package.json and package-lock.json. Provider models and libraries are existing components.

## Recorded examples

The public workspace includes two original ten-cycle runs, each containing 40 model messages and ten reviewed branches, with reports and graph ancestry.

- Waste solution ideas: KitchenBatch for perishable recipe planning, BoardSalvage for electronics reuse guidance, and ScrapNesting for offcut layout. Later cycles mainly refine KitchenBatch rather than developing all three equally.
- Solar-shading research: exploration of interconnections and bypass protection for six silicon solar cells. Later proposals compare cross-tied connections with a series-parallel baseline and introduce a bridge-resistance sweep, while identifying missing model parameters and comparison controls.

Both examples were recorded in Research mode, including the waste-ideas run. They demonstrate proposal development and review, not measured environmental impact, completed experiments or proven discoveries.

## Limitations

The original vision uses very small reasoning steps over thousands of cycles. Limited free API credits constrained the prototype to shorter runs with larger, more diverse steps. Long-run research quality remains unproven.

Models can repeat proposals, retain outdated objections or agree on incorrect claims. Duplicate detection can miss paraphrases or mistake similarity for equivalence. Model feedback and arithmetic checks identify some errors but do not establish correctness or novelty.

CAIRA does not automatically browse sources, verify citations or perform experiments. Evidence restrictions are prompt rules; they cannot erase pretrained knowledge. Stored memory changes later context, not model weights. Provider quotas, overload and malformed responses can interrupt execution. Free access is not guaranteed permanently.

## Run locally

Use Node.js 22.13 or later. Run `npm run dev`, open http://localhost:8787 and choose Demo for scripted operation without API keys. Keep the server running and the computer awake. Local history is stored in the Git-ignored `.caira/` directory.

For live operation, copy `.dev.vars.example` to `.dev.vars` and configure provider keys and model IDs. Never commit credentials or private run data. Use `npm install` for development dependencies and `npm test` for automated checks. Cloudflare deployment uses the bindings in `wrangler.jsonc` and server-side secrets.

## Public workspace

Visitors can inspect recorded runs, edit browser-local notes, or create an isolated live trial. Trials allow five new cycles, including sample continuations, with 20 trial starts per UTC day across the site. These count sessions, not unique people. There is no application-level shared request cap; provider quotas still apply. Trials expire after 24 hours.

Guests can pause and switch roles among configured primary/backup models. The creator workspace at `/index.html` requires authentication. Guests cannot change original samples, delete creator history or extend the trial cycle limit.

## What's next

Run longer and broader evaluations as resources permit, refine the exploration algorithm, and compare focused exploration with breadth-first refinement on identical inputs and budgets. Improve semantic duplicate retrieval, add source retrieval with verified citations, and strengthen how unresolved objections are tracked and resolved. The priority is better answers, not simply more cycles.

## Creator and AI assistance

**Sri Kumaran - solo creator.**

AI assistance: OpenAI ChatGPT/Codex assisted with implementation, debugging, tests and documentation.
