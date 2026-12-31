/* =========================================================
   stats.js: trang Thống kê (stats.html), STT 32
   Tính số liệu từ dữ liệu board và vẽ ba biểu đồ bằng Chart.js.

   1. Trạng thái trang (lưu trên URL: ?board=b1)
   2. Tính số liệu: hàm thuần, không thao tác DOM
   3. Màu và chữ của biểu đồ, lấy từ tokens.css
   4. Vẽ biểu đồ: cột, vòng, thanh ngang
   5. Hiển thị trang
   6. Khởi động trang

   Chart.js được nạp bằng thẻ <script> trong stats.html (biến toàn cục Chart).
   Nếu không nạp được (mất mạng), số liệu vẫn hiện bằng chữ.
   ========================================================= */

// Nạp theme.js trước để #toggleBtn đã đúng giao diện khi biểu đồ lấy màu
import "../core/theme.js";
import * as storage from "../core/storage.js";
import { el, loadPage, showEmpty } from "../core/ui.js";
import {
  doneColumnIds,
  formatDate,
  isOverdue,
  todayIso,
  visibleBoards,
} from "../core/utils.js";

/* ---------------------------------------------------------
   1. Trạng thái trang
   --------------------------------------------------------- */

const $ = (selector) => document.querySelector(selector);

const state = {
  board: new URLSearchParams(location.search).get("board") ?? "all",
};

function writeState() {
  const query = state.board === "all" ? "" : `?board=${state.board}`;
  history.replaceState(null, "", location.pathname + query);
}

/* ---------------------------------------------------------
   2. Tính số liệu
   Mỗi hàm trả về mảng { label, value } theo thứ tự hiển thị.
   --------------------------------------------------------- */

// Một board: đếm theo đúng các cột của board đó.
// Nhiều board: tên cột mỗi board một khác, nên gom thành ba nhóm
// theo vị trí: cột đầu, các cột giữa, cột cuối (hoàn thành)
function countByStatus(tasks, columns, done) {
  if (state.board !== "all") {
    return columns
      .filter((column) => column.boardId === state.board)
      .sort((a, b) => a.order - b.order)
      .map((column) => ({
        label: column.title,
        value: tasks.filter((task) => task.columnId === column.id).length,
        done: done.has(column.id),
      }));
  }

  const firstOrder = new Map();
  for (const { boardId, order } of columns) {
    firstOrder.set(boardId, Math.min(order, firstOrder.get(boardId) ?? order));
  }
  const firstColumns = new Set(
    columns
      .filter((column) => column.order === firstOrder.get(column.boardId))
      .map((column) => column.id),
  );

  const groups = { todo: 0, doing: 0, done: 0 };
  for (const { columnId } of tasks) {
    if (done.has(columnId)) groups.done += 1;
    else if (firstColumns.has(columnId)) groups.todo += 1;
    else groups.doing += 1;
  }
  return [
    { label: "Chưa làm", value: groups.todo },
    { label: "Đang làm", value: groups.doing },
    { label: "Đã xong", value: groups.done, done: true },
  ];
}

// Task có nhiều nhãn được tính ở mỗi nhãn; nhãn nhiều task đứng trước
function countByLabel(tasks, labels) {
  const rows = labels
    .map((label) => ({
      label: label.name,
      value: tasks.filter((task) => task.labelIds.includes(label.id)).length,
    }))
    .sort((a, b) => b.value - a.value);
  const unlabeled = tasks.filter((task) => task.labelIds.length === 0).length;
  if (unlabeled > 0) rows.push({ label: "Không nhãn", value: unlabeled });
  return rows;
}

const percent = (part, total) =>
  total === 0 ? 0 : Math.round((part / total) * 100);

/* ---------------------------------------------------------
   3. Màu và chữ của biểu đồ
   --------------------------------------------------------- */

// Canvas không hiểu var() và light-dark(). Gán biến màu cho một phần tử
// thật rồi đọc lại, trình duyệt trả về mã rgb của giao diện đang bật
const probe = el("span", { hidden: true });
document.body.append(probe);

function color(token) {
  probe.style.color = `var(${token})`;
  return getComputedStyle(probe).color;
}

const readPalette = () => ({
  text: color("--text"),
  muted: color("--muted"),
  border: color("--border"),
  remaining: color("--border-strong"), // phần chưa xong, đủ rõ ở cả hai giao diện
  surface: color("--surface"),
  frame: color("--surface-alt"),
  primary: color("--primary"),
  success: color("--success"),
});

// Tên cột dài được rút gọn trên trục; tooltip vẫn hiện đầy đủ
const MAX_LABEL = 14;
const shorten = (text) =>
  text.length > MAX_LABEL ? `${text.slice(0, MAX_LABEL - 1)}…` : text;

