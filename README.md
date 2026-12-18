# TaskFlow AI — Student Productivity Manager

A responsive student workspace for managing assignments, deadlines and study sessions. Built with HTML, CSS and JavaScript modules, with data stored in the browser's LocalStorage.

## Getting started

Requirements: Node.js 18 or newer. No packages or API keys are required.

1. Open a terminal in the project directory.
2. Run `npm start`.
3. Open [http://localhost:3000](http://localhost:3000).

To use another port, run `PORT=8080 npm start`. Stop the server with Ctrl+C. Serve the app over HTTP; opening `index.html` directly does not support the JavaScript modules in most browsers.

## Features

- **Overview:** Total, pending, completed and overdue counts, a task list and productivity charts.
- **My Tasks:** Create, edit, complete and delete tasks. Search titles, notes and categories; filter by category, priority and status; sort by due date, priority, title or creation date.
- **Study Planner:** Schedule tasks on a date with an optional time and browse weeks.
- **Analytics:** View completion rate, weekly completions and tasks by category.
- **Settings:** Change your display name and theme. Deleted tasks can be restored from Recently deleted.
- **Responsive design:** Sidebar navigation becomes a mobile drawer; dialogs and cards adapt to smaller screens.
- **Persistence:** Tasks, deleted tasks and preferences are saved locally in the current browser. The first visit includes editable sample tasks.

Pending includes all incomplete tasks. An overdue task is incomplete and has a due date before today, using the device's local date. Weekly activity counts tasks currently marked complete during the week, starting Monday.

## Screenshots

### Dashboard

![TaskFlow AI dashboard](docs/dashboard.jpg)

### Analytics

![TaskFlow AI analytics](docs/analytics.jpg)

## Testing

Run the automated unit suite:

```sh
npm test
```

The suite covers date boundaries, validation, task operations, search and filters, weekly analytics, sample data and storage persistence. For a browser check, start the server and exercise task creation, editing, completion, deletion and restoration, then switch themes and refresh.

## Project structure

```text
index.html           Application entry point
styles.css           Responsive layout and themes
app.js               Views, interactions and storage integration
core.js              Task rules, dates, analytics and persistence
icons.js             Shared SVG icons
assets/              Brand mark and dashboard illustration
server.js            Local static server
tests/core.test.js   Node test suite
docs/                Interface screenshots
```

## Storage and limitations

Data belongs to the browser and origin used to open the app. Clearing site data removes it; different devices and browsers do not sync. Private browsing or blocked storage may prevent persistence. There is no server account, cloud backup or notification service. Study sessions are shown in the planner; they do not trigger background reminders.
