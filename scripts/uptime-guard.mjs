#!/usr/bin/env node
/**
 * Production uptime guard — check, diagnose, and (where safe) auto-recover.
 *
 * Production stack: Vercel frontend -> its /api rewrite -> Railway backend
 * (https://backendforge-api-production.up.railway.app) -> Railway PostgreSQL.
 *
 * Why this exists: a check alone cannot help when a deploy is wedged (the
 * Railway edge accepts the TCP connection, then the container never answers),
 * which is how the backend once stayed dark for weeks while keepalive runs
 * failed silently.
 *
 * Design constraints that shaped this:
 *
 *  1. NEVER loop. A paused or unreachable database cannot be fixed by
 *     redeploying — the app boots, fails to reach the database, and dies again.
 *     So recovery is attempted at most ONCE per invocation, and a redeploy that
 *     does not produce a healthy service is reported as a MANUAL action with
 *     the exact dashboard steps, not retried.
 *
 *  2. Distinguish "wedged boot" from "database down" before acting. The
 *     signature differs:
 *       - TCP connects, zero bytes, repeated  -> wedged container (redeploy helps)
 *       - connection refused / DNS failure     -> service gone (manual)
 *       - healthy after redeploy but DB errors -> database problem (manual)
 *
 *  3. Secrets stay in GitHub Actions. RAILWAY_TOKEN and VERCEL_TOKEN are read
 *     from the environment; this script never writes them anywhere.
 *
 * Usage:
 *   node scripts/uptime-guard.mjs            # check + auto-recover if down
 *   node scripts/uptime-guard.mjs --check    # check only, never redeploy
 *   node scripts/uptime-guard.mjs --recover  # force one recovery attempt
 *
 * Exit codes: 0 healthy (or recovered), 1 still down, 2 bad configuration.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const API_BASE = process.env.API_BASE_URL || 'https://backendforge-api-production.up.railway.app';
const API_HEALTH = `${API_BASE.replace(/\/$/, '')}/actuator/health`;
const VERCEL_URL = process.env.VERCEL_URL || 'https://techie-backend-forge.vercel.app';
const PROXY_URL = `${VERCEL_URL.replace(/\/$/, '')}/api/content/stats`;

// Railway public GraphQL API. A project or account token can redeploy the service.
const RAILWAY_GRAPHQL = 'https://backboard.railway.com/graphql/v2';
const RAILWAY_TOKEN = process.env.RAILWAY_TOKEN || process.env.RAILWAY_API_TOKEN || '';
// Fixed ids of this project's production service (override with env vars if it is recreated).
const RAILWAY_SERVICE_ID = process.env.RAILWAY_SERVICE_ID || '0348ffab-0fb7-419b-bdd0-f2e043b9cdf3';
const RAILWAY_ENVIRONMENT_ID = process.env.RAILWAY_ENVIRONMENT_ID || 'aad3abf3-1f12-43d5-85e4-ac280c4de2bd';
const VERCEL_TOKEN = process.env.VERCEL_TOKEN || '';

// A wedged boot can hang for minutes; probe patiently but bounded.
const PROBE_TIMEOUT_MS = Number(process.env.PROBE_TIMEOUT_MS || 25_000);
const PROBE_ATTEMPTS = Number(process.env.PROBE_ATTEMPTS || 3);

// Cooldown file: stops repeated manual runs from redeploying on every tick.
const STATE_DIR = process.env.GUARD_STATE_DIR || path.join(os.tmpdir(), 'uptime-guard');
const COOLDOWN_MS = Number(process.env.GUARD_COOLDOWN_MS || 30 * 60 * 1000);

const log = (m) => console.log(`[guard] ${m}`);

/**
 * One HTTP probe that distinguishes failure MODES instead of collapsing them
 * into a boolean — the diagnosis drives whether a redeploy is even useful.
 */
async function probe(url, timeoutMs = PROBE_TIMEOUT_MS) {
  const started = Date.now();
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return {
      ok: res.ok,
      status: res.status,
      ms: Date.now() - started,
      mode: res.ok ? 'healthy' : 'http-error',
    };
  } catch (e) {
    const ms = Date.now() - started;
    // Node surfaces a hung connection as a timeout; a dead service as a
    // connection/DNS error. Only the first is worth a redeploy.
    const timedOut = e.name === 'TimeoutError' || e.name === 'AbortError';
    const cause = e.cause?.code || e.code || '';
    return {
      ok: false,
      status: 0,
      ms,
      mode: timedOut ? 'hang' : cause === 'ENOTFOUND' || cause === 'ECONNREFUSED' ? 'unreachable' : 'error',
      detail: timedOut ? 'no response bytes' : cause || e.name,
    };
  }
}

