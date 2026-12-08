/** HeroCard — the #1 scored task, or the leading suggestion when nothing is scored yet. */
export function HeroCard({ topTask, topSuggestion, onDone, onPromote }) {
  if (topTask) {
    return `
      <div class="hero" data-detail-id="${topTask.detailId || topTask.id}" data-detail-open="always">
        <div class="score">${topTask.score}</div>
        <div>
          <p class="eyebrow">Your #1 — most valuable move</p>
          <h2>${esc(topTask.title)}</h2>
          <p class="muted">Impact ${topTask.impact} ÷ Effort ${topTask.effort}
            → base ${topTask.base}${topTask.pressure ? ` · deadline pressure +${topTask.pressure}` : ''}
            ${topTask.due ? ` · due ${esc(topTask.due)}` : ''}${topTask.pinned ? ' · pinned by you' : ''}</p>
          ${topTask.notes ? `<p>${esc(topTask.notes)}</p>` : ''}
          ${topTask.needs?.length ? `<details class="needs"><summary>What I need from Jath — tap to open</summary><ul>${topTask.needs.map((n, i) => { const text = typeof n === 'string' ? n : n.text; const done = typeof n === 'string' ? false : !!n.done; return `<li><label><input type="checkbox" data-need="${i}" data-task="${topTask.id}" ${done ? 'checked' : ''}> <span class="${done ? 'need-done' : ''}">${esc(text)}</span></label></li>`; }).join('')}</ul></details>` : ''}
          <button data-action="done" data-id="${topTask.id}">Mark it done</button>
        </div>
      </div>`;
  }
  if (topSuggestion) {
    return `
      <div class="hero" data-detail-id="${topSuggestion.id}" data-detail-open="always">
        <div>
          <p class="eyebrow">Suggested first move — from your notes, not scored yet</p>
          <h2>${esc(topSuggestion.title)}</h2>
          <p class="muted">${esc(topSuggestion.detail || '')}</p>
          <p>Nothing is scored yet — promote this and it becomes your #1 with a value score.</p>
          <button data-action="promote" data-id="${topSuggestion.id}">Make it my #1</button>
        </div>
      </div>`;
  }
  return `<div class="hero"><div><p class="eyebrow">All clear</p><h2>Nothing on the board</h2><p class="muted">Capture a task below and it will be scored and ranked here.</p></div></div>`;
}

export function bindHero(root, { onDone, onPromote, onToggleNeed }) {
  root.querySelector('[data-action="done"]')?.addEventListener('click', (e) => onDone(e.target.dataset.id));
  root.querySelector('[data-action="promote"]')?.addEventListener('click', (e) => onPromote(e.target.dataset.id));
  root.querySelectorAll('[data-need]').forEach((box) => box.addEventListener('change', (e) => {
    e.target.closest('li')?.querySelector('span')?.classList.toggle('need-done', e.target.checked);
    onToggleNeed?.(e.target.dataset.task, Number(e.target.dataset.need), e.target.checked);
  }));
}

function esc(s) { const d = document.createElement('div'); d.textContent = s ?? ''; return d.innerHTML; }