/* ---------------------------------------------------------
   4. Vẽ biểu đồ
   Mỗi khung giữ canvas của nó, vì canvas có thể tạm rời khỏi trang
   khi hiện trạng thái rỗng hoặc khi thiếu Chart.js.
   --------------------------------------------------------- */

const chartGrid = $(".chart-grid");
const panels = [...chartGrid.children];

const frameOf = (selector) => {
  const canvas = $(selector);
  return { canvas, frame: canvas.parentElement, chart: null };
};
const frames = {
  status: frameOf("#chart-status"),
  rate: frameOf("#chart-rate"),
  label: frameOf("#chart-label"),
};

// Plugin nhỏ: ghi giá trị ở đầu mỗi cột hoặc thanh, nên không cần trục số
const valueLabels = {
  id: "valueLabels",
  afterDatasetsDraw(chart, _args, { color: fill }) {
    const { ctx } = chart;
    const horizontal = chart.options.indexAxis === "y";
    ctx.save();
    ctx.fillStyle = fill;
    ctx.font = `600 14px ${Chart.defaults.font.family}`;
    ctx.textAlign = horizontal ? "left" : "center";
    ctx.textBaseline = horizontal ? "middle" : "bottom";
    chart.getDatasetMeta(0).data.forEach((bar, i) => {
      const value = chart.data.datasets[0].data[i];
      ctx.fillText(
        value,
        bar.x + (horizontal ? 8 : 0),
        bar.y - (horizontal ? 0 : 6),
      );
    });
    ctx.restore();
  },
};

