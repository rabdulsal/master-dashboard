/**
 * Suggestions — open decisions with three flat one-tap outcomes, no chains:
 * Approve (decision recorded, item closes), Make it my #1 (becomes the top
 * task), Dismiss (rejected, item closes). Never auto-scored.
 */
export function Suggestions({ suggestions }) {
  const open = suggestions.filter((s) => s.status === 'open');
  if (!open.length) return '';
  return `<div class="panel"><h2>From your notes — open decisions</h2>` + open.map((s) => `
    <div class="row" data-detail-id="${s.id}">
      <div>${esc(s.title)}<div class="small muted">${esc(s.detail || '')}</div></div>
      <span style="display:flex;gap:.5rem">
        <button data-approve="${s.id}">Approve</button>
        <button class="secondary" data-promote="${s.id}">Make it my #1</button>
        <button class="secondary" data-dismiss="${s.id}">Dismiss</button>
      </span>
    </div>`).join('') + `</div>`;
}

export function bindSuggestions(root, { onApprove, onPromote, onDismiss }) {
  root.querySelectorAll('[data-approve]').forEach((b) => b.addEventListener('click', () => onApprove(b.dataset.approve)));
  root.querySelectorAll('[data-promote]').forEach((b) => b.addEventListener('click', () => onPromote(b.dataset.promote)));
  root.querySelectorAll('[data-dismiss]').forEach((b) => b.addEventListener('click', () => onDismiss(b.dataset.dismiss)));
}

function esc(s) { const d = document.createElement('div'); d.textContent = s ?? ''; return d.innerHTML; }
