/**
 * store.js — persistence. v1 is local JSON files (state.json + details.json).
 * No database, no accounts, no external calls.
 *
 * The data directory comes from the DATA_DIR env var (on Render this is the
 * persistent disk, /var/data); it falls back to the repo's data/ folder for
 * local runs. Both state.json and details.json live there.
 *
 * State is seeded on first run from data/content.js (the owner-specific
 * content file). After that, state.json is the source of truth and
 * content.js is only a seed template — swap content.js to onboard a
 * different owner without touching this file.
 *
 * Row details live separately in details.json. They are read fresh on
 * every load and stripped on every save, so they never enter state.json.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedState } from '../data/content.js';

const root = path.dirname(fileURLToPath(import.meta.url));
export const dataDir = process.env.DATA_DIR || path.join(root, '..', 'data');
const statePath = path.join(dataDir, 'state.json');
const detailsPath = path.join(dataDir, 'details.json');

/** Item type (API vocabulary) -> state collection key. */
export const COLLECTIONS = { task: 'tasks', loop: 'loops', suggestion: 'suggestions' };
const ID_PREFIX = { task: 'task', loop: 'loop', suggestion: 'sug' };

const nowIso = () => new Date().toISOString();

async function loadPersisted() {
  if (!existsSync(statePath)) {
    await mkdir(dataDir, { recursive: true });
    await saveState(structuredClone(seedState));
  }
  const state = JSON.parse(await readFile(statePath, 'utf8'));
  if (migrate(state)) await saveState(state);
  return state;
}

export async function loadState() {
  const state = await loadPersisted();
  state.details = await readDetails(); // maintained in details.json; read fresh each load
  return state;
}

/**
 * Bring an older state.json up to date WITHOUT losing progress:
 *  - any track in the seed that the file lacks is appended (new tracks show up
 *    without deleting state.json)
 *  - every item id gets a progress flag
 *  - (living dashboard) history/archive/proposals lists exist; every task,
 *    loop, and suggestion carries lastTouchedAt and blocks; loops and
 *    suggestions carry impact/effort (defaults 3/2) so the shared scoring
 *    engine can rank them.
 * Migration only ever ADDS fields — unknown keys (e.g. learning-track keys
 * present in one copy but not another) are preserved untouched.
 * A seed with no `tracks` export is valid: it simply contributes no tracks.
 * Returns true when something changed (caller saves).
 */
export function migrate(state) {
  let changed = false;
  if (!state.learning) { state.learning = {}; changed = true; }
  if (!Array.isArray(state.tracks)) { state.tracks = []; changed = true; }
  for (const seed of seedState.tracks ?? []) {
    if (state.tracks.some((t) => t.id === seed.id)) continue;
    const legacy = seed.id === 'google-business' && Array.isArray(state.learningItems);
    state.tracks.push({ ...structuredClone(seed), items: structuredClone(legacy ? state.learningItems : seed.items) });
    changed = true;
  }
  for (const track of state.tracks) {
    for (const item of track.items ?? []) {
      if (!(item.id in state.learning)) { state.learning[item.id] = false; changed = true; }
    }
  }
  // Living-dashboard additions (design §3/§5).
  if (!Array.isArray(state.history)) { state.history = []; changed = true; }
  if (!Array.isArray(state.archive)) { state.archive = []; changed = true; }
  if (!Array.isArray(state.proposals)) { state.proposals = []; changed = true; }
  const now = nowIso();
  for (const key of ['tasks', 'loops', 'suggestions']) {
    if (!Array.isArray(state[key])) continue;
    for (const item of state[key]) {
      if (!item.lastTouchedAt) { item.lastTouchedAt = item.createdAt || item.approvedAt || now; changed = true; }
      if (!Array.isArray(item.blocks)) { item.blocks = []; changed = true; }
      if (key !== 'tasks') {
        if (typeof item.impact !== 'number') { item.impact = 3; changed = true; }
        if (typeof item.effort !== 'number') { item.effort = 2; changed = true; }
      }
    }
  }
  return changed;
}

export async function readDetails() {
  try { return JSON.parse(await readFile(detailsPath, 'utf8')); } catch { return {}; }
}

export async function writeDetails(details) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(detailsPath, JSON.stringify(details, null, 2) + '\n', 'utf8');
}

/** Merge a {why, steps, risk} dropdown into details.json (null removes it). */
export async function mergeDetail(id, detail) {
  const details = await readDetails();
  if (detail === null) delete details[id];
  else details[id] = { ...(details[id] || {}), ...detail };
  await writeDetails(details);
  return details[id];
}

export async function saveState(state) {
  await mkdir(dataDir, { recursive: true });
  const { details, ...persisted } = state; // details live in details.json, never in state.json
  await writeFile(statePath, JSON.stringify(persisted, null, 2) + '\n', 'utf8');
  // A PUT carries the same shape GET returns, details included: persist
  // them too, so a full-state save (or a seed) never drops the dropdowns.
  if (details && typeof details === 'object' && !Array.isArray(details)) await writeDetails(details);
  return state;
}

/* ------------------------------------------------------------------ */
/* Item-level operations (design §3). Each mutation bumps the item's   */
/* lastTouchedAt — that timestamp is what the decay rules read.        */
/* ------------------------------------------------------------------ */

