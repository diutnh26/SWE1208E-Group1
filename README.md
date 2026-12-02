# SWE1208E - Group 1: Kanban Task Management

Group project for the SWE1208E Front-End Programming course (Semester 1B, 2026-2027), Topic 3: Kanban Task Management Application.

> **Status:** Milestone 1 in progress (design and static UI).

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

Planned structure; folders are added as work progresses.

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
│   ├── tokens.css      # Design tokens (colors, type, spacing, radius, shadow)
│   ├── base.css
│   └── components.css
├── js/                 # ES modules (data layer, auth, pages)
├── data/               # JSON seed data
├── assets/
│   ├── images/
│   └── icons/
├── docs/
│   └── design-tokens.md
└── README.md
```

## Documentation

- [Design tokens](docs/design-tokens.md): color palette, typography, spacing, radius and shadow tokens, light and dark themes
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
- `ky-branch`: branch created for member for specific task. Will be merged to main once completed
- `hieu-branch`: branch created for member for specific task. Will be merged to main once completed
- `feature/<short-name>`: one branch per task, created from `dev` (for example `feature/board-layout`)

### Workflow

1. Update your local `ky-branch`: `git checkout ky-branch` then `git pull`.
2. Create a feature branch: `git checkout -b feature/<short-name>`.
3. Commit small, focused changes.
4. Push the branch and open a pull request into `ky-branch`. Another member reviews before merging.
5. `ky-branch` is merged into `main` at each milestone.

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
- Use design tokens from `css/tokens.css`; avoid hard-coded colors, font sizes and spacing
