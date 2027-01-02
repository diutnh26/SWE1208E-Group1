# SWE1208E - Group 1: Kanban Task Management

Group project for the SWE1208E Front-End Programming course (Semester 1B, 2026-2027), Topic 3: Kanban Task Management Application.

> **Status:** Milestone 1 complete (HTML and CSS for all 8 pages, light and dark themes). Milestone 2: all planned modules are written and work with real data; cross-browser testing and the Lighthouse review remain. Code freeze on 03/01/2027, final report on 07/01/2027.

Live site: https://diutnh26.github.io/SWE1208E-Group1/

## Overview

A browser-based task board for small teams, similar to Trello. Users create boards with columns, add task cards, and move them between columns by drag-and-drop as work progresses. All data is stored in the browser (localStorage), seeded from JSON files on first use.

The app has three simulated roles:

| Role   | Access                                              |
| ------ | --------------------------------------------------- |
| Guest  | View a demo board in read-only mode                 |
| Member | Create and manage their own boards and tasks        |
| Admin  | View all boards and manage the list of sample users |

## Features

### Core

- Board page with To do, In progress and Done columns rendered from data
- Create, edit and delete tasks (title, description, due date, priority, labels) in a modal form with validation
- Move tasks between columns with the HTML5 Drag and Drop API, with move buttons as a keyboard and touch fallback
- Search tasks and filter by label, priority or due date; sort and paginate lists
- Task detail view with a sub-task checklist and progress bar
- Simulated login, registration and logout with role-based pages
- Loading, error and empty states
- Data persists in localStorage across page reloads
- Responsive layout for desktop, tablet and mobile
- Light and dark themes, switched from the header

### Advanced

- Multiple boards; rename and reorder columns; reorder cards by dragging
- Calendar view by due date with overdue tasks highlighted
- Statistics page with charts (Chart.js)
- Undo/redo and keyboard shortcuts (Ctrl+Z, Ctrl+Y, Alt+N for a new task, Esc to close a dialog)
- Import and export boards as JSON
- Custom card colors
- Simulated collaboration: assign cards to members, show avatars, filter by assignee

## Milestone 2 Progress

| Module                                 | Purpose                                          | Owner  | Status |
| -------------------------------------- | ------------------------------------------------ | ------ | ------ |
| `js/core/storage.js`                   | Seed data from JSON, read and write localStorage | Tình   | Done   |
| `js/core/ui.js`                        | Loading, error and empty states; toast messages  | Tình   | Done   |
| `js/core/theme.js`                     | Remember the light or dark theme across pages    | Tình   | Done   |
| `js/features/admin.js`                 | User management, search, pagination, all boards  | Tình   | Done   |
| `js/features/calendar.js`              | Month grid by due date, overdue tasks, filter    | Tình   | Done   |
| `js/features/stats.js`                 | Totals and three charts with Chart.js            | Tình   | Done   |
| `js/features/io.js`                    | Export a board to JSON, import as a new board    | Tình   | Done   |
| `js/features/auth.js`                  | Login, registration, logout, role-based pages    | Thư Kỳ | Done   |
| `js/features/board.js`                 | Board, columns, tasks, drag and drop, checklist  | Tình   | Done   |
| `js/features/boards.js`                | Board list: create, rename and delete boards     | Tình   | Done   |
| `js/features/validate.js`, `filter.js` | Form validation; search, filter and sort tasks   | Thư Kỳ | Done   |
| `js/features/history.js`               | Undo and redo, keyboard shortcuts                | Tình   | Done   |

## Tech Stack

- **HTML5** with semantic markup
- **CSS3** (custom properties, `light-dark()` color themes, Flexbox, Grid, transitions); no CSS framework
- **JavaScript ES6+** (DOM, events, modules); no front-end framework
- **Data:** JSON seed files loaded with the Fetch API (`async/await`), stored in localStorage
- **Fonts and icons:** Readex Pro (variable weight 160 to 700) and Anton (logo accent) from Google Fonts, Font Awesome 5 (cdnjs)
- **Libraries:** Chart.js 4.6.4 (CDN) for the statistics page
- **Tools:** Git and GitHub, Visual Studio Code, Live Server, Prettier
- **Deployment:** GitHub Pages, served from the `main` branch

## Getting Started

Clone the repository:

