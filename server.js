/**
 * server.js — plain Node, zero dependencies.
 * Serves the dashboard at http://localhost:3001 and a tiny JSON API:
 *   GET /api/state   -> the whole dashboard state
 *   PUT /api/state   -> replace the state (the client sends the full state
 *                       after every mutation; v1-simple on purpose)
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadState, saveState } from './src/store.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;
// Loopback only by default: this dashboard has no sign-in.
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

// Static routes: / -> public/index.html, plus the component/lib folders.
const STATIC = [
  { prefix: '/components/', dir: path.join(root, 'public', 'components') },
  { prefix: '/lib/', dir: path.join(root, 'src') }, // scoring.js, shared with the browser
  { prefix: '/', dir: path.join(root, 'public') },
];

async function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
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

const server = createServer(async (req, res) => {
  try {
    if (req.url === '/api/state' && req.method === 'GET') {
      const body = JSON.stringify(await loadState()); // load first, so a failure becomes a 500, not a crash
      res.writeHead(200, { 'Content-Type': MIME['.json'] });
      res.end(body);
      return;
    }
    if (req.url === '/api/state' && req.method === 'PUT') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const state = JSON.parse(raw);
      await saveState(state);
      res.writeHead(200, { 'Content-Type': MIME['.json'] });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (await serveStatic(req, res)) return;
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