// Plugin nhỏ: ghi tỷ lệ phần trăm ở giữa biểu đồ vòng
const centerText = {
  id: "centerText",
  afterDatasetsDraw(chart, _args, { text, color: fill }) {
    const arc = chart.getDatasetMeta(0).data[0];
    if (!arc) return;
    const { ctx } = chart;
    ctx.save();
    ctx.fillStyle = fill;
    ctx.font = `700 28px ${Chart.defaults.font.family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, arc.x, arc.y);
    ctx.restore();
  },
};

/**
 * Vẽ một khung: thay biểu đồ cũ bằng biểu đồ mới.
 * Nội dung của canvas không đọc được bằng trình đọc màn hình,
 * nên số liệu được ghi đầy đủ vào aria-label.
 */
function draw(item, name, rows, config) {
  const summary = rows.map((row) => `${row.label}: ${row.value}`).join(", ");
  item.chart?.destroy();
  item.chart = null;

  if (!window.Chart) {
    item.frame.replaceChildren(el("p", {}, summary));
    return;
  }
  item.frame.replaceChildren(item.canvas);
  item.canvas.setAttribute("aria-label", `${name}. ${summary}.`);
  item.chart = new Chart(item.canvas, config);
}

function tooltipOptions(palette) {
  return {
    backgroundColor: palette.text,
    titleColor: palette.surface,
    bodyColor: palette.surface,
    displayColors: false,
    padding: 10,
    cornerRadius: 8,
  };
}

// Cấu hình chung cho biểu đồ cột (dọc) và biểu đồ thanh (ngang)
function barConfig(rows, palette, { horizontal = false } = {}) {
  const categoryAxis = {
    grid: { display: false },
    border: { color: palette.border },
    ticks: {
      color: palette.text,
      autoSkip: false,
      callback(value) {
        return shorten(this.getLabelForValue(value));
      },
    },
  };
  const valueAxis = { display: false, beginAtZero: true };

  return {
    type: "bar",
    data: {
      labels: rows.map((row) => row.label),
      datasets: [
        {
          data: rows.map((row) => row.value),
          backgroundColor: rows.map((row) =>
            row.done ? palette.success : palette.primary,
          ),
          borderRadius: 4,
          maxBarThickness: 24,
        },
      ],
    },
    options: {
      indexAxis: horizontal ? "y" : "x",
      layout: { padding: horizontal ? { right: 32 } : { top: 28 } },
      scales: horizontal
        ? { x: valueAxis, y: categoryAxis }
        : { x: categoryAxis, y: valueAxis },
      plugins: {
        legend: { display: false },
        valueLabels: { color: palette.text },
        tooltip: {
          ...tooltipOptions(palette),
          callbacks: { label: (item) => `${item.raw} task` },
        },
      },
    },
    plugins: [valueLabels],
  };
}

function doughnutConfig(rows, rate, palette) {
  return {
    type: "doughnut",
    data: {
      labels: rows.map((row) => `${row.label} (${row.value})`),
      datasets: [
        {
          data: rows.map((row) => row.value),
          backgroundColor: [palette.success, palette.remaining],
          borderColor: palette.frame, // khe hở cùng màu nền giữa hai phần
          borderWidth: 2,
        },
      ],
    },
    options: {
      cutout: "70%",
      plugins: {
        legend: {
          position: "bottom",
          onClick: null, // không cho ẩn một phần, vì tỷ lệ ở giữa sẽ sai
          labels: { color: palette.text, boxWidth: 12, boxHeight: 12 },
        },
        centerText: { text: `${rate}%`, color: palette.text },
        tooltip: {
          ...tooltipOptions(palette),
          callbacks: {
            title: () => "",
            label: (item) => rows[item.dataIndex].label + `: ${item.raw} task`,
          },
        },
      },
    },
    plugins: [centerText],
  };
}

/* ---------------------------------------------------------
   5. Hiển thị trang
   --------------------------------------------------------- */

function renderBoardOptions(boards) {
  const select = $("#stats-board");
  if (!boards.some((board) => board.id === state.board)) state.board = "all";
  select.replaceChildren(
    el("option", { value: "all" }, "Board: tất cả"),
    ...boards.map((board) => el("option", { value: board.id }, board.title)),
  );
  select.value = state.board;
}

function renderStats() {
  const boards = visibleBoards();
  renderBoardOptions(boards);
  writeState();

  const shownIds = new Set(
    state.board === "all" ? boards.map((board) => board.id) : [state.board],
  );
  const inView = (record) => shownIds.has(record.boardId);
  const tasks = storage.query("tasks", inView);
  const columns = storage.query("columns", inView);

  const done = doneColumnIds();
  const today = todayIso();
  const doneCount = tasks.filter((task) => done.has(task.columnId)).length;
  const rate = percent(doneCount, tasks.length);

  $("#kpi-total").textContent = tasks.length;
  $("#kpi-done").textContent = doneCount;
  $("#kpi-rate").textContent = `${rate}%`;
  $("#kpi-overdue").textContent = tasks.filter((task) =>
    isOverdue(task, done, today),
  ).length;
  $("#stats-note").textContent =
    `${tasks.length} task trong ${shownIds.size} board, tính đến ngày ${formatDate(today)}.` +
    (window.Chart
      ? ""
      : " Không tải được thư viện Chart.js nên số liệu được hiện bằng chữ.");

  if (tasks.length === 0) {
    showEmpty(chartGrid, {
      title: "Chưa có task để thống kê",
      text: "Thêm task vào board để xem biểu đồ.",
      actionLabel: "Mở board",
      actionHref:
        state.board === "all"
          ? "boards.html"
          : `board.html?id=${encodeURIComponent(state.board)}`,
    });
    return;
  }

  chartGrid.replaceChildren(...panels);
  drawCharts(tasks, columns, done, doneCount, rate);
}

function drawCharts(tasks, columns, done, doneCount, rate) {
  const palette = readPalette();
  if (window.Chart) {
    Object.assign(Chart.defaults, {
      responsive: true,
      maintainAspectRatio: false,
    });
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.font.size = 13;
    // Tôn trọng cài đặt giảm chuyển động của hệ điều hành
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      Chart.defaults.animation = false;
    }
  }

  const statusRows = countByStatus(tasks, columns, done);
  draw(
    frames.status,
    "Biểu đồ cột số task theo trạng thái",
    statusRows,
    barConfig(statusRows, palette),
  );

  const rateRows = [
    { label: "Đã xong", value: doneCount },
    { label: "Chưa xong", value: tasks.length - doneCount },
  ];
  draw(
    frames.rate,
    `Biểu đồ vòng tỷ lệ hoàn thành ${rate}%`,
    rateRows,
    doughnutConfig(rateRows, rate, palette),
  );

  const labelRows = countByLabel(tasks, storage.getAll("labels"));
  draw(
    frames.label,
    "Biểu đồ thanh số task theo nhãn",
    labelRows,
    barConfig(labelRows, palette, { horizontal: true }),
  );
}

/* ---------------------------------------------------------
   6. Khởi động trang
   --------------------------------------------------------- */

loadPage(chartGrid, () => {
  renderStats();

  $("#stats-board").onchange = (event) => {
    state.board = event.target.value;
    renderStats();
  };

  // Đổi giao diện sáng, tối: vẽ lại để biểu đồ lấy bộ màu mới
  $("#toggleBtn").onchange = renderStats;

  // Dữ liệu hoặc giao diện thay đổi ở một tab khác: tính lại
  window.onstorage = renderStats;

  // Canvas không tự vẽ lại khi phông chữ web tải xong
  document.fonts.ready.then(renderStats);
});