```bash
git clone https://github.com/diutnh26/SWE1208E-Group1.git
cd SWE1208E-Group1
```

The app loads its seed data with `fetch` and its scripts as ES modules. Browsers block both for pages opened from the file system (`file://`), so always run it through a local server:

1. Open the folder in Visual Studio Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` and choose **Open with Live Server**. The site opens at `http://127.0.0.1:5500`.

### Sample accounts

All sample accounts use the password `demo1234`.

| Email             | Role   | Notes                                       |
| ----------------- | ------ | ------------------------------------------- |
| `admin@demo.com`  | Admin  | Sees every board and manages users          |
| `member@demo.com` | Member | Owner of the board "Đồ án Front-End"        |
| `hieu@demo.com`   | Member | Owner of the board "Báo cáo tiến độ"        |
| `ky@demo.com`     | Member | Owner of the board "Việc cá nhân"           |
| `an@demo.com`     | Member | Locked account, for testing blocked sign-in |
| `ha@demo.com`     | Member | No boards, for testing empty states         |

### Resetting the data

The first visit copies the JSON files in `data/` into localStorage; after that, every change is saved in the browser. To go back to the original sample data, open the browser console and run `localStorage.clear()`, then reload the page.

## Project Structure

```text
SWE1208E-Group1/
├── index.html          # Landing page and read-only demo board (Guest)
├── login.html
├── register.html
├── boards.html         # Board list (Member)
├── board.html          # Kanban board, task modals
├── calendar.html
├── stats.html
├── admin.html          # User and board management (Admin)
├── css/
│   ├── tokens.css      # Color variables only (light and dark themes)
│   ├── base.css        # Reset, element defaults, shared regions: header, footer, buttons
│   └── pages/          # One stylesheet per page, ordered top to bottom
│       ├── index.css
│       ├── login.css
│       ├── register.css
│       ├── boards.css
│       ├── board.css
│       ├── calendar.css
│       ├── stats.css
│       └── admin.css
├── assets/
│   ├── images/
│   │   ├── logo.png                  # Logo and favicon
│   │   └── homepage-illustration.svg # Landing page hero image
│   └── icons/
│       └── feature1-4.png            # Landing page feature icons
├── data/               # JSON seed data, copied into localStorage on first visit
│   ├── users.json
│   ├── boards.json
│   ├── columns.json
│   ├── tasks.json
│   ├── subtasks.json
│   └── labels.json
├── js/
│   ├── core/           # Shared modules imported by every feature
│   │   ├── storage.js  # The only module that reads and writes data
│   │   ├── ui.js       # Loading, error and empty states, toasts, modals
│   │   ├── theme.js    # Remembers the light or dark theme
│   │   └── utils.js    # Dates, text helpers, done and overdue tasks
│   └── features/       # One module per page or feature
│       ├── admin.js
│       ├── auth.js
│       ├── board.js
│       ├── boards.js
│       ├── calendar.js
│       ├── filter.js
│       ├── history.js
│       ├── io.js
│       ├── stats.js
│       └── validate.js
└── README.md
```

## Data and Storage

The data model has six entities: users, boards, columns, tasks, subtasks and labels. Each has one seed file in `data/` and one localStorage key with the prefix `nextup.` (for example `nextup.tasks`). The keys `nextup.session` and `nextup.theme` hold the signed-in user and the theme choice.

Feature modules never call localStorage directly. They import `js/core/storage.js`, which provides `init`, `getAll`, `getById`, `query`, `insert`, `update` and `remove`. Deleting a record also deletes the records that depend on it, for example the columns, tasks and sub-tasks of a deleted board. Each page starts with `loadPage()` from `js/core/ui.js`, which shows the loading state, waits for the data and shows an error with a retry button if loading fails.

## Documentation

- [Color tokens](css/tokens.css): color variables for light and dark themes, written with `light-dark()`. The theme switch in the header is a CSS-only checkbox (`#toggleBtn`), so it works without JavaScript
- Wireframes and site map: low-fidelity wireframes for 8 pages, desktop and mobile (link shared within the team)

## Team Members

| Name                 | Student ID | Role        |
| -------------------- | ---------- | ----------- |
| Nguyễn Thị Diệu Tình | 245153568  | Team Leader |
| Hoàng Minh Hiếu      | 245166650  | Member      |
| Lê Nguyễn Thư Kỳ     | 245169289  | Member      |
