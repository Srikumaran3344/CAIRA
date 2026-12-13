# Hosting CAIRA beyond localhost

## Recommended hackathon access

Publish a sanitized repository and an accessible video of a real Live run, with screenshots and a sample report. Clearly label Demo recordings as scripted. The [event checklist](https://ai-openbuild.devpost.com/) requires a demonstration; it strongly encourages a public demo, viewable prototype or repository, but does not require unrestricted live access to the creator's API keys.

The deployed home page now offers selected recorded runs and password-free Live trials. Each trial has a separate workspace and a server-enforced maximum of **five cycles per run because free API credits are limited**. This is not a per-person identity limit: visitors can request another run if shared daily capacity remains.

The default shared budget admits two trials per UTC day and allows at most 60 outbound model requests per UTC day, including retries and fallbacks. These are project-wide public-trial limits, not provider quota guarantees. An error or exhausted budget may stop a run before five cycles. A budget unit is reserved before a request, so failed requests still count. The public budget does not include the creator's private runs; both use the same provider accounts and can still exhaust their quotas.

The private creator workspace remains at `/index.html` and still requires APP_PASSWORD. Visitors never receive that password or the API keys. Each public trial uses an unguessable token stored in the current browser tab's session storage; anyone holding it can access that trial. Trials expire after 24 hours and their storage is deleted by an alarm. There are no user accounts, and anonymous users can exhaust the daily allowance; budgets limit usage, not abuse perfectly.

## Deploy for live testing on Cloudflare

Cloudflare runs the server independently of your laptop. SQLite-backed Durable Objects are supported on Workers Free; exceeding free limits causes operations to fail. Hosting limits and model API quotas are separate. See [current Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/). Use the Free plan and an included workers.dev address if you do not want a paid domain or hosting plan.

1. Create/sign in to a Cloudflare account. Keep the project on Workers Free.
2. Open PowerShell in the CAIRA project folder. Install the locked development tools and run checks:

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run check:publish
npx.cmd wrangler deploy --dry-run --outdir .wrangler/build
node scripts/verify-hosted.mjs
node scripts/verify-public.mjs
```

3. In `wrangler.jsonc`, set `PUBLIC_TRIAL_ENABLED` to `"true"` when you are ready to offer Live trials. It ships as `"false"` so a deployment does not unexpectedly spend credits. `PUBLIC_DAILY_TRIALS` defaults to `"2"` and `PUBLIC_DAILY_REQUESTS` to `"60"`; either can be set to `"0"` to prevent the corresponding activity. Keep all API keys in secrets, never in this configuration.

Sign in and deploy the existing Worker configuration:

```powershell
npx.cmd wrangler login
npm.cmd run deploy
```

Complete Cloudflare's browser sign-in. If prompted to create a workers.dev subdomain, choose one. Keep the SQLite migration and RESEARCH binding in wrangler.jsonc. Copy the actual HTTPS URL printed by Wrangler; do not guess it. The API remains locked until its password is configured.

4. Set production secrets one at a time:

```powershell
npx.cmd wrangler secret put APP_PASSWORD
npx.cmd wrangler secret put GEMINI_API_KEY
npx.cmd wrangler secret put GROQ_API_KEY
npx.cmd wrangler secret put OPENROUTER_API_KEY
npx.cmd wrangler secret put GEMINI_MODEL
npx.cmd wrangler secret put GROQ_MODEL
npx.cmd wrangler secret put OPENROUTER_MODEL
npx.cmd wrangler secret put GEMINI_FALLBACK_MODELS
npx.cmd wrangler secret put GROQ_FALLBACK_MODEL
npx.cmd wrangler secret put OPENROUTER_FALLBACK_MODEL
```

Paste only the requested value at each prompt. Use a unique random APP_PASSWORD of at least 20 characters, not an API key. Use the model IDs you verified during final testing; Gemini fallback IDs are comma-separated. Local `.dev.vars` is not a production secret store. Secrets stay server-side rather than being embedded in browser JavaScript. [Cloudflare secret documentation](https://developers.cloudflare.com/workers/configuration/secrets/).

5. Open the HTTPS URL followed by `/index.html`. Enter APP_PASSWORD in Settings, unlock, and run a two-cycle Demo. Verify reports and Pause. Then test a short Live run using non-private content and a finite cycle limit. Check the actual provider response metadata.
6. Close the browser briefly, reopen and unlock: a hosted run should continue through alarms while capacity remains. Verify this on the real deployment; local emulation alone does not prove hosted behavior.
7. Open the root HTTPS URL in a separate browser session. Start a public trial without a password; verify the five-cycle cap and isolated history. Share this root URL with judges and visitors. Do not share the creator password. The local database is not uploaded automatically.

Public API routes reject cycle extensions, model changes, direct provider calls and access to the creator workspace. Pause and Resume remain available within the five-cycle cap. To disable new public access set PUBLIC_TRIAL_ENABLED to false and redeploy; already running trials can continue until their cap or budget is reached. To stop their future outbound calls as well, set PUBLIC_DAILY_REQUESTS to 0 and redeploy.

## Add your selected original runs

No existing private history is published automatically. Complete a run in the creator workspace, open Reports / Archive, select the intended run, and use **Download run JSON**. Then, from the project terminal:

```powershell
node scripts/prepare-example.mjs "C:\path\to\caira-research.json" stationery-pilot
```

Use a short lowercase slug with hyphens. This prepares `tmp/examples/stationery-pilot.json`, which Git ignores. Review the whole file for personal information, sensitive notes, source rights and unintended content. The output includes prompts, proposals, reports and public model responses, but excludes raw engine configuration and provider usage metadata. Credential checks catch common keys and known local secrets, but cannot identify all private information.

After review, rerun against the same reviewed export:

```powershell
node scripts/prepare-example.mjs "C:\path\to\caira-research.json" stationery-pilot --publish-reviewed
npm.cmd run check:publish
```

This adds the example to `public/examples/` and its index. Review the resulting files before committing/deploying. The public page shows it as a recorded run, includes its actual mode, offers its overview and path reports, and lets visitors read the recorded conversation. Repeat for other selected runs. Do not publish a scripted run as a live-model result. The gallery remains honestly empty until you add examples.

For a local gallery preview, start the local server and open `http://localhost:8787/showcase.html`. Public Live trials require the Cloudflare deployment; use the creator workspace for local live work.

## Update or stop hosted execution

Pause a running session before deploying an update. Run tests and `npm.cmd run deploy`; pushing to GitHub alone does not deploy. Use the dashboard Pause button to stop research. Closing your laptop does not stop a hosted run. Rotate APP_PASSWORD to revoke shared access, and rotate provider keys if they are exposed.

## What to put on Devpost

- Public repository URL with setup instructions.
- Video URL that works when signed out, demonstrating real model responses.
- Screenshots of input, review cycle, graph and report.
- Sanitized output report and exact model IDs used in the recording.
- Optional prototype URL with an accurate description of its access requirements. Do not describe a locked live site as an unrestricted public demo.

No Cloudflare deployment or public publication was performed by preparing this guide.

Visitors enter the shared workspace at `/index.html?visitor=1`, or are taken there after starting a trial on the showcase. They receive the same resizable three-panel layout, graph with branch inspection, reports, path histories, JSON/HTML downloads, PDF printing, pause/resume and paused notes. Cycle and model tabs explain the fixed allowance and show model information without editing controls. Public API routes enforce the five-cycle cap and isolate all reads/exports to the token’s trial, regardless of supplied run IDs. Deletion, model switching, reopening and cycle extensions remain creator-only. The creator workspace remains `/index.html` without the visitor parameter.
