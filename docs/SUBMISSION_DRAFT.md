# CAIRA — submission draft

Prepared for Silicon Valley Buildathon, 15 December 2026. Replace remaining bracketed fields after importing the two final run exports. Do not present suggested examples as measured results.

## Project name

CAIRA — Collective AI Research Associates

## Tagline

A research and idea-development workspace where AI models propose, challenge and refine competing paths—with a human able to pause and steer.

## Inspiration and intended users

Researching an idea with a chatbot often means repeatedly asking follow-up questions, challenging assumptions and remembering what has already failed. CAIRA explores whether that coordination can become a visible, persistent workflow. It is intended for students and individual builders developing early hypotheses or practical project ideas.

## What it does

The user chooses Research or Solutions, supplies a question and evidence or constraints, and sets a cycle budget. Four AI roles develop and review proposals. CAIRA first explores three approaches, then recursively branches into up to three possibilities per explored node. It follows one promising child for up to five cycles before backtracking, saving siblings for later exploration. It retains earlier outcomes and objections so later paths can reuse prior work.

The user sees three resizable panels: the thinker–mentor conversation, critic feedback and auditor review. A separate graph shows the recorded development paths. Users can pause, add guidance and resume. Research reports use a paper structure; idea reports summarize the current outcome of each distinct path, with detailed reports and histories available separately.

## How AI contributes

| Role | Provider route | Responsibility |
| --- | --- | --- |
| Thinker | Google Gemini | Develop a proposal from supplied evidence and disclosed assumptions |
| Mentor | Google Gemini | Offer guidance, questions and limited knowledge disclosures |
| Critic | Groq-hosted model | Identify contradictions, weak assumptions and needed tests |
| Auditor | OpenRouter-hosted model | Review the criticism, check solution constraints and assess progress or overlap |

Four roles do not imply four different base models. The two Gemini roles can share a model, so agreement is not independent scientific validation. Exact primary and fallback model IDs used in the submitted recording: **[copy the actual IDs shown in Models and successful response metadata after final testing]**. Routes can use configured same-provider fallbacks when available.

The distinctive experiment is combining a visible critique loop with limited-depth scheduling, persistent cross-path memory and reports organized around outcomes. CAIRA is not claimed to be the first multi-agent research system.

## How it was built

The frontend uses HTML, CSS, JavaScript and an SVG graph without a UI framework. A Node.js server stores local history in SQLite. A Cloudflare Workers adapter uses SQLite Durable Objects and alarms for hosted execution. Provider calls use server-side HTTP requests. Structured output validation, bounded retries, model cooldowns, pause/resume state and cycle limits support the workflow.

## Representative input and output evidence

Two original ten-cycle live runs are included in the public Examples viewer, each with 40 model messages and ten reviewed branches. Their full prompts, outputs, graph ancestry and path reports are preserved.

- **Waste solution ideas:** explored KitchenBatch (perishable recipe planning), BoardSalvage (electronics reuse guidance) and ScrapNesting (offcut layout). By cycle 3, the proposal added the requested journeys, fallbacks and tests; later cycles mainly refined KitchenBatch. It is an ideation example recorded in Research mode, not evidence of a Solutions-mode run or measured waste savings.
- **Solar-shading research:** compared shading distributions and protection/interconnection approaches for six silicon solar cells. Later paths explored active switching, passive clamps and cross-tied connections. The final proposal specified a bridge-resistance sweep and a comparison against a 3S2P baseline; reviewers still identified missing model parameters and comparison controls. No physical experiment or discovery was demonstrated.

The waste run exposes a concrete failure: a percentage check treated 4/20 and 20% as inconsistent. The arithmetic checker has now been corrected and regression-tested; the historical example retains the original mistake. Other limitations include repeated objections, bundled ideas and speculative impact claims.

Exact models recorded across the waste run: gemini-3.5-flash-lite, gemini-3.1-flash-lite, gemini-3.5-flash, openai/gpt-oss-120b, nvidia/nemotron-3-ultra-550b-a55b:free and nvidia/nemotron-3.5-super-vl:free. These are historical response identifiers, not guarantees of current availability.

The public visitor can inspect these runs without API usage, edit local notes, or create an isolated continuation with up to five additional cycles. The preserved samples are not changed by visitors.

## Testing and limitations

The automated suite exercises scheduling, pause/resume, persistence, cycle limits, invalid model output, fallback recovery, authentication, graph behavior and report grouping. A 300-cycle simulated run tests execution continuity, not research quality. A local Cloudflare simulation checks alarm-driven operation. Final verification results and live-run observations belong in the release checklist.

A motivating failure observed during development was repeated similar proposals across cycles rather than useful development. Focused blocks, explicit progress assessments and shared path memory address that failure, but improved idea quality still needs comparative live testing. Duplicate detection combines lexical similarity with model review and can miss paraphrases or overestimate overlap.

CAIRA does not train its models, prove novelty, automatically browse sources, verify citations or perform experiments. A thinker cannot erase its pretrained knowledge; its evidence restriction is a prompt rule. Free API limits and overloaded models can interrupt a run. Model agreement can repeat a shared error. Human evaluation and external validation remain necessary.

## Credits, datasets and AI assistance

- Application components: CAIRA scheduling, persistence adapters, UI, graph, provider orchestration and reports were developed for this project with substantial AI assistance.
- AI assistance: OpenAI ChatGPT/Codex assisted with implementation, debugging, tests, documentation and design discussion. The human creator supplied the project concept, requirements and iterative feedback, and is responsible for final evaluation and submission. Do not imply that all code was written manually.
- Existing components: Node.js and its SQLite API, SQLite, Cloudflare Workers/Durable Objects, Wrangler and its dependency tree (including local Miniflare emulation), provider-hosted pretrained models, and browser APIs. Versions are recorded in package.json and package-lock.json; upstream licenses remain applicable.
- Datasets: no custom training dataset or model training is used. Inputs are user-supplied prompts/evidence. Solar input references: PV Education pages on shading and bypass diodes, supplied as source links and background by the user. No external dataset is bundled; proposed synthetic waste examples are hypothetical.
- Build timeline: Sri Kumaran reports starting CAIRA on **30 November 2026**, within this event's November 8–December 15 build period. It was considered for another hackathon but was not submitted there. Existing APIs, libraries and pretrained models were not created by the team. **[Identify any other reused application code or project material, if applicable.]**

## Team

**Sri Kumaran — solo builder:** concept, requirements, product direction, testing and final review. ChatGPT/Codex assisted with implementation, debugging, tests and documentation; AI assistance is not a team member.

## Links to complete

- Repository: https://github.com/Srikumaran3344/CAIRA (check signed-out access before submitting)
- Video or visual walkthrough: https://caira-research.xephyronix.workers.dev/guide.pdf (short PDF guide; includes an earlier creator graph screenshot)
- Prototype: https://caira-research.xephyronix.workers.dev/ — live API trials with a five-new-cycle cap and a shared daily quota; two recorded examples are packaged from creator-selected exports.
- Sanitized sample report: https://caira-research.xephyronix.workers.dev/ (Examples / local edits)

## Next steps

Evaluate whether focused exploration produces better proposals than repeated breadth-first refinement on the same inputs and budget. Improve semantic duplicate retrieval, add source retrieval with verified citations, and evaluate the new isolated public trials under real visitor load. Public trials are capped at five cycles per run to preserve free API credits, with a shared daily budget; they are not unlimited anonymous access.

Event references: [overview and participation requirements](https://silicon-valley-buildathon.devpost.com/), [rules](https://silicon-valley-buildathon.devpost.com/rules).
