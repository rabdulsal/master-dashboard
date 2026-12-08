/**
 * app.js — composition root. Loads state from the API, renders each
 * component into its section, and persists the full state after every
 * mutation. All ranking goes through the shared scoring engine
 * (src/scoring.js, served at /lib/scoring.js).
 */
import { rankTasks, FORMULA_TEXT } from '/lib/scoring.js';
import { HeroCard, bindHero } from '/components/HeroCard.js';
import { RankedQueue, bindQueue } from '/components/RankedQueue.js';
import { Suggestions, bindSuggestions } from '/components/Suggestions.js';
import { CaptureForm, bindCapture } from '/components/CaptureForm.js';
import { LoopList, bindLoops, ThreadsSnapshot } from '/components/LoopList.js';
import { LearningTrack, bindLearning, TrackPicker, bindTrackPicker } from '/components/LearningTrack.js';

let state = await (await fetch('/api/state')).json();
const expanded = new Set(); // view state only; not persisted
let activeTrackId = state.tracks?.[0]?.id; // view state only; not persisted

async function save() {
  await fetch('/api/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state),
  });
}

const id = () => Math.random().toString(36).slice(2, 10);

const actions = {
  async done(taskId) {
    state.tasks = state.tasks.filter((t) => t.id !== taskId);
    await save(); render();
  },
  async promote(suggestionId) {
    const s = state.suggestions.find((x) => x.id === suggestionId);
    if (!s) return;
    s.status = 'promoted';
    state.tasks.push({
      id: id(), detailId: s.id, title: s.title, notes: s.detail || '',
      impact: 4, effort: 2, due: null, createdAt: new Date().toISOString(),
    });
    await save(); render();
  },
  async dismiss(suggestionId) {
    const s = state.suggestions.find((x) => x.id === suggestionId);
    if (s) s.status = 'dismissed';
    await save(); render();
  },
  async approve(suggestionId) {
    const s = state.suggestions.find((x) => x.id === suggestionId);
    if (!s) return;
    s.status = 'approved';
    s.approvedAt = new Date().toISOString();
    await save(); render();
  },
  async pin(taskId) {
    state.tasks.forEach((t) => { t.pinned = t.id === taskId; });
    await save(); render();
  },
  async addTask(task) {
    state.tasks.push({ id: id(), createdAt: new Date().toISOString(), ...task });
    await save(); render();
  },
  async addLoop(title) {
    state.loops.push({ id: id(), title, note: '' });
    await save(); render();
  },
  async removeLoop(loopId) {
    state.loops = state.loops.filter((l) => l.id !== loopId);
    await save(); render();
  },
  async toggleNeed(taskId, index, checked) {
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t || !Array.isArray(t.needs) || !t.needs[index]) return;
    if (typeof t.needs[index] === 'string') t.needs[index] = { text: t.needs[index], done: false };
    t.needs[index].done = checked;
    await save();
  },
  async toggleLearning(itemId, checked) {
    state.learning[itemId] = checked;
    await save(); render();
  },
};

function render() {
  const ranked = rankTasks(state.tasks);
  const [topTask, ...queue] = ranked;
  const topSuggestion = state.suggestions.find((s) => s.status === 'open');

  document.querySelector('#owner-line').textContent =
    `${state.owner.name} · ${state.owner.business} — ${state.owner.tagline}`;
  document.querySelector('#formula').textContent = FORMULA_TEXT;

  const hero = document.querySelector('#hero');
  hero.innerHTML = HeroCard({ topTask, topSuggestion });
  bindHero(hero, { onDone: actions.done, onPromote: actions.promote, onToggleNeed: actions.toggleNeed });

  const sug = document.querySelector('#suggestions');
  sug.innerHTML = Suggestions({ suggestions: state.suggestions });
  bindSuggestions(sug, { onApprove: actions.approve, onPromote: actions.promote, onDismiss: actions.dismiss });

  const q = document.querySelector('#queue');
  q.innerHTML = RankedQueue({ tasks: queue });
  bindQueue(q, { onDone: actions.done, onPin: actions.pin });

  const cap = document.querySelector('#capture');
  cap.innerHTML = CaptureForm();
  bindCapture(cap, { onAdd: actions.addTask });

  const loops = document.querySelector('#loops');
  loops.innerHTML = LoopList({ loops: state.loops });
  bindLoops(loops, { onAdd: actions.addLoop, onRemove: actions.removeLoop });

  document.querySelector('#threads').innerHTML = ThreadsSnapshot({ threads: state.threads });

  const tracks = state.tracks?.length ? state.tracks : (state.learningItems?.length ? [{ id: 'learning-items', title: 'Google business products', note: '', items: state.learningItems }] : []);
  const track = tracks.find((t) => t.id === activeTrackId) || tracks[0];
  const picker = document.querySelector('#track-picker');
  if (picker) {
    picker.innerHTML = TrackPicker({ tracks, activeId: track?.id, progress: state.learning });
    bindTrackPicker(picker, { onPick: (tid) => { activeTrackId = tid; render(); } });
  }
  const learnTitle = document.querySelector('#learning-title');
  if (learnTitle) learnTitle.textContent = track ? `Checklist — ${track.title}` : 'Learning track';
  const learn = document.querySelector('#learning');
  learn.innerHTML = track ? LearningTrack({ track, progress: state.learning }) : '';
  bindLearning(learn, { onToggle: actions.toggleLearning });
  decorateDetails();
}

const esc = (s) => { const d = document.createElement('div'); d.textContent = s ?? ''; return d.innerHTML; };
const withCode = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

// Add the expandable detail (why / steps / cost of skipping) under every row that has one.
function decorateDetails() {
  const details = state.details || {};
  document.querySelectorAll('[data-detail-id]').forEach((row) => {
    const key = row.dataset.detailId;
    const d = details[key];
    if (!d) return;
    const always = row.dataset.detailOpen === 'always';
    const open = always || expanded.has(key);
    row.classList.add('has-detail');
    if (!always) row.classList.toggle('open', open);
    const panel = document.createElement('div');
    panel.className = 'detail';
    panel.hidden = !open;
    panel.innerHTML =
      (d.why ? `<p class="why">${withCode(d.why)}</p>` : '') +
      (d.steps?.length ? `<ul class="steps">${d.steps.map((x) => `<li>${withCode(x)}</li>`).join('')}</ul>` : '') +
      (d.risk ? `<p class="risk">⚠ If skipped: ${withCode(d.risk)}</p>` : '');
    (always ? row.lastElementChild : row).appendChild(panel);
  });
}

// One delegated handler: clicking a row (not its buttons, inputs or links) toggles its detail.
document.addEventListener('click', (e) => {
  if (e.target.closest('button, input, a, select, textarea, label')) return;
  const row = e.target.closest('[data-detail-id].has-detail');
  if (!row || row.dataset.detailOpen === 'always') return;
  const key = row.dataset.detailId;
  const open = !expanded.has(key);
  open ? expanded.add(key) : expanded.delete(key);
  row.classList.toggle('open', open);
  row.querySelector(':scope > .detail').hidden = !open;
});

// Tabs: To-Dos vs Education. View state only; nothing is persisted.
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelector('#tab-todos').hidden = btn.dataset.tab !== 'todos';
    document.querySelector('#tab-education').hidden = btn.dataset.tab !== 'education';
  });
});

render();
