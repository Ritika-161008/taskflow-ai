import test from 'node:test';
import assert from 'node:assert/strict';
import { dateKey, addDays, parseDate, weekStart, isOverdue, taskStats, validateTask, filterTasks, weeklyActivity, seedTasks, loadState, saveState, STORAGE_KEY, createTask, updateTask, toggleTask, deleteTask } from '../core.js';

const today = '2026-12-19';
const base = { title: 'Read chapter', category: 'College', priority: 'High', dueDate: today, studyDate: '', studyTime: '', notes: '' };
const task = (id, overrides = {}) => ({ ...base, id, completed: false, completedAt: null, ...overrides });
function memoryStorage() {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
}
test('local date helpers handle boundaries and reject impossible dates', () => {
  assert.equal(dateKey(addDays(parseDate('2026-12-31'), 1)), '2027-01-01');
  assert.equal(parseDate('2026-02-30'), null);
  assert.equal(parseDate('not a date'), null);
  assert.equal(dateKey(weekStart(parseDate(today))), '2026-12-14');
});
test('overdue excludes completed tasks and tasks due today', () => {
  const tasks = [task('1'), task('2', { dueDate: '2026-12-18' }), task('3', { dueDate: '2026-12-18', completed: true })];
  assert.equal(isOverdue(tasks[0], today), false);
  assert.deepEqual(taskStats(tasks, today), { total: 3, pending: 2, completed: 1, overdue: 1 });
});
test('validation rejects invalid titles, dates, categories, priorities and schedules', () => {
  assert.deepEqual(validateTask(base), {});
  const errors = validateTask({ title: ' ', category: 'Other', priority: 'Urgent', dueDate: '2026-02-30', studyTime: '25:00', notes: 'x'.repeat(1001) });
  for (const key of ['title', 'category', 'priority', 'dueDate', 'studyTime', 'notes']) assert.ok(errors[key]);
  assert.ok(validateTask({ ...base, studyDate: 'invalid' }).studyDate);
  assert.ok(validateTask({ ...base, title: 'x'.repeat(101) }).title);
});
test('create, edit, complete, reopen and delete tasks', () => {
  const now = new Date('2026-12-19T12:00:00Z');
  const created = createTask({ ...base, title: '  Read chapter  ' }, 'a', now);
  assert.equal(created.title, 'Read chapter');
  assert.throws(() => createTask({ ...base, title: '' }, 'bad'));
  let tasks = updateTask([created], 'a', { ...base, title: 'Read chapter 2' });
  assert.equal(tasks[0].title, 'Read chapter 2');
  tasks = toggleTask(tasks, 'a', now);
  assert.equal(tasks[0].completed, true);
  assert.equal(tasks[0].completedAt, now.toISOString());
  tasks = toggleTask(tasks, 'a', now);
  assert.equal(tasks[0].completedAt, null);
  assert.deepEqual(deleteTask(tasks, 'a'), []);
});
test('search, category, priority, status and sorting compose', () => {
  const tasks = [task('1', { title: 'Alpha', dueDate: '2026-12-18' }), task('2', { title: 'Beta', category: 'Projects', priority: 'Low' }), task('3', { title: 'Gamma', completed: true, notes: 'Alpha notes' })];
  assert.deepEqual(filterTasks(tasks, { query: 'alpha' }, today).map(t => t.id), ['1', '3']);
  assert.deepEqual(filterTasks(tasks, { category: 'Projects', priority: 'Low' }, today).map(t => t.id), ['2']);
  assert.deepEqual(filterTasks(tasks, { status: 'Overdue' }, today).map(t => t.id), ['1']);
  assert.deepEqual(filterTasks(tasks, { status: 'Completed' }, today).map(t => t.id), ['3']);
  assert.deepEqual(filterTasks(tasks, { sort: 'title' }, today).map(t => t.id), ['1', '2', '3']);
  assert.equal(tasks.length, 3);
});
test('weekly activity counts only currently completed tasks in the selected week', () => {
  const day = parseDate(today);
  const tasks = [task('1', { completed: true, completedAt: new Date(2026, 11, 19, 10).toISOString() }), task('2', { completed: true, completedAt: new Date(2026, 11, 12, 10).toISOString() }), task('3')];
  const activity = weeklyActivity(tasks, day);
  assert.equal(activity.length, 7);
  assert.equal(activity.reduce((sum, d) => sum + d.count, 0), 1);
  assert.equal(activity[5].count, 1);
});
test('storage round trip preserves empty workspaces and preferences', () => {
  const storage = memoryStorage();
  assert.equal(loadState(storage).tasks.length, 8);
  const state = { tasks: [], trash: [], theme: 'dark', name: 'Alex' };
  assert.equal(saveState(storage, state), true);
  assert.deepEqual(loadState(storage), state);
  storage.setItem(STORAGE_KEY, '{broken');
  assert.equal(loadState(storage).tasks.length, 8);
  assert.equal(saveState(null, state), false);
  assert.equal(loadState(null).theme, 'light');
});
test('sample tasks are valid and use relative dates', () => {
  const tasks = seedTasks(parseDate(today));
  assert.equal(taskStats(tasks, today).overdue, 1);
  for (const t of tasks) assert.deepEqual(validateTask(t), {});
});
