# Run and publish CAIRA

## Local demo

Install Node.js 22.13 or newer. Open a terminal in the repository and run:

```powershell
npm.cmd run dev
```

Open http://localhost:8787, choose **New run / Settings**, and start **Demo**. Demo responses are scripted and use no API credits. No dependency installation is required for the local demo. Keep the server running and the computer awake. Closing the browser does not stop a run.

Choose Research for hypotheses or Solutions for practical ideas. Enter a topic, supplied evidence or constraints, and a total cycle limit (0 means no numerical limit). CAIRA tries three starting approaches, then recursively proposes up to three children per reviewed node. It develops one child at a time for up to five cycles before backtracking to saved alternatives; every second block gives another available root approach a turn. Two revisions without progress park a path. All paths finishing or needing evidence stops the run.

Pause before adding human guidance. Resume continues the unfinished cycle. **Cycle limit** extends a capped run. To revisit a finished or parked path, select it in Reports, explain new evidence or changed conditions, reopen it, and Resume.

## Live model configuration

Create the local configuration only if it does not already exist:

```powershell
Copy-Item .dev.vars.example .dev.vars
```

Edit `.dev.vars` locally. Set APP_PASSWORD to a unique random password of at least 20 characters. Obtain provider keys from [Google AI Studio](https://aistudio.google.com/apikey), [Groq Console](https://console.groq.com/keys) and [OpenRouter](https://openrouter.ai/settings/keys). Select text/chat models available to your accounts. OpenRouter model IDs must end in `:free`. Check each provider's current pricing and quota dashboard; model availability and free allowances can change.

The default roles are Gemini thinker and mentor, Groq critic, and OpenRouter auditor. Configure primary IDs with GEMINI_MODEL, GROQ_MODEL and OPENROUTER_MODEL. Gemini supports ordered comma-separated GEMINI_FALLBACK_MODELS; Groq and OpenRouter use their FALLBACK_MODEL values. The example contains fallback suggestions, not a guarantee of availability or free access. An empty fallback setting disables it. Gemini's plural setting takes precedence over its singular setting.

Restart the server after changes. Enter APP_PASSWORD in Settings and click Unlock / reconnect. Select Live explicitly. Live mode sends supplied material and selected research context to the configured providers. Use only material you are authorized to share. Existing per-role overrides remain attached to the run; change them through Models if needed.

Each cycle uses four successful responses, including two Gemini responses by default. Retries and fallbacks consume extra requests. Token limits and daily request limits can stop a run before its requested cycle count. Temporary errors have bounded retries and cooldowns; daily exhaustion can require manual recovery. Changing provider requires explicit approval in the app. CAIRA does not enable billing.

## Workspace, history and reports

Drag panel headers or resize handles; use Full/Half/Quarter presets and Reset. The graph retains reviewed nodes and shows active, rejected, parked, evidence-needed and overlapping paths. The latest 120 messages appear in the workspace; complete history remains in SQLite.

Reports / Archive presents a research-paper report or a concise ideas overview. Select a path for its full proposal and revision milestones. Read path history shows the complete revisions separately. Download formatted HTML or use Print / save PDF. Download run JSON exports raw history. Report formatting uses no model calls.

Data is stored in `.caira/`, which Git ignores. New runs archive previous runs. To back up the database, stop the server cleanly and copy the entire `.caira` directory. Do not publish raw archives without reviewing their content. Local and hosted databases are separate.

## Verification

```powershell
npm.cmd test
npm.cmd run check:publish
```

The tests simulate providers; passing them does not establish live model quality. For Cloudflare build and local alarm integration checks:

```powershell
npm.cmd ci
npx.cmd wrangler deploy --dry-run --outdir .wrangler/build
node scripts/verify-hosted.mjs
```

## GitHub and hackathon submission

Follow [the release checklist](docs/RELEASE_CHECKLIST.md) for first-time GitHub steps, secret protection, final testing and submission assets. [The submission draft](docs/SUBMISSION_DRAFT.md) contains editable Devpost text and credits.

## Optional Cloudflare deployment

The app uses a SQLite Durable Object and alarms. Install dependencies with npm.cmd ci, then authenticate and deploy:

```powershell
npx.cmd wrangler login
npm.cmd run deploy
npx.cmd wrangler secret put APP_PASSWORD
npx.cmd wrangler secret put GEMINI_API_KEY
npx.cmd wrangler secret put GROQ_API_KEY
npx.cmd wrangler secret put OPENROUTER_API_KEY
npx.cmd wrangler secret put GEMINI_MODEL
npx.cmd wrangler secret put GROQ_MODEL
npx.cmd wrangler secret put OPENROUTER_MODEL
```

Enter values only at the interactive prompts. Configure fallback variables as secrets in the same way if overriding defaults. Local `.dev.vars` is not uploaded as production configuration. Check current [Cloudflare pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and account limits before deployment. GitHub pushes alone do not deploy the app.

The public home page provides selected recorded runs and isolated live trials capped at five cycles to preserve API credits. Public access is disabled until configured. The creator workspace remains password-protected at `/index.html`. See [HOSTING.md](docs/HOSTING.md) for daily budgets, activation and adding reviewed examples.

## Troubleshooting

### OpenRouter structured-response recovery

OpenRouter requests allow up to 8192 output tokens and request low reasoning effort. This per-response allowance is separate from daily request quota and does not guarantee completion. Nemotron 3 Ultra's free endpoint uses a forced `submit_caira_review` function to return structured arguments; Nemotron 3.5 Super VL uses JSON-schema output. CAIRA validates both against the same audit requirements. No function is executed; this is only a response format. Other manually selected OpenRouter models keep prompt-based JSON output.

The adapter distinguishes empty output, invalid JSON, missing audit fields and truncation. Retries remain bounded and consume requests. Reasoning text is neither used as the public answer nor retained. These settings follow the endpoint capabilities checked on 10 December 2026: [Ultra](https://openrouter.ai/api/v1/models/nvidia/nemotron-3-ultra-550b-a55b:free/endpoints), [Super VL](https://openrouter.ai/api/v1/models/nvidia/nemotron-3.5-super-vl:free/endpoints), and [OpenRouter reasoning budgets](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens).

The 11 December recovery update explicitly requests non-streaming JSON and allows OpenRouter 120 seconds for the request and response download. A download timeout is now classified as a network failure instead of invalid model JSON. Unreadable response errors report only safe metadata: HTTP status, content-type category, character count and elapsed seconds. Response bodies, reasoning text and credentials are not logged. A provider error inside an HTTP 200 JSON response is classified by its error code rather than treated as missing model output.

OpenRouter gets at most one automatic repeat of its configured model chain for an unfinished role. With the default two models, this is at most four provider attempts before blocking; successful calls may complete sooner. Manual Resume starts another bounded attempt, so avoid repeatedly resuming an unchanged persistent failure. Completed role outputs and the unfinished cycle remain saved. These changes address response handling and retry waste, but cannot guarantee provider availability or identify the cause of an older error without fresh diagnostics.

For an already hosted installation: Pause, run `npm.cmd run deploy` from the project folder, refresh and unlock the creator workspace, then Resume. This preserves the current run and retries its unfinished role. No API-key changes are required. For local use, restart `npm.cmd run dev`. Simulated tests do not establish live provider reliability; check the next actual response after deployment.

| Problem | Action |
| --- | --- |
| Port 8787 in use | Stop the older server before restarting |
| Old interface | Refresh after restarting the server |
| SQLite import fails | Use Node.js 22.13+ |
| Unlock fails | Enter APP_PASSWORD, not an API key |
| Provider 401/403 | Check credentials, permissions and regional availability |
| Provider 404 | Check current model ID and availability |
| Provider 429 | Read the quota details and provider dashboard; minute and daily limits differ |
| Server crash during a request | Resume explicitly; the original request may have consumed quota |
| All paths finished/parked | Reopen a path with new evidence; extending the cycle cap alone is insufficient |


## Recursive exploration update

Each completed four-role cycle investigates one selected node. The thinker proposes up to three distinct child possibilities, and the auditor ranks them within the same cycle; proposing siblings does not trigger extra model calls. The scheduler follows the preferred child and stores other children in a persistent queue. After five development cycles it backtracks to a nearby unexplored alternative. Every second block it selects a different root approach if available. Termination, duplication, two non-progressing descendants, or a need for external evidence stops that continuation without discarding siblings. No useful children also parks the leaf.

The graph shows queued possibilities as dashed, unreviewed nodes and retains all reviewed nodes. Possibilities that repeat an exact queued or previously selected question are suppressed; semantic duplicates still require model review. Reports exclude uninvestigated possibilities and consolidate reviewed ancestors into descendant outcomes. A selected path report includes the reviewed ancestry that led to it.

Existing runs migrate without deleting results or restarting completed roles. Their active linear paths receive a continuation that can produce new branches; historical straight lines are not retroactively invented into trees. Paused or interrupted calls retain their existing task and outputs. Start a new run to demonstrate recursive exploration from the beginning. Public trials still stop at five total cycles; a twenty-cycle creator run explores only part of the tree, not every queued idea.

### Delete private research history
Open **Reports / Archive** in the private creator workspace. Select a run and use **Delete selected run**, or choose **Clear all research history**. Both ask for confirmation and permanently delete the affected chats, branches, reports and research memory. Download run JSON or reports first if needed. Deleting the current run or clearing everything resets the workspace to idle; if a provider request is in flight, CAIRA pauses it and asks you to retry after it stops. Deleting an older run leaves the current run intact. Server API keys, model selections, layout preferences and separately published showcase files are retained. These actions are unavailable to public trials.

### Content quality checks
New live audits require evidence of a substantive proposal change, explicit handling of inherited objections, and a completeness check. Unaddressed objections persist across descendants. Arithmetic claims identified by the auditor are recalculated locally (addition, subtraction, multiplication and division); mismatches block candidate promotion and appear in remaining questions. Models must still identify the correct claims, quantities and units: this is not automatic scientific verification. Reviewer suggestions do not count as fixes until present in the proposal. Published references exclude internal branch IDs and unsupplied source labels/URLs. Existing reports are not retroactively re-reviewed. The UI, four-role cycle and depth-first scheduler are unchanged. Test a fresh Solutions run with the same water-learning prompt to compare results. No additional model call is required per normal cycle, though audit output uses tokens.

Groq critic requests use a focused prompt and omit unrelated branch history, repeated memory and the old parent proposal. The current proposal, current reviews, supplied evidence, constraints and inherited objections remain intact. Critic output is capped at 1,800 tokens. HTTP 413 now identifies an oversized individual request and reports safe limit/requested counts when available; it stops rather than repeatedly sending the same request. This reduces request size but cannot guarantee fitting every model allowance for arbitrarily long inputs. After deploying this change, Resume retries a saved blocked cycle with the focused context.

Parking now distinguishes partial progress from final approval. Remaining defects still block candidate approval, but a verified improvement can reset stagnation. Initial discovery is not counted as a failed refinement; five consecutive unproductive refinements park a continuation. If no new children are proposed but objections remain, CAIRA offers up to three targeted repair cycles, preserving this count across restarts. Existing parked paths remain parked until explicitly reopened; reopening resets these counters. Reports include the recorded parking reason for new decisions.