export function findItem(state, id) {
  for (const [type, key] of Object.entries(COLLECTIONS)) {
    const item = (state[key] || []).find((i) => i.id === id);
    if (item) return { type, key, item };
  }
  return null;
}

async function mutate(fn) {
  const state = await loadPersisted();
  const result = fn(state);
  await saveState(state);
  return result;
}

function uniqueId(state, type, title) {
  const prefix = ID_PREFIX[type];
  const slug = String(title || '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  const base = slug ? `${prefix}-${slug}` : `${prefix}-${Date.now().toString(36)}`;
  let candidate = base;
  for (let n = 2; findItem(state, candidate); n++) candidate = `${base}-${n}`;
  return candidate;
}

export async function createItem(type, fields = {}) {
  const key = COLLECTIONS[type];
  return mutate((state) => {
    if (!Array.isArray(state[key])) state[key] = [];
    const now = nowIso();
    const item = { ...fields };
    delete item.detail; // a dropdown object never enters state.json; the route merges it into details.json
    item.id = uniqueId(state, type, fields.title);
    item.createdAt = item.createdAt || now;
    if (type !== 'task') {
      if (typeof item.impact !== 'number') item.impact = 3;
      if (typeof item.effort !== 'number') item.effort = 2;
    }
    if (!Array.isArray(item.blocks)) item.blocks = [];
    item.lastTouchedAt = now;
    state[key].push(item);
    return item;
  });
}

const PATCHABLE = ['title', 'notes', 'note', 'impact', 'effort', 'due', 'blocks', 'status', 'pinned', 'needs'];

/**
 * Patch one item by id. `detail` is special: an object merges into
 * details.json (handled by the caller via mergeDetail), a string sets the
 * item's own `detail` text field (suggestions carry one), null clears the
 * details.json entry. Server-managed fields (id, createdAt, lastTouchedAt)
 * cannot be patched; lastTouchedAt is always bumped to now.
 * Returns { type, item, detailAction } or null when the id is unknown.
 */
export async function updateItem(id, patch = {}) {
  return mutate((state) => {
    const found = findItem(state, id);
    if (!found) return null;
    const { item } = found;
    let detailAction;
    for (const field of PATCHABLE) {
      if (field in patch) item[field] = patch[field];
    }
    if ('detail' in patch) {
      if (patch.detail === null || (typeof patch.detail === 'object' && !Array.isArray(patch.detail))) {
        detailAction = patch.detail; // object to merge, or null to remove — details.json side
      } else if (typeof patch.detail === 'string') {
        item.detail = patch.detail;
      }
    }
    item.lastTouchedAt = nowIso();
    return { type: found.type, item, detailAction };
  });
}

export async function completeItem(id) {
  return mutate((state) => {
    const found = findItem(state, id);
    if (!found) return null;
    const now = nowIso();
    found.item.status = 'done';
    found.item.completedAt = now;
    found.item.lastTouchedAt = now;
    return { type: found.type, item: found.item };
  });
}

/* ------------------------------------------------------------------ */
/* Proposals + history (design §4).                                    */
/* ------------------------------------------------------------------ */

export async function listProposals() {
  const state = await loadPersisted();
  return state.proposals;
}

export async function getHistory() {
  const state = await loadPersisted();
  return state.history;
}

/** Submitting a new proposal expires the previous pending one (§4). */
export async function createProposal(moves) {
  return mutate((state) => {
    const now = nowIso();
    for (const p of state.proposals) if (p.status === 'pending') p.status = 'expired';
    const base = `proposal-${now.slice(0, 10)}`;
    let id = base;
    for (let n = 2; state.proposals.some((p) => p.id === id); n++) id = `${base}-${n}`;
    const proposal = { id, createdAt: now, status: 'pending', moves };
    state.proposals.push(proposal);
    return proposal;
  });
}

/**
 * Apply a pending proposal. `approve` is a list of move indexes to apply
 * (null = apply all); every other move is recorded as vetoed. Each applied
 * move writes its field changes, bumps the item's lastTouchedAt, and
 * appends one history line per field: date, item, field, old -> new,
 * reason, proposal id.
 */
export async function applyProposal(id, approve = null) {
  return mutate((state) => {
    const proposal = state.proposals.find((p) => p.id === id);
    if (!proposal) return { error: 'not-found' };
    if (proposal.status !== 'pending') return { error: 'not-pending', proposal };
    const now = nowIso();
    let applied = 0;
    proposal.moves.forEach((move, i) => {
      if (approve && !approve.includes(i)) { move.vetoed = true; return; }
      move.applied = true;
      applied++;
      const found = findItem(state, move.itemId);
      if (!found) { move.applyError = 'item-not-found'; return; }
      for (const [field, pair] of Object.entries(move.change || {})) {
        const to = Array.isArray(pair) ? pair[1] : pair;
        const from = found.item[field];
        found.item[field] = to;
        state.history.push({
          at: now, itemId: move.itemId, field,
          from: from ?? null, to: to ?? null,
          reason: move.reason || '', proposalId: proposal.id,
        });
      }
      if (found.item.status === 'done' && !found.item.completedAt) found.item.completedAt = now;
      found.item.lastTouchedAt = now;
    });
    proposal.status = applied > 0 ? 'approved' : 'vetoed';
    if (applied > 0) proposal.appliedAt = now;
    return { proposal };
  });
}
