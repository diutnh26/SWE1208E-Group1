import { normalize } from "../core/utils.js";

export function filterTasks(tasks, filters = {}) {
  const keyword = normalize(filters.search ?? "");

  return tasks.filter((task) => {
    const text = normalize(
      `${task.title ?? ""} ${task.description ?? ""}`
    );

    if (keyword && !text.includes(keyword)) {
      return false;
    }

    if (
      filters.boardId &&
      filters.boardId !== "all" &&
      task.boardId !== filters.boardId
    ) {
      return false;
    }

    if (
      filters.columnId &&
      filters.columnId !== "all" &&
      task.columnId !== filters.columnId
    ) {
      return false;
    }

    if (
      filters.priority &&
      filters.priority !== "all" &&
      task.priority !== filters.priority
    ) {
      return false;
    }

    if (
      filters.label &&
      filters.label !== "all" &&
      !(task.labelIds ?? []).includes(filters.label)
    ) {
      return false;
    }

    if (
      filters.assignee &&
      filters.assignee !== "all" &&
      !(task.assigneeIds ?? []).includes(filters.assignee)
    ) {
      return false;
    }

    if (filters.due && filters.due !== "all") {
      const dueDate = task.dueDate;
      const today = filters.today ?? todayIso();

      if (filters.due === "none" && dueDate) {
        return false;
      }

      if (filters.due === "has-date" && !dueDate) {
        return false;
      }

      if (
        filters.due === "overdue" &&
        !(dueDate && dueDate < today)
      ) {
        return false;
      }

      if (
        filters.due === "today" &&
        dueDate !== today
      ) {
        return false;
      }

      if (
        filters.due === "upcoming" &&
        !(dueDate && dueDate >= today)
      ) {
        return false;
      }
    }

    return true;
  });
}

function todayIso() {
  const now = new Date();

  const pad = (number) =>
    String(number).padStart(2, "0");

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
const PRIORITY_ORDER = {
  high: 0,
  medium: 1,
  low: 2
};

export function sortTasks(tasks, sort = "newest") {
  const result = [...tasks];

  const byTitle = (a, b) =>
    (a.title ?? "").localeCompare(
      b.title ?? "",
      "vi"
    );

  const byDue = (a, b) =>
    (a.dueDate || "9999-12-31").localeCompare(
      b.dueDate || "9999-12-31"
    );

  const byCreated = (a, b) =>
    (b.createdAt ?? "").localeCompare(
      a.createdAt ?? ""
    );

  const comparators = {
    newest: byCreated,

    oldest: (a, b) =>
      byCreated(b, a),

    title: byTitle,

    due: byDue,

    priority: (a, b) =>
      (
        PRIORITY_ORDER[a.priority] ?? 9
      ) -
      (
        PRIORITY_ORDER[b.priority] ?? 9
      ) ||
      byDue(a, b)
  };

  return result.sort(
    comparators[sort] ?? comparators.newest
  );
}
import { filterTasks } from "./filterTasks.js";
import { sortTasks } from "./sortTasks.js";

export function filterAndSortTasks(
  tasks,
  filters = {},
  sort = "newest"
) {
  return sortTasks(
    filterTasks(tasks, filters),
    sort
  );
}
export function paginate(
  items,
  page = 1,
  pageSize = 10
) {
  const size = Math.max(
    1,
    Number(pageSize) || 10
  );

  const totalPages = Math.max(
    1,
    Math.ceil(items.length / size)
  );

  const currentPage = Math.min(
    Math.max(1, Number(page) || 1),
    totalPages
  );

  const start = (currentPage - 1) * size;

  return {
    items: items.slice(start, start + size),

    page: currentPage,

    pageSize: size,

    totalItems: items.length,

    totalPages: totalPages
  };
}
import { filterTasks } from "./filterTasks.js";
import { sortTasks } from "./sortTasks.js";
import { filterAndSortTasks } from "./filterAndSortTasks.js";
import { paginate } from "./paginate.js";

const filtered = filterTasks(tasks, {
  search: "meeting",
  priority: "high",
  due: "all"
});

const sorted = sortTasks(filtered, "newest");

const result = filterAndSortTasks(
  tasks,
  { priority: "high" },
  "newest"
);

const pageResult = paginate(result, 1, 10);

console.log(pageResult);
