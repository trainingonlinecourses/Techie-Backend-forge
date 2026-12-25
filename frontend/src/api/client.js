import axios from 'axios';

export const TOKEN_KEY = 'backendforge_token';

// In dev, Vite proxies /api to the backend. In production, Vercel rewrites /api/*
// to the Railway backend (see vercel.json), so the default same-origin '/api'
// works without any env var. A stale VITE_API_URL from the retired Render host is
// ignored on purpose: that host accepts connections and never answers.
//
// The timeout is NOT optional. When the deployed backend is wedged it accepts the
// TCP connection and then never answers, so the request stays pending forever
// instead of rejecting — which meant every .catch() fallback (the bundled
// curriculum, error banners) silently never ran and the UI sat on
// "Loading curriculum…" indefinitely. Axios has no default timeout, so without
// this a hung backend is indistinguishable from a slow one.
// Kept above Render's cold-start (30-60s) window? No — deliberately below it:
// the cold-start retry below re-issues the request, which is itself the wake
// trigger, so the total budget still covers a full wake.
const REQUEST_TIMEOUT_MS = 20_000;

const configuredApiUrl = import.meta.env.VITE_API_URL || '';
const baseURL = configuredApiUrl.includes('onrender.com') ? '/api' : configuredApiUrl || '/api';

export const api = axios.create({
  baseURL,
  timeout: REQUEST_TIMEOUT_MS,
});

// ---- Render cold-start resilience -----------------------------------------
// The free-tier backend sleeps after ~15 idle minutes and takes 30-60s to wake.
// Without retry, a learner who opens the site during a cold start sees skeleton
// pages and dead logins — the app looks broken even though it works. Idempotent
// GETs therefore retry through the wake-up (the long first attempt IS the wake
// trigger; Render queues the request and serves it once booted).
const isColdStartError = (error) =>
  !error.response && // network failure / timeout / abort — never an HTTP error status
  (error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK' || error.code === 'ETIMEDOUT' || !error.code);
const WAKE_RETRIES = 2;
const WAKE_RETRY_DELAY_MS = 4000;

api.interceptors.response.use(
  undefined,
  (error) => {
    const config = error.config || {};
    const retriesSoFar = config.__wakeRetries || 0;
    const retryable =
      retriesSoFar < WAKE_RETRIES && // bounded: then the caller's fallback runs
      isColdStartError(error) &&
      (config.method || 'get').toLowerCase() === 'get' &&
      !config.url?.includes('/auth/'); // never blind-retry auth endpoints
    if (retryable) {
      config.__wakeRetries = retriesSoFar + 1;
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          api.request(config).then(resolve, reject);
        }, WAKE_RETRY_DELAY_MS);
      });
    }
    return Promise.reject(error);
  }
);

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => {
    // Static-only deployments (e.g. Vercel rewrites any unmatched path —
    // including /api/* — to index.html) resolve a "successful" request with
    // HTML instead of JSON. Reject so callers' .catch fallbacks kick in
    // instead of crashing on .map() over a non-array body.
    if (res.data === null || typeof res.data !== 'object') {
      const err = new Error(`API returned a non-JSON response (${typeof res.data})`);
      err.response = res;
      err.config = res.config;
      return Promise.reject(err);
    }
    return res;
  },
  (error) => {
    // A 401 only means "your session expired" if a token was actually sent.
    // Guests hit authenticated endpoints all the time from public pages (quiz
    // widgets, progress pings) — bouncing them to /login mid-lesson was wrong
    // and made lesson pages unviewable while signed out.
    const hadToken = !!error.config?.headers?.Authorization;
    if (error.response?.status === 401 && hadToken && !error.config?.url?.includes('/api/auth/')) {
      localStorage.removeItem(TOKEN_KEY);
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export function errorMessage(error, fallback = 'Something went wrong') {
  return error?.response?.data?.message || error?.message || fallback;
}

/**
 * Tiny stale-while-revalidate cache for read-only content endpoints.
 *
 * Why: Render's free tier sleeps after 15 idle minutes, and the first visitor
 * after a wake-up can wait 30-60s for the backend. With this cache, any page a
 * user has already visited renders instantly from localStorage on return visits
 * and navigation, then refreshes quietly once the backend answers.
 *
 * NOTE: stores public, non-sensitive content (curriculum, lessons, docs) only.
 * Never cache auth or user-specific responses.
 */
export const cached = {
  get(key) {
    try {
      const raw = localStorage.getItem(`bfc:${key}`);
      if (!raw) return null;
      const { t, v } = JSON.parse(raw);
      return { at: t, data: v, ageMs: Date.now() - t };
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`bfc:${key}`, JSON.stringify({ t: Date.now(), v: value }));
    } catch {
      /* quota exceeded / private mode — caching is best-effort */
    }
  },
};
