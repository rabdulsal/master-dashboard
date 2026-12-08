/** LoopList — "On the loop": things being carried. Add/remove, never scored. */
export function LoopList({ loops }) {
  const items = loops.map((l) => `
    <div class="row" data-detail-id="${l.id}">
      <div>${esc(l.title)}${l.note ? `<div class="small muted">${esc(l.note)}</div>` : ''}</div>
      <button class="secondary" data-remove-loop="${l.id}">Remove</button>
    </div>`).join('');
  return items + `
    <form id="loop-form" style="display:flex;gap:.5rem;margin-top:.75rem">
      <input name="title" required placeholder="Add something to the loop…" style="flex:1;background:#10131a;color:inherit;border:1px solid #2a3038;border-radius:8px;padding:.5rem .7rem" />
      <button type="submit">Add</button>
    </form>`;
}

export function bindLoops(root, { onAdd, onRemove }) {
  root.querySelector('#loop-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = new FormData(e.target).get('title').trim();
    if (title) onAdd(title);
  });
  root.querySelectorAll('[data-remove-loop]').forEach((b) => b.addEventListener('click', () => onRemove(b.dataset.removeLoop)));
}

/** ThreadsSnapshot — static snapshot of active projects (from content.js). */
export function ThreadsSnapshot({ threads }) {
  return threads.map((t) => `
    <div class="row"><div>${esc(t.name)}</div><span class="badge">${esc(t.status)}</span></div>`).join('');
}

function esc(s) { const d = document.createElement('div'); d.textContent = s ?? ''; return d.innerHTML; }
