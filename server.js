/**
 * server.js — plain Node, zero dependencies.
 *
 * Serves the dashboard (default http://localhost:3001) behind the §2
 * password gate, plus a JSON API:
 *   POST /login            -> password check, sets the 30-day session cookie
 *   POST /logout           -> clears the session
 *   GET  /api/state        -> the whole dashboard state (session or API key)
 *   PUT  /api/state        -> replace the state (session only; the UI's
 *                             save path after every mutation)
 *   GET  /api/items?type=task|loop|suggestion   -> items with scores
 *   POST /api/items        -> create an item
 *   PATCH /api/items/:id   -> update fields; a `detail` object merges into
 *                             details.json, never into state.json
 *   POST /api/items/:id/complete -> mark done (records completedAt)
 *   GET/POST /api/proposals, POST /api/proposals/:id/apply
 *   GET  /api/history      -> the change log written by applied proposals
 *
 * Every route except /login requires a session cookie or the API key —
 * static files included. If DASHBOARD_PASSWORD_HASH is unset the server
 * serves only a plain "not configured" message: the board never runs open.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadState, saveState, migrate, mergeDetail,
  createItem, updateItem, completeItem,
  listProposals, createProposal, applyProposal, getHistory, COLLECTIONS,
} from './src/store.js';
import { rankTasks } from './src/scoring.js';
import {
  authConfigured, verifyPassword, checkApiKey,
  createSession, hasSession, destroySession,
} from './src/auth.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;
// Loopback only by default; on Render HOST=0.0.0.0 and the password gate
// (§2) is what protects the board.
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const MAX_BODY = 5 * 1024 * 1024;

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': MIME['.json'] });
  res.end(JSON.stringify(obj));
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY) throw new Error('Request body too large');
  }
  return raw;
}

async function readJson(req) {
  const raw = await readBody(req);
  return raw ? JSON.parse(raw) : {};
}

/* ------------------------------ login ------------------------------ */

