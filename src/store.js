/**
 * store.js — persistence. v1 is a local JSON file (data/state.json).
 * No database, no accounts, no external calls.
 *
 * State is seeded on first run from data/content.js (the owner-specific
 * content file). After that, data/state.json is the source of truth and
 * content.js is only a seed template — swap content.js to onboard a
 * different owner without touching this file.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedState } from '../data/content.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(root, '..', 'data');
const statePath = path.join(dataDir, 'state.json');
const detailsPath = path.join(dataDir, 'details.json');

export async function loadState() {
  if (!existsSync(statePath)) {
    await mkdir(dataDir, { recursive: true });
    await saveState(structuredClone(seedState));
  }
  const state = JSON.parse(await readFile(statePath, 'utf8'));
  if (migrate(state)) await saveState(state);
  state.details = await readDetails(); // maintained in data/details.json; read fresh each load
  return state;
}

/**
 * Bring an older state.json up to date WITHOUT losing progress:
 *  - older files have a flat `learningItems` list: it becomes the first track
 *  - any track in the seed that the file lacks is appended (new tracks show up
 *    without deleting state.json)
 *  - every item id gets a progress flag
 * Returns true when something changed (caller saves).
 */
function migrate(state) {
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
    for (const item of track.items) {
      if (!(item.id in state.learning)) { state.learning[item.id] = false; changed = true; }
    }
  }
  return changed;
}

async function readDetails() {
  try { return JSON.parse(await readFile(detailsPath, 'utf8')); } catch { return {}; }
}

export async function saveState(state) {
  await mkdir(dataDir, { recursive: true });
  const { details: _details, ...persisted } = state; // details live in details.json, never in state.json
  await writeFile(statePath, JSON.stringify(persisted, null, 2) + '\n', 'utf8');
  return state;
}
