import { scoreTask } from '/lib/scoring.js';

/** CaptureForm — add a task with impact/effort/due; live score preview as you type. */
export function CaptureForm() {
  return `
  <form class="capture" id="capture-form">
    <label>Task <input name="title" required placeholder="What needs doing?" /></label>
    <label>Impact (1–5)
      <select name="impact">${options(3)}</select></label>
    <label>Effort (1–5)
      <select name="effort">${options(2)}</select></label>
    <label>Due (optional) <input name="due" type="date" /></label>
    <label>Notes (optional) <input name="notes" placeholder="Anything to remember" /></label>
    <p class="preview">Value score if added now: <strong id="score-preview">—</strong></p>
    <button type="submit">Capture &amp; rank it</button>
  </form>`;
}

export function bindCapture(root, { onAdd }) {
  const form = root.querySelector('#capture-form');
  const preview = root.querySelector('#score-preview');
  const update = () => {
    const fd = new FormData(form);
    preview.textContent = scoreTask({ impact: fd.get('impact'), effort: fd.get('effort'), due: fd.get('due') }).score;
  };
  form.addEventListener('input', update);
  update();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    onAdd({
      title: fd.get('title').trim(),
      impact: Number(fd.get('impact')),
      effort: Number(fd.get('effort')),
      due: fd.get('due') || null,
      notes: fd.get('notes').trim(),
    });
    form.reset();
    update();
  });
}

function options(selected) {
  return [1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === selected ? 'selected' : ''}>${n}</option>`).join('');
}
