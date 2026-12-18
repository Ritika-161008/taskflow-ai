export const CATEGORIES = ['College', 'Personal', 'Projects', 'Exams'];
export const PRIORITIES = ['High', 'Medium', 'Low'];
export const STORAGE_KEY = 'taskflow-ai:v1';

export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
export function addDays(date, count) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + count);
  return copy;
}
export function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return dateKey(date) === value ? date : null;
}
export function weekStart(date = new Date()) {
  return addDays(date, -((date.getDay() + 6) % 7));
}
export function isOverdue(task, today = dateKey()) {
  return !task.completed && Boolean(parseDate(task.dueDate)) && task.dueDate < today;
}
export function taskStats(tasks, today = dateKey()) {
  const completed = tasks.filter(t => t.completed).length;
  return { total: tasks.length, pending: tasks.length - completed, completed, overdue: tasks.filter(t => isOverdue(t, today)).length };
}
export function validateTask(task) {
  const errors = {};
  if (!task.title?.trim() || task.title.trim().length > 100) errors.title = 'Enter a title of 1–100 characters.';
  if (!CATEGORIES.includes(task.category)) errors.category = 'Choose a valid category.';
  if (!PRIORITIES.includes(task.priority)) errors.priority = 'Choose a valid priority.';
  if (!parseDate(task.dueDate)) errors.dueDate = 'Choose a valid due date.';
  if (task.studyDate && !parseDate(task.studyDate)) errors.studyDate = 'Choose a valid study date.';
  if (task.studyTime && (!task.studyDate || !/^([01]\d|2[0-3]):[0-5]\d$/.test(task.studyTime))) errors.studyTime = 'Choose a study date and valid time.';
  if ((task.notes || '').length > 1000) errors.notes = 'Keep notes under 1,000 characters.';
  return errors;
}
export function createTask(data, id, now = new Date()) {
  if (Object.keys(validateTask(data)).length) throw new Error('Invalid task');
  return { ...data, title: data.title.trim(), notes: (data.notes || '').trim(), id, completed: false, completedAt: null, createdAt: now.toISOString() };
}
export function updateTask(tasks, id, data) {
  if (Object.keys(validateTask(data)).length) throw new Error('Invalid task');
  return tasks.map(t => t.id === id ? { ...t, ...data, title: data.title.trim(), notes: (data.notes || '').trim() } : t);
}
export function toggleTask(tasks, id, now = new Date()) {
  return tasks.map(t => t.id === id ? { ...t, completed: !t.completed, completedAt: t.completed ? null : now.toISOString() } : t);
}
export function deleteTask(tasks, id) {
  return tasks.filter(t => t.id !== id);
}
export function filterTasks(tasks, { query = '', category = 'All', priority = 'All', status = 'All', sort = 'due' } = {}, today = dateKey()) {
  const q = query.trim().toLowerCase();
  const rank = { High: 0, Medium: 1, Low: 2 };
  return tasks.filter(t => (!q || `${t.title} ${t.notes || ''} ${t.category}`.toLowerCase().includes(q)) &&
    (category === 'All' || t.category === category) && (priority === 'All' || t.priority === priority) &&
    (status === 'All' || (status === 'Completed' && t.completed) || (status === 'Pending' && !t.completed) || (status === 'Overdue' && isOverdue(t, today))))
    .sort((a, b) => {
      if (sort === 'priority') return rank[a.priority] - rank[b.priority] || a.dueDate.localeCompare(b.dueDate);
      if (sort === 'title') return a.title.localeCompare(b.title);
      if (sort === 'newest') return (b.createdAt || '').localeCompare(a.createdAt || '');
      return a.dueDate.localeCompare(b.dueDate) || rank[a.priority] - rank[b.priority];
    });
}
export function weeklyActivity(tasks, date = new Date()) {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i), key = dateKey(day);
    return { date: key, label: day.toLocaleDateString('en', { weekday: 'short' }), count: tasks.filter(t => t.completed && t.completedAt && dateKey(new Date(t.completedAt)) === key).length };
  });
}
export function seedTasks(now = new Date()) {
  const key = offset => dateKey(addDays(now, offset));
  const entries = [
    ['Submit research proposal', 'Projects', 'High', -1, false, -1, '10:00'],
    ['Review calculus problem set', 'College', 'High', 0, false, 0, '14:00'],
    ['Prepare sociology presentation', 'College', 'Medium', 1, false, 1, '11:00'],
    ['Read psychology chapter 4', 'Exams', 'Medium', 2, false, 2, '16:00'],
    ['Update weekly budget', 'Personal', 'Low', 3, false, '', ''],
    ['Outline final project', 'Projects', 'Medium', 5, false, '', ''],
    ['Organize lecture notes', 'College', 'Low', 0, true, '', ''],
    ['Complete practice quiz', 'Exams', 'High', 0, true, '', '']
  ];
  return entries.map(([title, category, priority, due, completed, study, studyTime], i) => ({
    id: `sample-${i}`, title, category, priority, dueDate: key(due), completed,
    completedAt: completed ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - (i === 6 ? 1 : 0), 10).toISOString() : null,
    studyDate: study === '' ? '' : key(study), studyTime, notes: '', createdAt: now.toISOString()
  }));
}
export function loadState(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (Array.isArray(saved.tasks)) return {
        tasks: saved.tasks.filter(t => t && typeof t.id === 'string' && typeof t.title === 'string' && Object.keys(validateTask(t)).length === 0),
        trash: Array.isArray(saved.trash) ? saved.trash.filter(t => t && typeof t.id === 'string' && typeof t.title === 'string' && Object.keys(validateTask(t)).length === 0) : [],
        theme: saved.theme === 'dark' ? 'dark' : 'light', name: typeof saved.name === 'string' && saved.name.trim() ? saved.name.trim().slice(0, 40) : 'Student'
      };
    }
  } catch { /* Start with a usable workspace if storage is unavailable or corrupt. */ }
  return { tasks: seedTasks(), trash: [], theme: 'light', name: 'Student' };
}
export function saveState(storage, state) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}
