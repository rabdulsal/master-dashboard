/**
 * LearningTrack — checkable curriculum for ONE track, plus a pill picker to switch tracks.
 * Starters first (seeded in that order). Progress is a flat { itemId: bool } map shared by all tracks.
 */
export function TrackPicker({ tracks, activeId, progress }) {
  return tracks.map((t) => {
    const done = t.items.filter((i) => progress[i.id]).length;
    return `<button class="pill ${t.id === activeId ? 'active' : ''}" data-track="${esc(t.id)}">${esc(t.title)} <span class="count">${done}/${t.items.length}</span></button>`;
  }).join('');
}

export function bindTrackPicker(root, { onPick }) {
  root.querySelectorAll('[data-track]').forEach((b) => b.addEventListener('click', () => onPick(b.dataset.track)));
}

export function LearningTrack({ track, progress }) {
  const items = track.items;
  const done = items.filter((i) => progress[i.id]).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const list = items.map((i) => `
    <div class="learn-item ${progress[i.id] ? 'done' : ''}">
      <input type="checkbox" data-learn="${i.id}" ${progress[i.id] ? 'checked' : ''} />
      <div>
        <span class="learn-title">${i.url ? `<a href="${i.url}" target="_blank" rel="noreferrer">${esc(i.title)}</a>` : esc(i.title)}</span>
        <div class="small muted">${esc(i.module)} · ${esc(i.meta)} ${i.starter ? '· <span class="badge starter">Start here</span>' : ''}</div>
      </div>
    </div>`).join('');
  return `
    <p class="muted">${done} of ${items.length} checked off · ${esc(track.note || '')}</p>
    <div class="progressbar"><div style="width:${pct}%"></div></div>
    ${list}`;
}

export function bindLearning(root, { onToggle }) {
  root.querySelectorAll('[data-learn]').forEach((c) => c.addEventListener('change', () => onToggle(c.dataset.learn, c.checked)));
}

function esc(s) { const d = document.createElement('div'); d.textContent = s ?? ''; return d.innerHTML; }