async function probeWithRetries(url, attempts = PROBE_ATTEMPTS) {
  const results = [];
  for (let i = 1; i <= attempts; i++) {
    const r = await probe(url);
    results.push(r);
    if (r.ok) return { ...r, attempts: i, results };
    if (i < attempts) {
      log(`${short(url)} ${r.mode} (${r.detail || r.status}); retry ${i}/${attempts - 1} in 15s`);
      await new Promise((res) => setTimeout(res, 15_000));
    }
  }
  const last = results[results.length - 1];
  return { ...last, attempts, results };
}

function short(url) {
  return url.replace(/^https?:\/\//, '').slice(0, 60);
}

function cooldownState() {
  const f = path.join(STATE_DIR, 'redeploy.json');
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return {};
  }
}

function inCooldown() {
  const last = cooldownState().lastRedeployAt;
  if (!last) return false;
  const age = Date.now() - last;
  if (age < COOLDOWN_MS) {
    log(`cooldown active — a redeploy was attempted ${Math.round(age / 60000)}m ago (limit ${COOLDOWN_MS / 60000}m)`);
    return true;
  }
  return false;
}

function markRedeployed() {
  try {
    fs.mkdirSync(STATE_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(STATE_DIR, 'redeploy.json'),
      JSON.stringify({ lastRedeployAt: Date.now() })
    );
  } catch (e) {
    log(`could not persist cooldown state (${e.message}) — proceeding`);
  }
}

/**
 * Trigger a Railway redeploy of the backend service.
 * GraphQL: mutation serviceInstanceRedeploy(serviceId, environmentId) -> Boolean.
 * The mutation returns HTTP 200 even on failure, so GraphQL errors are checked.
 */
async function railwayRedeploy() {
  if (!RAILWAY_TOKEN) {
    return { ok: false, reason: 'no RAILWAY_TOKEN — cannot redeploy' };
  }
  if (!RAILWAY_SERVICE_ID || !RAILWAY_ENVIRONMENT_ID) {
    return { ok: false, reason: 'RAILWAY_SERVICE_ID or RAILWAY_ENVIRONMENT_ID is missing' };
  }
  const query =
    'mutation serviceInstanceRedeploy($serviceId: String!, $environmentId: String!) {' +
    ' serviceInstanceRedeploy(serviceId: $serviceId, environmentId: $environmentId) }';
  const res = await fetch(RAILWAY_GRAPHQL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RAILWAY_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      variables: { serviceId: RAILWAY_SERVICE_ID, environmentId: RAILWAY_ENVIRONMENT_ID },
    }),
  });
  const text = await res.text().catch(() => '');
  if (!res.ok) {
    return { ok: false, reason: `Railway redeploy failed: HTTP ${res.status} ${text.slice(0, 200)}` };
  }
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return { ok: false, reason: `Railway redeploy returned a non-JSON body: ${text.slice(0, 200)}` };
  }
  if (Array.isArray(body.errors) && body.errors.length > 0) {
    const msg = body.errors.map((e) => e.message).join('; ');
    return { ok: false, reason: `Railway GraphQL error: ${msg.slice(0, 200)}` };
  }
  if (body.data?.serviceInstanceRedeploy !== true) {
    return { ok: false, reason: 'Railway did not accept the redeploy' };
  }
  markRedeployed();
  return { ok: true, detail: 'Railway redeploy accepted' };
}

/** Redeploy the frontend with the authenticated Vercel CLI. */
function vercelRedeploy() {
  try {
    execFileSync('npx', ['vercel', 'redeploy', VERCEL_URL, '--no-wait'], {
      stdio: 'pipe',
      timeout: 180_000,
      env: { ...process.env, VERCEL_TOKEN: VERCEL_TOKEN || process.env.VERCEL_TOKEN || '' },
    });
    markRedeployed();
    return { ok: true, detail: 'vercel redeploy queued' };
  } catch (e) {
    const out = `${e.stdout || ''}${e.stderr || ''}`.slice(-300);
    return { ok: false, reason: `vercel redeploy failed: ${out || e.message}` };
  }
}

