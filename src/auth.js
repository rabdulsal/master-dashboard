/**
 * auth.js — the password gate (design §2). Zero dependencies; node:crypto
 * only.
 *
 * Two credentials, two jobs:
 *  - UI password: Rashad's, stored server-side only as a scrypt hash in
 *    DASHBOARD_PASSWORD_HASH (format: "scrypt$<salt b64>$<hash b64>").
 *    A correct POST /login sets a 30-day session cookie
 *    (httpOnly, Secure, SameSite=Lax). No username — single user.
 *  - API key: a random token in DASHBOARD_API_KEY, sent as
 *    "Authorization: Bearer …", for item-level API access. Never used by
 *    the browser UI; in particular it cannot PUT /api/state.
 *
 * Both comparisons use crypto.timingSafeEqual. If
 * DASHBOARD_PASSWORD_HASH is unset the server refuses to serve anything
 * (see server.js) — the board never runs open.
 */
import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

export const SESSION_COOKIE = 'dash_session';
export const SESSION_TTL_MS = 30 * 24 * 3600 * 1000; // 30 days

const sessions = new Map(); // token -> expiresAt (ms epoch). In-memory: a restart logs the browser out.

export const authConfigured = () => Boolean(process.env.DASHBOARD_PASSWORD_HASH);

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(String(password), salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password) {
  const stored = process.env.DASHBOARD_PASSWORD_HASH || '';
  const [scheme, saltB64, hashB64] = stored.split('$');
  if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
  try {
    const expected = Buffer.from(hashB64, 'base64');
    const actual = await scryptAsync(String(password), Buffer.from(saltB64, 'base64'), expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** Length-independent constant-time comparison (digests are fixed-size). */
function safeEqual(a, b) {
  const ha = createHash('sha256').update(String(a)).digest();
  const hb = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

export function checkApiKey(req) {
  const key = process.env.DASHBOARD_API_KEY;
  if (!key) return false;
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return token.length > 0 && safeEqual(token, key);
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) out[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
  }
  return out;
}

export function createSession(res) {
  const token = randomBytes(32).toString('base64url');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  // Secure is the design default; DASHBOARD_COOKIE_SECURE=0 exists only so a
  // plain-http localhost run can keep the cookie in a browser during dev.
  const secure = process.env.DASHBOARD_COOKIE_SECURE === '0' ? '' : '; Secure';
  res.setHeader('Set-Cookie',
    `${SESSION_COOKIE}=${token}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`);
}

export function hasSession(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return false;
  const expiresAt = sessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) { sessions.delete(token); return false; }
  return true;
}

export function destroySession(req, res) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (token) sessions.delete(token);
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}
