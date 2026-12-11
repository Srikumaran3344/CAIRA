# CAIRA — submission draft

Draft prepared 9 December 2026. Replace bracketed fields after final testing. Do not present suggested examples as measured results.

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

Suggested final test input (not yet a recorded result):

> Develop a practical way for a student club to redistribute unused stationery. Use existing phones and a spreadsheet, with no paid services, no individual reward points and no personal contact information displayed publicly. Propose distinct mechanisms and specify a small pilot with measurable success criteria. Treat these as design constraints, not evidence of effectiveness.

Record one real run and replace these fields:

- Mode and exact input: **[paste the final input]**.
- Actual models used, including fallbacks: **[IDs]**.
- Completed cycles and date: **[values]**.
- Initial proposal: **[short verbatim excerpt from the saved run]**.
- Critic objection: **[actual excerpt]**.
- Auditor's response: **[actual excerpt]**.
- Revised proposal: **[actual excerpt showing what changed]**.
- Outcome: **[improved / repeated / parked / blocked, with evidence]**.
- Public evidence link: **[sanitized report or walkthrough]**.

Scripted Demo mode is suitable for showing interface behavior, but must be labeled as scripted and cannot substitute for evidence of live AI quality.

## Testing and limitations

The automated suite exercises scheduling, pause/resume, persistence, cycle limits, invalid model output, fallback recovery, authentication, graph behavior and report grouping. A 300-cycle simulated run tests execution continuity, not research quality. A local Cloudflare simulation checks alarm-driven operation. Final verification results and live-run observations belong in the release checklist.

A motivating failure observed during development was repeated similar proposals across cycles rather than useful development. Focused blocks, explicit progress assessments and shared path memory address that failure, but improved idea quality still needs comparative live testing. Duplicate detection combines lexical similarity with model review and can miss paraphrases or overestimate overlap.

CAIRA does not train its models, prove novelty, automatically browse sources, verify citations or perform experiments. A thinker cannot erase its pretrained knowledge; its evidence restriction is a prompt rule. Free API limits and overloaded models can interrupt a run. Model agreement can repeat a shared error. Human evaluation and external validation remain necessary.

## Credits, datasets and AI assistance

- Application components: CAIRA scheduling, persistence adapters, UI, graph, provider orchestration and reports were developed for this project with substantial AI assistance.
- AI assistance: OpenAI ChatGPT/Codex assisted with implementation, debugging, tests, documentation and design discussion. The human creator supplied the project concept, requirements and iterative feedback, and is responsible for final evaluation and submission. Do not imply that all code was written manually.
- Existing components: Node.js and its SQLite API, SQLite, Cloudflare Workers/Durable Objects, Wrangler and its dependency tree (including local Miniflare emulation), provider-hosted pretrained models, and browser APIs. Versions are recorded in package.json and package-lock.json; upstream licenses remain applicable.
- Datasets: no custom training dataset or model training is used. Inputs are user-supplied prompts/evidence. **[List any sources actually used in the final demonstration, with permission or license where relevant.]**
- Build timeline: the creator reports starting CAIRA on **30 November 2026**, within the event's 5 November–10 December build window. Existing APIs, libraries and pretrained models were not created by the team. **[Identify any reused application code or other project material, if applicable; otherwise confirm none.]**

## Team

Solo project. **[Creator's public display name]** — concept, requirements, product direction, testing and final review. Project name: CAIRA. AI assistance is credited above and is not a team member.

## Links to complete

- Repository: **[public reviewable URL]**
- Video or visual walkthrough: **[accessible URL]**
- Prototype: **[URL, with an accurate scripted/live label]**
- Sanitized sample report: **[URL]**

## Next steps

Evaluate whether focused exploration produces better proposals than repeated breadth-first refinement on the same inputs and budget. Improve semantic duplicate retrieval, add source retrieval with verified citations, and evaluate the new isolated public trials under real visitor load. Public trials are capped at five cycles per run to preserve free API credits, with a shared daily budget; they are not unlimited anonymous access.

Event references: [overview and participation requirements](https://ai-openbuild.devpost.com/), [rules](https://ai-openbuild.devpost.com/rules), [timeline](https://ai-openbuild.devpost.com/details/dates).