const MANUAL = [
  'MANUAL ACTION REQUIRED:',
  '  1. Railway dashboard -> project backendforge-academy -> service backendforge-api',
  '     -> Deployments -> Redeploy (or check the latest deploy log for the error)',
  '  2. Check the Postgres service in the same project: it must be Online and have a volume',
  '  3. If the deploy is fine but the app cannot reach the database, the startup log shows',
  '     "DATABASE_URL detected" only when the database connection is OK',
].join('\n');

async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check');
  const forceRecover = args.includes('--recover');

  log('=== production uptime guard ===');
  log(`frontend: ${VERCEL_URL}`);
  log(`api:      ${short(API_HEALTH)}`);

  // ---- 1. Diagnose -------------------------------------------------------
  const [api, frontend, proxy] = await Promise.all([
    probeWithRetries(API_HEALTH),
    probe(VERCEL_URL),
    probe(PROXY_URL),
  ]);

  log(`API      → ${api.ok ? 'OK' : api.mode} (${api.ms}ms)`);
  log(`frontend → ${frontend.ok ? 'OK' : frontend.mode} (${frontend.ms}ms)`);
  log(`proxy    → ${proxy.ok ? 'OK' : proxy.mode} (${proxy.ms}ms)`);

  const allHealthy = api.ok && frontend.ok && proxy.ok;
  if (allHealthy) {
    log('ALL SURFACES HEALTHY — nothing to do.');
    return 0;
  }

  // ---- 2. Report what is broken -----------------------------------------
  const issues = [];
  if (!api.ok) issues.push(`API (${api.mode}: ${api.detail || api.status})`);
  if (!frontend.ok) issues.push(`frontend (${frontend.mode}: ${frontend.detail || frontend.status})`);
  if (!proxy.ok) issues.push(`Vercel→API proxy (${proxy.mode}: ${proxy.detail || proxy.status})`);
  log(`UNHEALTHY: ${issues.join(' | ')}`);

  if (checkOnly) {
    log('--check passed: no recovery attempted.');
    return 1;
  }

  // ---- 3. Recover only what recovery can actually fix ---------------------
  if (!frontend.ok && frontend.mode === 'unreachable') {
    // A dead frontend is a Vercel-side problem; the Railway API cannot touch it.
    log('frontend unreachable — attempting Vercel redeploy');
    const r = vercelRedeploy();
    log(r.ok ? `✓ ${r.detail}` : `✗ ${r.reason}`);
  }

  if (!api.ok) {
    if (api.mode !== 'hang') {
      // Only a HANG means a wedged boot, and only a wedged boot is fixed by
      // redeploying. Everything else is actively answering:
      //   - unreachable (DNS/conn refused) -> the service is gone; redeploy can't resurrect it
      //   - http-error (404/500/...)     -> the app IS responding; it just doesn't
      //     satisfy /actuator/health. A redeploy would paper over the real cause and
      //     burn a build, so report instead of acting.
      log(`API answered with ${api.mode} (${api.status || api.detail}) — not a wedged boot, so no redeploy.`);
      console.error(MANUAL);
      return 1;
    }
    if (!forceRecover && inCooldown()) {
      log('not redeploying: cooldown active.');
      console.error(MANUAL);
      return 1;
    }
    log('API wedged (hang signature) — attempting ONE Railway redeploy');
    const r = await railwayRedeploy();
    if (!r.ok) {
      log(`✗ ${r.reason}`);
      console.error(MANUAL);
      return 1;
    }
    log(`✓ ${r.detail} — waiting for the new deployment to boot`);
    await new Promise((r2) => setTimeout(r2, 90_000));
    const after = await probeWithRetries(API_HEALTH, 4);
    if (after.ok) {
      log(`RECOVERED — API healthy after redeploy (${after.ms}ms)`);
      return 0;
    }
    // A redeploy that does not help strongly suggests the DATABASE is the problem.
    log(`still down after redeploy (${after.mode}) — a redeploy did NOT fix it.`);
    console.error(MANUAL);
    return 1;
  }

  return 1;
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error(`[guard] unexpected failure: ${e.stack || e.message}`);
    process.exit(2);
  });