const LOGIN_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Master Dashboard — Sign in</title>
<style>
  body { font-family: system-ui, sans-serif; background: #14100d; color: #f3ead9;
         display: grid; place-items: center; min-height: 100vh; margin: 0; }
  form { display: grid; gap: 12px; width: min(320px, 86vw); }
  h1 { font-size: 20px; margin: 0 0 4px; }
  input, button { font: inherit; padding: 10px 12px; border-radius: 6px; border: 1px solid #6b5d49; }
  input { background: #211a14; color: inherit; }
  button { background: #e86a1c; color: #fff; border: 0; cursor: pointer; }
  .err { color: #ff9d7a; min-height: 1.2em; margin: 0; }
</style></head><body>
<form method="post" action="/login">
  <h1>Master Dashboard</h1>
  <input type="password" name="password" placeholder="Password" autocomplete="current-password" autofocus required>
  <p class="err" id="err"></p>
  <button type="submit">Sign in</button>
</form>
<script>
  if (new URLSearchParams(location.search).has('error'))
    document.getElementById('err').textContent = 'That password did not match.';
  document.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = e.target.password.value;
    const r = await fetch('/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (r.ok) location.href = '/';
    else document.getElementById('err').textContent = 'That password did not match.';
  });
</script>
</body></html>`;

async function handleLogin(req, res) {
  const type = req.headers['content-type'] || '';
  let password = '';
  if (type.includes('application/json')) {
    password = (await readJson(req)).password || '';
  } else {
    password = new URLSearchParams(await readBody(req)).get('password') || '';
  }
  if (!(await verifyPassword(password))) {
    if (type.includes('application/json')) return sendJson(res, 401, { ok: false, error: 'invalid password' });
    res.writeHead(302, { Location: '/login?error=1' });
    return res.end();
  }
  createSession(res);
  if (type.includes('application/json')) return sendJson(res, 200, { ok: true });
  res.writeHead(302, { Location: '/' });
  res.end();
}

/* ----------------------------- static ------------------------------ */

// Static routes: / -> public/index.html, plus the component/lib folders.
const STATIC = [
  { prefix: '/components/', dir: path.join(root, 'public', 'components') },
  { prefix: '/lib/', dir: path.join(root, 'src') }, // scoring.js, shared with the browser
  { prefix: '/', dir: path.join(root, 'public') },
];

async function serveStatic(req, res, urlPath) {
  for (const { prefix, dir } of STATIC) {
    if (!urlPath.startsWith(prefix)) continue;
    const rel = urlPath === '/' ? 'index.html' : urlPath.slice(prefix.length);
    const file = path.normalize(path.join(dir, rel));
    if (!file.startsWith(dir) || !existsSync(file)) continue;
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
    return true;
  }
  return false;
}

/* ------------------------------- API ------------------------------- */

/** On a UI full-state save, bump lastTouchedAt for items that changed. */
function bumpChangedItems(current, incoming) {
  const now = new Date().toISOString();
  const strip = (item) => {
    const { lastTouchedAt: _t, ...rest } = item;
    return JSON.stringify(rest);
  };
  for (const key of Object.values(COLLECTIONS)) {
    if (!Array.isArray(incoming[key])) continue;
    const prev = new Map((current[key] || []).map((i) => [i.id, i]));
    for (const item of incoming[key]) {
      const before = prev.get(item.id);
      if (!before || strip(before) !== strip(item)) item.lastTouchedAt = now;
    }
  }
}

async function handleApi(req, res, url) {
  const { pathname } = url;

  if (pathname === '/api/state' && req.method === 'GET') {
    const body = JSON.stringify(await loadState()); // load first, so a failure becomes a 500, not a crash
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    res.end(body);
    return true;
  }

  if (pathname === '/api/state' && req.method === 'PUT') {
    // Session only — the API key never replaces the whole state (§2/§3).
    if (!hasSession(req)) { sendJson(res, 403, { error: 'PUT /api/state requires a session' }); return true; }
    const incoming = await readJson(req);
    const current = await loadState();
    bumpChangedItems(current, incoming);
    migrate(incoming);
    await saveState(incoming);
    sendJson(res, 200, { ok: true });
    return true;
  }

  if (pathname === '/api/items' && req.method === 'GET') {
    const type = url.searchParams.get('type');
    if (!type || !COLLECTIONS[type]) { sendJson(res, 400, { error: 'type must be task, loop, or suggestion' }); return true; }
    const state = await loadState();
    sendJson(res, 200, { type, items: rankTasks(state[COLLECTIONS[type]] || []) });
    return true;
  }

  if (pathname === '/api/items' && req.method === 'POST') {
    const body = await readJson(req);
    const { type, detail, ...fields } = body;
    if (!type || !COLLECTIONS[type]) { sendJson(res, 400, { error: 'type must be task, loop, or suggestion' }); return true; }
    const item = await createItem(type, fields);
    let merged;
    if (detail && typeof detail === 'object' && !Array.isArray(detail)) merged = await mergeDetail(item.id, detail);
    sendJson(res, 201, { item, ...(merged ? { detail: merged } : {}) });
    return true;
  }

  const itemMatch = pathname.match(/^\/api\/items\/([^/]+)$/);
  if (itemMatch && req.method === 'PATCH') {
    const id = decodeURIComponent(itemMatch[1]);
    const result = await updateItem(id, await readJson(req));
    if (!result) { sendJson(res, 404, { error: 'item not found' }); return true; }
    let detail;
    if (result.detailAction !== undefined) detail = await mergeDetail(id, result.detailAction);
    const { detailAction: _drop, ...out } = result;
    sendJson(res, 200, { ...out, ...(detail ? { detail } : {}) });
    return true;
  }

  const completeMatch = pathname.match(/^\/api\/items\/([^/]+)\/complete$/);
  if (completeMatch && req.method === 'POST') {
    const result = await completeItem(decodeURIComponent(completeMatch[1]));
    if (!result) { sendJson(res, 404, { error: 'item not found' }); return true; }
    sendJson(res, 200, result);
    return true;
  }

  if (pathname === '/api/proposals' && req.method === 'GET') {
    sendJson(res, 200, { proposals: await listProposals() });
    return true;
  }

  if (pathname === '/api/proposals' && req.method === 'POST') {
    const { moves } = await readJson(req);
    const valid = Array.isArray(moves) && moves.every(
      (m) => m && typeof m.itemId === 'string' && m.change && typeof m.change === 'object');
    if (!valid) { sendJson(res, 400, { error: 'moves must be an array of {itemId, change, reason}' }); return true; }
    sendJson(res, 201, { proposal: await createProposal(moves) });
    return true;
  }

  const applyMatch = pathname.match(/^\/api\/proposals\/([^/]+)\/apply$/);
  if (applyMatch && req.method === 'POST') {
    const body = await readJson(req).catch(() => ({}));
    let approve = Array.isArray(body.approve) ? body.approve : null;
    if (!approve && Array.isArray(body.veto)) {
      const state = await loadState();
      const proposal = (state.proposals || []).find((p) => p.id === decodeURIComponent(applyMatch[1]));
      if (!proposal) { sendJson(res, 404, { error: 'proposal not found' }); return true; }
      approve = proposal.moves.map((_, i) => i).filter((i) => !body.veto.includes(i));
    }
    const result = await applyProposal(decodeURIComponent(applyMatch[1]), approve);
    if (result.error === 'not-found') { sendJson(res, 404, { error: 'proposal not found' }); return true; }
    if (result.error === 'not-pending') { sendJson(res, 409, { error: 'proposal is not pending', proposal: result.proposal }); return true; }
    sendJson(res, 200, result);
    return true;
  }

  if (pathname === '/api/history' && req.method === 'GET') {
    sendJson(res, 200, { history: await getHistory() });
    return true;
  }

  return false;
}

/* ------------------------------ server ------------------------------ */

const server = createServer(async (req, res) => {
  try {
    // Never run open: without a password hash the only answer is this.
    if (!authConfigured()) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Dashboard not configured: set DASHBOARD_PASSWORD_HASH (and DASHBOARD_API_KEY) and restart.');
      return;
    }

    const url = new URL(req.url, 'http://x');
    const urlPath = decodeURIComponent(url.pathname);

    if (urlPath === '/login' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(LOGIN_PAGE);
      return;
    }
    if (urlPath === '/login' && req.method === 'POST') return await handleLogin(req, res);
    if (urlPath === '/logout' && req.method === 'POST') {
      destroySession(req, res);
      res.writeHead(302, { Location: '/login' });
      return res.end();
    }

    // Everything else — API and static files alike — needs the session
    // cookie or the API key.
    const session = hasSession(req);
    if (!session && !checkApiKey(req)) {
      if (urlPath.startsWith('/api/')) return sendJson(res, 401, { error: 'unauthorized' });
      res.writeHead(302, { Location: '/login' });
      return res.end();
    }

    if (urlPath.startsWith('/api/') && (await handleApi(req, res, url))) return;
    if (await serveStatic(req, res, urlPath)) return;
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end(`Server error: ${err.message}`);
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Master Dashboard running at http://${HOST}:${PORT}`);
});
