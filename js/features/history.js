/* =========================================================
   history.js: hoàn tác, làm lại và phím tắt (STT 33; FR-26, FR-31)

   1. Lịch sử thao tác: createHistory()
   2. Phím tắt: bindShortcuts()

   Cách làm: mỗi thao tác lưu hai bản chụp dữ liệu của board, trước và sau
   khi thay đổi. Hoàn tác là khôi phục bản trước, làm lại là khôi phục bản sau.
   Nhờ vậy mọi thao tác (tạo, sửa, xóa, kéo thả, checklist, cột) dùng chung
   một cơ chế, không phải viết thao tác ngược cho từng loại.

   Module không đọc dữ liệu và không vẽ giao diện. board.js đưa bản chụp vào
   và truyền hàm khôi phục. Lịch sử nằm trong bộ nhớ nên mất khi tải lại trang.
   ========================================================= */

/* ---------------------------------------------------------
   1. Lịch sử thao tác
   --------------------------------------------------------- */

// updatedAt đổi theo ngày, không phải nội dung người dùng sửa
const toText = (data) =>
  JSON.stringify(data, (key, value) =>
    key === "updatedAt" ? undefined : value,
  );

/**
 * Tạo một lịch sử gồm hai ngăn xếp.
 * - limit: số thao tác nhớ tối đa; thao tác cũ nhất bị bỏ khi vượt quá
 * - onChange({ undo, redo }): gọi mỗi khi lịch sử đổi, nhận tên thao tác
 *   sắp được hoàn tác và làm lại (null nếu không có)
 */
export function createHistory({ limit = 50, onChange = () => {} } = {}) {
  const undoStack = [];
  const redoStack = [];

  const notify = () =>
    onChange({
      undo: undoStack.at(-1)?.label ?? null,
      redo: redoStack.at(-1)?.label ?? null,
    });

  // Khôi phục xong mới chuyển thao tác sang ngăn xếp kia, để khi khôi phục
  // lỗi (bộ nhớ đầy) thì lịch sử vẫn đúng
  function step(from, to, side, restore) {
    const entry = from.at(-1);
    if (!entry) return null;
    restore(entry[side]);
    to.push(from.pop());
    notify();
    return entry.label;
  }

  return {
    // Ghi một thao tác mới. Không có gì thay đổi (ví dụ thả card về chỗ cũ)
    // thì bỏ qua
    record(label, before, after) {
      if (toText(before) === toText(after)) return;
      undoStack.push({ label, before, after });
      if (undoStack.length > limit) undoStack.shift();
      redoStack.length = 0; // đã rẽ sang hướng khác, không làm lại được nữa
      notify();
    },

    // restore(data) là hàm ghi bản chụp vào dữ liệu.
    // Trả về tên thao tác, hoặc null khi không còn gì
    undo: (restore) => step(undoStack, redoStack, "before", restore),
    redo: (restore) => step(redoStack, undoStack, "after", restore),

    clear() {
      undoStack.length = 0;
      redoStack.length = 0;
      notify();
    },
  };
}

/* ---------------------------------------------------------
   2. Phím tắt
   Ctrl+Z (Cmd+Z)             hoàn tác
   Ctrl+Y hoặc Ctrl+Shift+Z   làm lại
   Alt+N                      tạo task
   Esc                        đóng modal (xử lý trong ui.js)

   Mọi phím tắt đều có phím bổ trợ. Phím tắt một chữ cái dễ bị bấm nhầm và
   cản trở người điều khiển bằng giọng nói (WCAG 2.1.4).
   --------------------------------------------------------- */

// Trong ô nhập chữ, Ctrl+Z là hoàn tác nội dung đang gõ của trình duyệt
function isTyping(target) {
  return Boolean(
    target.closest?.(
      'textarea, input:not([type="checkbox"]):not([type="radio"])',
    ),
  );
}

/** Gắn phím tắt cho trang: bindShortcuts({ undo, redo, create }) */
export function bindShortcuts({ undo, redo, create }) {
  document.addEventListener("keydown", (event) => {
    // Modal đang mở thì phần trang phía sau không nhận thao tác
    if (document.querySelector(".modal:target")) return;

    const ctrl = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    let action = null;

    if (ctrl && !event.altKey && !isTyping(event.target)) {
      if (key === "z") action = event.shiftKey ? redo : undo;
      if (key === "y" && !event.shiftKey) action = redo;
    }
    // Dùng code thay cho key: trên macOS, Option+N tạo ra một ký tự khác
    if (event.altKey && !ctrl && !event.shiftKey && event.code === "KeyN") {
      action = create;
    }

    if (!action) return;
    event.preventDefault();
    action();
  });
}
