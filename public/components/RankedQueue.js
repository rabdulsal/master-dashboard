/** RankedQueue — every scored task except the #1, in rank order. */
export function RankedQueue({ tasks, onDone }) {
  if (!tasks.length) return `<p class="muted">Nothing queued. The #1 sits above; what you capture next lines up here.</p>`;
  return tasks.map((t, i) => `
    <div class="row" data-detail-id="${t.detailId || t.id}">
      <div><strong>#${i + 2}</strong> · ${esc(t.title)}
        <div class="small muted">Impact ${t.impact} ÷ Effort ${t.effort}${t.due ? ` · due ${esc(t.due)}` : ''}</div>
      </div>
      <span style="display:flex;gap:.5rem;align-items:center">
        <span class="badge score">${t.score}</span>
        <button class="secondary" data-pin="${t.id}">Make it my #1</button>
        <button class="secondary" data-done="${t.id}">Done</button>
      </span>
    </div>`).join('');
}

export function bindQueue(root, { onDone, onPin }) {
  root.querySelectorAll('[data-done]').forEach((b) => b.addEventListener('click', () => onDone(b.dataset.done)));
  root.querySelectorAll('[data-pin]').forEach((b) => b.addEventListener('click', () => onPin(b.dataset.pin)));
}

function esc(s) { const d = document.createElement('div'); d.textContent = s ?? ''; return d.innerHTML; }
