/* ===== ：手写方案完整实现 ===== */

/* ---------- 0. 通用学生学号解析 ---------- */
function parseStudentEntry(raw) {
  const text = String(raw ?? "").trim();
  /* 允许：12 张三 / 12-张三 / 12_张三 / 12张三 */
  const m = text.match(/^(\d{1,4})\s*[-_—–:：.]?\s*(.*)$/);
  if (!m) return { number: null, name: text, raw: text };
  return {
    number: Number(m[1]),
    numberText: m[1],
    name: (m[2] || "").trim() || text,
    raw: text,
  };
}
function studentLabelHTML(raw, g) {
  const p = parseStudentEntry(raw);
  if (p.number == null)
    return `<span class="student-name">${escapeHtml(p.name)}</span>`;
  return `<span class="student-no-inline" style="color:${g?.color || "var(--animal-primary-color, #19c8b9)"}">${escapeHtml(p.numberText)}</span><span class="student-name">${escapeHtml(p.name)}</span>`;
}
function studentPinyinInitial(raw) {
  const name = parseStudentEntry(raw).name.trim();
  if (!name) return "#";
  const ch = name[0];
  if (/[A-Za-z]/.test(ch)) return ch.toUpperCase();
  if (/\d/.test(ch)) return "#";
  const bounds = [
    ["A", "阿"],
    ["B", "芭"],
    ["C", "擦"],
    ["D", "搭"],
    ["E", "蛾"],
    ["F", "发"],
    ["G", "噶"],
    ["H", "哈"],
    ["J", "击"],
    ["K", "喀"],
    ["L", "垃"],
    ["M", "妈"],
    ["N", "拿"],
    ["O", "哦"],
    ["P", "啪"],
    ["Q", "期"],
    ["R", "然"],
    ["S", "撒"],
    ["T", "塌"],
    ["W", "挖"],
    ["X", "昔"],
    ["Y", "压"],
    ["Z", "匝"],
  ];
  try {
    let result = "A";
    for (const [letter, bound] of bounds) {
      if (ch.localeCompare(bound, "zh-CN-u-co-pinyin") >= 0) result = letter;
      else break;
    }
    return result;
  } catch (e) {
    return "#";
  }
}

const memberSearchInputEl = document.getElementById("memberSearchInput");
if (memberSearchInputEl) memberSearchInputEl.placeholder = "输入姓名或学号";

/* ---------- 3. 快速按人加分 ---------- */
