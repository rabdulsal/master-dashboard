# Master Dashboard — Local Codebase

A local, runnable version of Rashad's Master Dashboard: wake up, see the
ranked #1 task with its value score, work the queue, capture new tasks,
keep the loop, and check off the learning track.

## Run it

Requires Node 18+ (tested on Node 24). **No `npm install` needed — zero
dependencies.**

```bash
cd ~/workspace/master-dashboard-local
npm start
```

Then open **http://localhost:3001**

For auto-restart while editing: `npm run dev`

Stop it with Ctrl+C.

## How it works

- **Value score** = `(Impact ÷ Effort) × 20 + deadline pressure`
  (overdue/due today +15 · due ≤2 days +10 · due ≤7 days +5). The formula
  is printed on the dashboard and implemented once, in `src/scoring.js`.
- **Suggestions are never auto-scored.** Open decisions sit in a labeled
  "From your notes" section; promoting one creates a scored task
  (impact 4 / effort 2 — edit by re-capturing, for now).
- **Persistence:** every change is saved by the server to
  `data/state.json` (created on first run). No database, no accounts,
  no external calls. Delete `data/state.json` to reset to the seed.

## Project layout

```
server.js              Plain-Node HTTP server + tiny JSON API (GET/PUT /api/state)
src/
  scoring.js           The scoring engine — pure functions, shared by browser & any future client
  store.js             JSON-file persistence; seeds state on first run
data/
  content.js           ★ ALL owner-specific content (see below)
  state.json           Runtime state (generated; the app's source of truth once it exists)
public/
  index.html           Page shell with one mount point per component
  styles.css           All styling
  app.js               Composition root: loads state, renders, wires events, saves
  components/
    HeroCard.js        The #1 card (or leading suggestion when nothing is scored)
    RankedQueue.js     Scored tasks below the #1
    CaptureForm.js     Add a task, with live score preview
    Suggestions.js     Promote / dismiss open decisions
    LoopList.js        "On the loop" list (+ ThreadsSnapshot)
    LearningTrack.js   Checkable curriculum + progress bar, with a pill picker for switching tracks
```

## Learning tracks

The Education tab holds one or more **tracks** (`tracks` in `data/content.js`),
switchable with pills. Each track is `{ id, title, note, items }`; items are
`{ id, module, title, meta, url, starter? }` and progress is one flat
`{ itemId: bool }` map, so ids must be unique across tracks.

Current tracks: **Google business products** and **Data science + security for AI
consulting** (core ≈ 24 hrs · full ≈ 36 hrs; skills, not a certification; hours
marked "(est.)" are estimates).

To add a track, append it to `tracks` in `content.js` and restart. An existing
`data/state.json` is migrated automatically on load (missing tracks are added,
checked items are kept), so you do not need to delete it. Older state files with
the flat `learningItems` list are converted into the first track.

## Swapping the owner content (reuse for a client)

Everything Rashad-specific — his name/business line, the seeded
suggestions, loops, learning track, and thread snapshot — lives in
**`data/content.js` only**. To stand this up for a client like Jath:

1. Rewrite `data/content.js` with their content.
2. Delete `data/state.json` (so it re-seeds).
3. `npm start`.

No component, scoring, server, or styling code changes.

## Known v1 limits (deliberate)

- Single user, no auth — it's a localhost tool.
- The whole state is sent on each save (PUT /api/state); fine at this
  scale, and the first thing to change if it ever becomes a product.
- Thread snapshot is static text from `content.js`, not a live sync.
- Promoted suggestions get default impact/effort (4/2); there is no
  task-edit UI yet.
