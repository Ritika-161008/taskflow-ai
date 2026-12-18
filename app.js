import { CATEGORIES, PRIORITIES, dateKey, addDays, parseDate, weekStart, isOverdue, taskStats, validateTask, filterTasks, weeklyActivity, loadState, saveState, createTask, updateTask, toggleTask, deleteTask } from './core.js';
import { icon } from './icons.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#task-dialog');
const confirmDialog = document.querySelector('#confirm-dialog');
let storage;
try { storage = window.localStorage; } catch { storage = null; }
const state = loadState(storage);
let page = 'Overview', drawer = false, selectedDay = dateKey(), plannerWeek = weekStart(), editingId = null;
let filters = { query: '', category: 'All', priority: 'All', status: 'All', sort: 'due' };
let toastTimer;
const nav = [['Overview', 'grid'], ['My Tasks', 'tasks'], ['Study Planner', 'calendar'], ['Analytics', 'chart']];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const btnIcon = (name, label, action, extra = '') => `<button type="button" class="icon-button" aria-label="${esc(label)}" title="${esc(label)}" data-action="${action}" ${extra}>${icon(name, 19)}</button>`;
const options = (items, selected) => items.map(x => `<option value="${esc(x)}" ${x === selected ? 'selected' : ''}>${esc(x)}</option>`).join('');
function persist() {
  const ok = saveState(storage, state);
  if (!ok) toast('Storage unavailable. Changes may not survive a refresh.');
  return ok;
}
function toast(message) {
  const el = document.querySelector('#toast');
  el.textContent = message; el.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 3200);
}
function notify(message) { if (persist()) toast(message); }
function formatDate(key, opts = { month: 'short', day: 'numeric' }) {
  return parseDate(key)?.toLocaleDateString('en', opts) || '—';
}
function dueLabel(task) {
  if (task.completed) return 'Completed';
  if (isOverdue(task)) return `Overdue · ${formatDate(task.dueDate)}`;
  if (task.dueDate === dateKey()) return 'Today';
  if (task.dueDate === dateKey(addDays(new Date(), 1))) return 'Tomorrow';
  return formatDate(task.dueDate);
}
function initials(name) { return name.trim().split(/\s+/).slice(0, 2).map(x => x[0].toUpperCase()).join(''); }
function navButton(label, glyph) {
  return `<button type="button" class="nav-item ${page === label ? 'active' : ''}" data-action="navigate" data-page="${label}" ${page === label ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span></button>`;
}
function shell() {
  document.documentElement.dataset.theme = state.theme;
  app.innerHTML = `
    <div class="app-shell">
      <div class="scrim ${drawer ? 'show' : ''}" data-action="close-drawer"></div>
      <aside class="sidebar ${drawer ? 'open' : ''}">
        <div class="brand"><img src="assets/mark.svg" alt="" width="42" height="42"><div><strong>TaskFlow <span>AI</span></strong><small>Student workspace</small></div>${btnIcon('close', 'Close navigation', 'close-drawer', 'data-mobile-close')}</div>
        <div class="nav-label">WORKSPACE</div>
        <nav aria-label="Workspace navigation">${nav.map(([n, i]) => navButton(n, i)).join('')}</nav>
        <div class="sidebar-bottom">
          <div class="sidebar-progress">
            <div class="progress-icon">${icon('target', 19)}</div>
            <div class="progress-title">Your progress</div>
            <div class="progress-track"><span style="width:${completion()}%"></span></div>
            <div class="progress-caption">${completion()}% of tasks completed</div>
          </div>
          <div class="sidebar-divider"></div>
          ${navButton('Settings', 'settings')}
        </div>
      </aside>
      <div class="main-wrap">
        <header class="topbar">
          <div class="breadcrumbs">${btnIcon('menu', 'Open navigation', 'open-drawer', 'data-menu')}<span class="crumb-root">Workspace</span>${icon('chevron', 15)}<strong>${page}</strong></div>
          <div class="top-actions">
            ${btnIcon(state.theme === 'light' ? 'moon' : 'sun', `Switch to ${state.theme === 'light' ? 'dark' : 'light'} mode`, 'theme')}
            <span class="top-divider"></span>
            <button class="profile" data-action="navigate" data-page="Settings" aria-label="Open profile settings"><span class="avatar">${esc(initials(state.name))}</span><span class="profile-name">${esc(state.name)}<small>Student</small></span>${icon('down', 15)}</button>
          </div>
        </header>
        <main id="main-content" class="content"></main>
      </div>
    </div>`;
  renderPage();
}
function completion() {
  return state.tasks.length ? Math.round(state.tasks.filter(t => t.completed).length / state.tasks.length * 100) : 0;
}
function statCards() {
  const s = taskStats(state.tasks);
  return `<section class="stats" aria-label="Task summary">${[
    ['Total tasks', s.total, 'tasks', 'purple', 'All your tasks', 'All'],
    ['Pending', s.pending, 'clock', 'amber', 'Awaiting completion', 'Pending'],
    ['Completed', s.completed, 'circleCheck', 'green', 'Successfully finished', 'Completed'],
    ['Overdue', s.overdue, 'alert', 'rose', 'Past their due date', 'Overdue']
  ].map(([label, count, glyph, color, caption, status]) => `<button class="stat-card" data-action="stat" data-status="${status}">
    <span class="stat-icon ${color}">${icon(glyph, 22)}</span><span class="stat-value">${count}</span>
    <span class="stat-label">${label}</span><span class="stat-caption">${caption}</span>
  </button>`).join('')}</section>`;
}
function taskRow(t, full = false) {
  const overdue = isOverdue(t);
  return `<div class="task-row ${t.completed ? 'is-complete' : ''}">
    <button class="check-task ${t.completed ? 'checked' : ''}" data-action="toggle" data-id="${esc(t.id)}" aria-label="${t.completed ? 'Mark pending' : 'Complete'}: ${esc(t.title)}" aria-pressed="${t.completed}">${t.completed ? icon('check', 15) : ''}</button>
    <div class="task-info"><strong>${esc(t.title)}</strong><div class="task-meta"><span class="category ${t.category.toLowerCase()}">${esc(t.category)}</span><span class="priority ${t.priority.toLowerCase()}"><i></i>${esc(t.priority)}</span></div></div>
    <span class="due ${overdue ? 'late' : ''}">${icon('calendar', 15)}<span>${esc(dueLabel(t))}</span></span>
    <div class="row-actions">${btnIcon('edit', `Edit ${t.title}`, 'edit', `data-id="${esc(t.id)}"`)}${full ? btnIcon('trash', `Delete ${t.title}`, 'delete', `data-id="${esc(t.id)}"`) : ''}</div>
  </div>`;
}
function empty(message, action = true) {
  return `<div class="empty">${icon('tasks', 28)}<strong>${esc(message)}</strong>${action ? '<button class="button secondary" data-action="add">Add a task</button>' : ''}</div>`;
}
function donut() {
  const s = taskStats(state.tasks), pct = completion();
  return `<div class="donut-wrap"><div class="donut" style="--pct:${pct}%" role="img" aria-label="${pct}% of tasks completed"><div><strong>${pct}%</strong><span>Complete</span></div></div></div>
  <div class="legend"><div><span><i class="legend-dot done"></i>Completed</span><strong>${s.completed}</strong></div><div><span><i class="legend-dot pending"></i>Pending</span><strong>${s.pending}</strong></div></div>`;
}
function bars() {
  const days = weeklyActivity(state.tasks), max = Math.max(1, ...days.map(d => d.count));
  return `<div class="bars" role="img" aria-label="Tasks completed this week: ${days.map(d => `${d.label} ${d.count}`).join(', ')}">${days.map(d => `<div class="bar-col"><div class="bar-track"><span class="${d.date === dateKey() ? 'today-bar' : ''}" style="height:${d.count / max * 100}%"></span></div><small>${d.label.slice(0, 1)}</small></div>`).join('')}</div>`;
}
function overview() {
  const tasks = filterTasks(state.tasks).sort((a, b) => Number(a.completed) - Number(b.completed)).slice(0, 5);
  return `<section class="hero">
    <div class="hero-copy"><div class="eyebrow">${icon('spark', 15)} STUDENT DASHBOARD</div>
      <h1>Welcome back, ${esc(state.name)}.</h1>
      <p>Plan your study day and keep every deadline in sight.</p>
      <button class="button primary" data-action="add">${icon('plus', 18)} Add a task</button>
    </div><img class="hero-art" src="assets/study-illustration.svg" alt="">
  </section>
  ${statCards()}
  <div class="dashboard-grid">
    <section class="panel task-panel"><div class="panel-heading"><div><h2>Task list</h2><p>Your next deadlines at a glance</p></div>
      <button class="text-link" data-action="navigate" data-page="My Tasks">View all ${icon('arrow', 16)}</button></div>
      <div class="task-list">${tasks.length ? tasks.map(t => taskRow(t)).join('') : empty('No tasks yet')}</div>
    </section>
    <section class="panel productivity"><div class="panel-heading"><div><h2>Productivity</h2><p>Task completion overview</p></div><span class="panel-icon">${icon('chart', 19)}</span></div>
      ${donut()}<div class="mini-week"><div><strong>Weekly activity</strong><span>Completed tasks</span></div>${bars()}</div>
    </section>
  </div>`;
}
function pageHeading(title, description, action = true) {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${description}</p></div>${action ? `<button class="button primary" data-action="add">${icon('plus', 18)} Add a task</button>` : ''}</div>`;
}
function selectFilter(key, label, values) {
  return `<label class="filter-select"><span>${label}</span><select data-filter="${key}">${options(values, filters[key])}</select></label>`;
}
function tasksPage() {
  return `${pageHeading('My Tasks', 'Manage your assignments, plans and deadlines.')}
    <section class="panel full-tasks"><div class="filter-bar">
      <label class="search-box">${icon('search', 19)}<input type="search" data-filter="query" placeholder="Search tasks..." value="${esc(filters.query)}" aria-label="Search tasks"></label>
      ${selectFilter('category', 'Category', ['All', ...CATEGORIES])}
      ${selectFilter('priority', 'Priority', ['All', ...PRIORITIES])}
      ${selectFilter('status', 'Status', ['All', 'Pending', 'Completed', 'Overdue'])}
      <label class="filter-select"><span>Sort</span><select data-filter="sort">${[['due', 'Due date'], ['priority', 'Priority'], ['title', 'Title'], ['newest', 'Newest']].map(([v, l]) => `<option value="${v}" ${filters.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div><div id="filtered-list"></div></section>`;
}
function renderFiltered() {
  const target = document.querySelector('#filtered-list');
  if (!target) return;
  const tasks = filterTasks(state.tasks, filters);
  target.innerHTML = `<div class="results-heading">${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}
    <button class="text-link" data-action="reset-filters">Clear filters</button></div>
    <div class="task-list">${tasks.length ? tasks.map(t => taskRow(t, true)).join('') : empty(state.tasks.length ? 'No tasks match your filters' : 'No tasks yet', !state.tasks.length)}</div>`;
}
function planner() {
  const days = Array.from({ length: 7 }, (_, i) => addDays(plannerWeek, i));
  const tasks = filterTasks(state.tasks.filter(t => t.studyDate === selectedDay)).sort((a, b) => (a.studyTime || '99:99').localeCompare(b.studyTime || '99:99'));
  return `${pageHeading('Study Planner', 'Schedule focused study sessions for the week.')}
    <section class="panel planner-panel"><div class="panel-heading"><div><h2>Weekly schedule</h2><p>${formatDate(dateKey(days[0]))} – ${formatDate(dateKey(days[6]), { month: 'short', day: 'numeric', year: 'numeric' })}</p></div>
    <div class="week-actions">${btnIcon('left', 'Previous week', 'prev-week')}${btnIcon('chevron', 'Next week', 'next-week')}</div></div>
    <div class="day-strip">${days.map(d => { const key = dateKey(d); return `<button class="day ${key === selectedDay ? 'selected' : ''}" data-action="select-day" data-date="${key}" aria-pressed="${key === selectedDay}"><span>${d.toLocaleDateString('en', { weekday: 'short' })}</span><strong>${d.getDate()}</strong><i class="${state.tasks.some(t => t.studyDate === key) ? 'has-session' : ''}"></i></button>`; }).join('')}</div>
    <div class="schedule-heading"><h2>${formatDate(selectedDay, { weekday: 'long', month: 'short', day: 'numeric' })}</h2><button class="text-link" data-action="add-session">${icon('plus', 16)} Schedule a task</button></div>
    <div class="task-list">${tasks.length ? tasks.map(t => `<div class="session-time">${icon('clock', 15)} ${esc(t.studyTime || 'Any time')}</div>${taskRow(t, true)}`).join('') : empty('No study sessions scheduled for this day', false)}</div></section>`;
}
function analytics() {
  const counts = CATEGORIES.map(c => [c, state.tasks.filter(t => t.category === c).length]);
  const max = Math.max(1, ...counts.map(([, n]) => n));
  return `${pageHeading('Analytics', 'Review your progress and study activity.', false)}${statCards()}
    <div class="analytics-grid"><section class="panel productivity"><div class="panel-heading"><div><h2>Completion rate</h2><p>Across all tasks</p></div></div>${donut()}</section>
    <section class="panel analytics-week"><div class="panel-heading"><div><h2>Weekly activity</h2><p>Tasks completed this week</p></div></div>${bars()}</section>
    <section class="panel category-chart"><div class="panel-heading"><div><h2>Tasks by category</h2><p>Distribution of your workspace</p></div></div>
    ${counts.map(([c, n]) => `<div class="category-line"><span>${c}</span><div class="progress-track"><span style="width:${n / max * 100}%"></span></div><strong>${n}</strong></div>`).join('')}</section></div>`;
}
function settings() {
  return `${pageHeading('Settings', 'Personalize your student workspace.', false)}
    <section class="panel settings-panel"><h2>Student profile</h2><p>Update the name shown in your workspace.</p>
      <form id="profile-form"><label class="field">Display name<input name="name" required maxlength="40" value="${esc(state.name)}"></label><button class="button primary" type="submit">Save profile</button></form>
    </section>
    <section class="panel settings-panel"><h2>Appearance</h2><p>Choose your workspace color mode.</p>
    <div class="theme-options">${['light', 'dark'].map(t => `<button class="button ${state.theme === t ? 'primary' : 'secondary'}" data-action="set-theme" data-theme="${t}" aria-pressed="${state.theme === t}">${icon(t === 'light' ? 'sun' : 'moon', 17)} ${t === 'light' ? 'Light' : 'Dark'}</button>`).join('')}</div></section>
    <section class="panel settings-panel"><h2>Workspace data</h2><p>Tasks and preferences are stored in this browser.</p>
    <button class="button danger" data-action="clear">Delete all tasks</button></section>
    <section class="panel settings-panel"><h2>Recently deleted</h2><p>Restore tasks removed from your workspace.</p>
    ${state.trash.length ? state.trash.map(t => `<div class="trash-row"><span>${esc(t.title)}</span><button class="text-link" data-action="restore" data-id="${esc(t.id)}">Restore</button></div>`).join('') : '<p class="trash-empty">No deleted tasks.</p>'}</section>`;
}
function renderPage() {
  const main = document.querySelector('#main-content');
  if (!main) return;
  main.innerHTML = ({ Overview: overview, 'My Tasks': tasksPage, 'Study Planner': planner, Analytics: analytics, Settings: settings }[page])();
  if (page === 'My Tasks') renderFiltered();
}
function navigate(destination) {
  if (![...nav.map(n => n[0]), 'Settings'].includes(destination)) return;
  page = destination; drawer = false; shell(); window.scrollTo(0, 0);
}
function openTask(id = null, studyDate = '') {
  editingId = id;
  const t = state.tasks.find(x => x.id === id) || { title: '', category: 'College', priority: 'Medium', dueDate: studyDate || dateKey(), studyDate, studyTime: '', notes: '', completed: false };
  dialog.innerHTML = `<form id="task-form" novalidate><div class="dialog-heading"><div><h2 id="dialog-title">${id ? 'Edit task' : 'Add a task'}</h2><p>${id ? 'Update your task details.' : 'Add a deadline or plan a study session.'}</p></div>${btnIcon('close', 'Close dialog', 'close-task')}</div>
    <label class="field">Task title<input name="title" required maxlength="100" placeholder="e.g. Review lecture notes" value="${esc(t.title)}"></label>
    <div class="field-grid"><label class="field">Category<select name="category">${options(CATEGORIES, t.category)}</select></label>
    <label class="field">Priority<select name="priority">${options(PRIORITIES, t.priority)}</select></label></div>
    <label class="field">Due date<input type="date" name="dueDate" required value="${esc(t.dueDate)}"></label>
    <div class="field-grid"><label class="field">Study date <small>Optional</small><input type="date" name="studyDate" value="${esc(t.studyDate)}"></label>
    <label class="field">Study time <small>Optional</small><input type="time" name="studyTime" value="${esc(t.studyTime)}"></label></div>
    <label class="field">Notes <small>Optional</small><textarea name="notes" maxlength="1000" rows="3" placeholder="Add details...">${esc(t.notes)}</textarea></label>
    <div class="form-error" role="alert"></div><div class="dialog-footer"><button type="button" class="button secondary" data-action="close-task">Cancel</button><button type="submit" class="button primary">${id ? 'Save changes' : 'Create task'}</button></div></form>`;
  dialog.showModal(); dialog.querySelector('[name="title"]').focus();
}
function confirmAction(title, description, callback) {
  confirmDialog.innerHTML = `<div class="dialog-heading"><h2 id="confirm-title">${esc(title)}</h2></div><p>${esc(description)}</p>
    <div class="dialog-footer"><button class="button secondary" data-action="cancel-confirm">Cancel</button><button class="button danger" data-action="accept-confirm">Delete</button></div>`;
  confirmDialog._callback = callback; confirmDialog.showModal();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]'); if (!b) return;
  const action = b.dataset.action, id = b.dataset.id;
  if (action === 'navigate') navigate(b.dataset.page);
  else if (action === 'open-drawer') { drawer = true; shell(); document.querySelector('[data-mobile-close]')?.focus(); }
  else if (action === 'close-drawer') { drawer = false; shell(); document.querySelector('[data-menu]')?.focus(); }
  else if (action === 'theme' || action === 'set-theme') {
    state.theme = action === 'theme' ? (state.theme === 'light' ? 'dark' : 'light') : b.dataset.theme;
    notify('Appearance saved'); shell();
  } else if (action === 'add') openTask();
  else if (action === 'add-session') openTask(null, selectedDay);
  else if (action === 'edit') openTask(id);
  else if (action === 'close-task') dialog.close();
  else if (action === 'toggle') {
    const t = state.tasks.find(x => x.id === id); if (!t) return;
    state.tasks = toggleTask(state.tasks, id);
    notify(t.completed ? 'Task marked pending' : 'Task completed'); shell();
  } else if (action === 'delete') {
    const t = state.tasks.find(x => x.id === id); if (!t) return;
    confirmAction('Delete task?', `“${t.title}” will move to Recently deleted in Settings.`, () => {
      state.trash.push(t);
      state.tasks = deleteTask(state.tasks, id); notify('Task deleted'); shell();
    });
  } else if (action === 'clear') confirmAction('Delete all tasks?', 'All tasks will move to Recently deleted in Settings.', () => { state.trash.push(...state.tasks); state.tasks = []; notify('All tasks deleted'); shell(); });
  else if (action === 'restore') {
    const t = state.trash.find(x => x.id === id); if (!t) return;
    state.tasks.push(t); state.trash = state.trash.filter(x => x.id !== id); notify('Task restored'); shell();
  }
  else if (action === 'cancel-confirm') confirmDialog.close();
  else if (action === 'accept-confirm') { const cb = confirmDialog._callback; confirmDialog.close(); cb?.(); }
  else if (action === 'stat') { filters = { query: '', category: 'All', priority: 'All', status: b.dataset.status, sort: 'due' }; navigate('My Tasks'); }
  else if (action === 'reset-filters') { filters = { query: '', category: 'All', priority: 'All', status: 'All', sort: 'due' }; renderPage(); }
  else if (action === 'select-day') { selectedDay = b.dataset.date; renderPage(); }
  else if (action === 'prev-week' || action === 'next-week') {
    plannerWeek = addDays(plannerWeek, action === 'prev-week' ? -7 : 7); selectedDay = dateKey(plannerWeek); renderPage();
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && drawer) {
    drawer = false; shell(); document.querySelector('[data-menu]')?.focus();
  }
});
document.addEventListener('input', e => {
  if (e.target.dataset.filter === 'query') { filters.query = e.target.value; renderFiltered(); }
});
document.addEventListener('change', e => {
  const key = e.target.dataset.filter;
  if (key && key !== 'query' && key in filters) { filters[key] = e.target.value; renderFiltered(); }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'task-form') {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target)); data.title = data.title.trim(); data.notes = data.notes.trim();
    const errors = validateTask(data);
    if (Object.keys(errors).length) {
      e.target.querySelector('.form-error').textContent = Object.values(errors).join(' ');
      e.target.elements[Object.keys(errors)[0]]?.focus(); return;
    }
    if (editingId) {
      state.tasks = updateTask(state.tasks, editingId, data);
    } else {
      const id = globalThis.crypto?.randomUUID?.() || `task-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      state.tasks.push(createTask(data, id));
    }
    dialog.close(); notify(editingId ? 'Task updated' : 'Task created'); shell();
  } else if (e.target.id === 'profile-form') {
    e.preventDefault(); const name = new FormData(e.target).get('name').trim();
    if (!name) { e.target.elements.name.setCustomValidity('Enter a display name.'); e.target.elements.name.reportValidity(); return; }
    state.name = name.slice(0, 40); notify('Profile saved'); shell();
  }
});
document.addEventListener('input', e => { if (e.target.name === 'name') e.target.setCustomValidity(''); });
persist();
shell();
