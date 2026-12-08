/**
 * scoring.js — the value-score engine. Pure functions, no I/O, no UI.
 *
 * This module is deliberately shared: server, browser, and any future
 * client version of this dashboard can all import the same ranking logic.
 *
 * Formula (shown on the dashboard itself):
 *   score = round( (impact / effort) * 20 + deadlinePressure )
 *
 *   impact, effort   1..5, chosen by the user when a task is captured
 *   deadlinePressure 0 / 5 / 10 / 15 depending on the due date:
 *                      overdue or due today -> 15
 *                      due within 2 days    -> 10
 *                      due within 7 days    -> 5
 *                      otherwise / no date  -> 0
 */

export const FORMULA_TEXT =
  'Value score = (Impact ÷ Effort) × 20 + deadline pressure (overdue/today +15 · ≤2 days +10 · ≤7 days +5)';

export function deadlinePressure(due, now = new Date()) {
  if (!due) return 0;
  const dueDate = new Date(`${due}T23:59:59`);
  if (Number.isNaN(dueDate.getTime())) return 0;
  const days = (dueDate - now) / 86_400_000;
  if (days <= 0) return 15;
  if (days <= 2) return 10;
  if (days <= 7) return 5;
  return 0;
}

export function scoreTask(task, now = new Date()) {
  const impact = clamp(task.impact, 1, 5);
  const effort = clamp(task.effort, 1, 5);
  const base = (impact / effort) * 20;
  const pressure = deadlinePressure(task.due, now);
  return {
    score: Math.round(base + pressure),
    base: Math.round(base),
    pressure,
    impact,
    effort,
  };
}

/**
 * Returns a new array: a task the user pinned with "Make it my #1" first
 * (the pin is an explicit override, not part of the score), then highest
 * score first, oldest first on ties.
 */
export function rankTasks(tasks, now = new Date()) {
  return tasks
    .map((task) => ({ ...task, ...scoreTask(task, now) }))
    .sort((a, b) =>
      Number(b.pinned === true) - Number(a.pinned === true) ||
      b.score - a.score ||
      new Date(a.createdAt) - new Date(b.createdAt));
}

function clamp(value, min, max) {
  const n = Number(value);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}
