# SWE1208E - Group 1: Kanban Task Management

Group project for the SWE1208E Front-End Programming course at UEF (Semester 1B, 2026-2027), Topic 3: Kanban Task Management Application.

> **Status:** Milestone 1 in progress (design and static UI). Progress report on 14/12/2026, final report on 07/01/2027.

## Overview

A browser-based task board for small teams, similar to Trello. Users create boards with columns, add task cards, and move them between columns by drag-and-drop as work progresses. All data is stored in the browser (localStorage), seeded from JSON files on first use.

The app has three simulated roles:

| Role | Access |
| --- | --- |
| Guest | View a demo board in read-only mode |
| Member | Create and manage their own boards and tasks |
| Admin | View all boards and manage the list of sample users |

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

### Advanced (planned)

- Multiple boards; rename and reorder columns; reorder cards by dragging
- Calendar view by due date with overdue tasks highlighted
- Statistics page with charts (Chart.js)
- Undo/redo and keyboard shortcuts
- Import and export boards as JSON
- Light and dark themes; custom card colors
- Simulated collaboration: assign cards to members, show avatars, filter by assignee

## Tech Stack

- **HTML5** with semantic markup
- **CSS3** (custom properties, Flexbox, Grid, transitions); Bootstrap 5 where useful
- **JavaScript ES6+** (DOM, events, modules); no front-end framework
- **Data:** JSON seed files loaded with the Fetch API (`async/await`), stored in localStorage
- **Libraries:** Chart.js (statistics page)
- **Tools:** Git and GitHub, Visual Studio Code, Live Server, Prettier
- **Deployment:** GitHub Pages or Vercel (to be decided)

## Getting Started

Clone the repository:

```bash
git clone https://github.com/diutnh26/SWE1208E-Group1.git
cd SWE1208E-Group1
```

Run the site through a local server, because the app loads JSON with `fetch`, which browsers block when a page is opened directly from the file system (`file://`):

1. Open the folder in Visual Studio Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` and choose **Open with Live Server**. The site opens at `http://127.0.0.1:5500`.

Sample accounts for testing will be listed here once the data layer is in place.

## Project Structure

Current structure. `js/` and `data/` are filled in during Milestone 2.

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
├── js/                 # ES modules (data layer, auth, pages)
├── data/               # JSON seed data
├── assets/
│   ├── images/         # logo.svg (logo and favicon)
│   └── icons/
├── docs/
│   └── design-tokens.md
└── README.md
```

## Documentation

- [Design tokens](docs/design-tokens.md): color variables for light and dark themes, plus the px scales for type, spacing, radius and shadow
- Wireframes and site map: low-fidelity wireframes for 8 pages, desktop and mobile (link shared within the team)

## Team Members

| Name                 | Student ID | Role        |
| -------------------- | ---------- | ----------- |
| Nguyễn Thị Diệu Tình | 245153568  | Team Leader |
| Hoàng Minh Hiếu      | 245166650  | Member      |
| Lê Nguyễn Thư Kỳ     | 245169289  | Member      |

## Contributing

### Branches

- `main`: stable code, deployed to the public site
- `dev`: integration branch for finished features
- `feature/<short-name>`: one branch per task, created from `dev` (for example `feature/board-layout`)

### Workflow

1. Update your local `dev`: `git checkout dev` then `git pull`.
2. Create a feature branch: `git checkout -b feature/<short-name>`.
3. Commit small, focused changes.
4. Push the branch and open a pull request into `dev`. Another member reviews before merging.
5. `dev` is merged into `main` at each milestone.

### Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

| Prefix | Use for |
| --- | --- |
| `feat:` | A new feature |
| `fix:` | A bug fix |
| `style:` | CSS or formatting changes that do not change behavior |
| `refactor:` | Code changes that neither fix a bug nor add a feature |
| `docs:` | Documentation |
| `chore:` | Tooling, configuration, maintenance |

Example: `feat: add task modal with form validation`

### Code style

- Format with Prettier on save; 2-space indentation, UTF-8, LF line endings
- File and folder names in lowercase, words separated by hyphens
- Colors come from `css/tokens.css` via `var(--color-...)`; never hard-code a color in page CSS
- Sizes, spacing and font sizes are written in px, chosen from the scales in `docs/design-tokens.md`
- Each page loads `tokens.css`, `base.css` and its own file in `css/pages/`. Inside a page file, rules follow the page from top to bottom (main sections, then modals), parents before children, with the section's `@media` rules at the end of that section
- Shared regions (skip link, header, buttons, footer) live only in `css/base.css`; change them there once for all eight pages
- HTML comments mark each region with its stylesheet and section number, for example `<!-- 3. Thanh tìm kiếm và lọc: css/pages/boards.css -->`
