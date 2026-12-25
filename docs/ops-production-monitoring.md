# Production monitoring & recovery runbook

## Surfaces monitored

| Surface | URL | Checked by |
|---|---|---|
| Frontend (Vercel) | https://techie-backend-forge.vercel.app | uptime guard + CI smoke-prod |
| API health (Railway) | https://backendforge-api-production.up.railway.app/actuator/health | uptime guard + CI smoke-prod |
| API content | https://backendforge-api-production.up.railway.app/api/content/stats | uptime guard |
| Vercel → Railway proxy | https://techie-backend-forge.vercel.app/api/content/stats | uptime guard + smoke-prod |

Production setup: Vercel serves the React app and rewrites `/api/*` and
`/actuator/*` to Railway (see `frontend/vercel.json`). The API runs as the
Railway service `backendforge-api` in project `backendforge-academy`, and uses
the Railway Postgres service (`DATABASE_URL`). Setup notes are in `railway.toml`
and the README Deployment section.

## Layers

1. **Uptime guard** (`.github/workflows/keepalive.yml` → `scripts/uptime-guard.mjs`) —
   checks the API, the frontend and the Vercel→API proxy, then redeploys only the
   cases a redeploy can fix (see the table below). On failure it re-triggers itself
   twice, 90 s apart, so recovery is not stuck behind GitHub's throttled cron.
   The schedule is disabled on purpose: Railway bills running time, so a regular
   15-minute ping would keep the service awake and use credit. Run it by hand
   (Actions → Uptime guard → Run workflow) when the site looks down.
2. **CI smoke-prod** (`.github/workflows/ci.yml` → `smoke-prod` job) — after every
   push, real-browser checks against production: lesson load, signup, login,
   completion persistence, prereq gate. A functional break in prod fails the push's
   CI, so it cannot go unnoticed.
3. **Manual recovery** — see "When the backend hangs" below.

## When the backend hangs

Symptom: `/actuator/health` connects (TCP) but never returns bytes; curl exits 28.
Vercel's `/api` proxy times out the same way.

Diagnosis order:

1. **Railway dashboard → project `backendforge-academy` → `backendforge-api` →
   Deployments.** If the latest deploy is stuck or failed, open the build log.
   Use **Redeploy** on the latest deployment to try again.
2. **If deploys look fine**, check the database: open the `Postgres` service in
   the same project. It must be Online, with its volume mounted. If it was
   removed or paused, the app cannot connect and the boot fails.
3. **Check the deploy log** for `DATABASE_URL detected → PostgreSQL pool: ...`.
   That line shows the app is using Postgres. Without it, the app uses H2 and
   loses user data on restart.
4. **Memory:** a container that runs out of memory restarts in a loop. Check the
   service Metrics tab.

An empty commit to `main` only helps when the deploy pipeline is healthy. It does
not fix a wedged boot or a database problem.

## Auto-recovery (needs one optional secret)

`scripts/uptime-guard.mjs` is the recovery brain: it diagnoses the failure mode
and redeploys **only what a redeploy can actually fix**.

| Diagnosis | Auto-recover? | Why |
|---|---|---|
| API hangs (TCP connects, 0 bytes) | ✅ Railway redeploy | a wedged container is what a redeploy fixes |
| Frontend unreachable | ✅ `vercel redeploy` | Vercel-side failure; the Railway API cannot help |
| API unreachable (DNS/conn refused) | ❌ manual | the service is gone; redeploy cannot bring it back |
| API answers with an error (404/500) | ❌ manual | the app is UP — a redeploy would hide the real cause |
| Healthy | — | no action |

A database problem looks like the last rows: the app boots, cannot reach the
database, and dies again. Redeploying in a loop cannot fix that, so the guard
reports it and stops. A 30-minute cooldown also prevents repeated runs from
queueing many builds during an outage.

### 1. Get a Railway token (required for auto-recovery)

Railway dashboard → **Account Settings → Tokens** → *New Token*. A project token
for `backendforge-academy` / `production` is enough.

```bash
gh secret set RAILWAY_TOKEN          # paste the token
```

The guard calls the Railway GraphQL API (`serviceInstanceRedeploy`) with the
service id and environment id of this project. Override them with
`RAILWAY_SERVICE_ID` and `RAILWAY_ENVIRONMENT_ID` if the service is recreated.

### 2. Get a Vercel token (optional, frontend only)

Vercel dashboard → Account Settings → Tokens → Create Token.

```bash
gh secret set VERCEL_TOKEN          # paste the token
```

Without it the guard still checks the frontend and reports it instead of
redeploying. Tokens are only read from the Actions environment — never
committed, never written to disk by the script.

### Verify the automation end to end

```bash
node scripts/uptime-guard.mjs --check   # check only, never redeploys
node scripts/uptime-guard.mjs           # check + recover if needed
```

Exit codes: `0` healthy or recovered, `1` still down (manual steps printed),
`2` bad configuration.

## Notes

- GitHub-scheduled workflows on free repos are heavily throttled. That is why
  the failure loop uses `workflow_dispatch`, which is not throttled.
- The production smoke suite warms the API in `test.beforeAll` and allows for a
  slow first response (90 s budget). If the API never answers, it aborts the whole
  job in ~90 seconds with the recovery steps above, rather than letting every
  test burn its own timeout.
- A `PORT` env var marks the app as deployed. Railway injects it automatically.
  It must be a real port: shells such as Git Bash export `PORT=0`, and treating
  that as production makes the CORS guard reject the local dev origins and crash
  startup.
- CI minutes: the smoke-prod job adds ~3–5 minutes per push. If that becomes a
  problem, gate it to `workflow_dispatch` + a `schedule` cron instead of every push.
