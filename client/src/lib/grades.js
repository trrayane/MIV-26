/** Marks out of 20, as { courseCode: { continu, examen } }. */
const KEY = 'miv.grades.v1';
const EVENT = 'miv-grades-change';

export function readGrades() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function saveGrades(grades) {
  localStorage.setItem(KEY, JSON.stringify(grades));
  window.dispatchEvent(new Event(EVENT));
}

/** "12,5" -> 12.5; null when empty or not a mark out of 20. */
export function toMark(text) {
  const value = Number(String(text ?? '').trim().replace(',', '.'));
  return String(text ?? '').trim() && value >= 0 && value <= 20 ? value : null;
}

/** The marks that make up a module, with their weight. */
export const courseParts = (course, marks = {}) =>
  [
    { weight: course.continu, mark: toMark(marks.continu) },
    { weight: course.examen, mark: toMark(marks.examen) },
  ].filter((p) => p.weight > 0);

/** Every mark of a semester: each module counts for its coefficient. */
export const semesterParts = (courses, grades) =>
  courses.flatMap((c) => courseParts(c, grades[c.code]).map((p) => ({ ...p, weight: p.weight * c.coef })));

/**
 * { average } when every mark is known. Otherwise { needed }: the mark to get in each missing one to
 * reach `target`, rounded up. It can be above 20 (out of reach) or 0 and below (already reached).
 */
export function result(parts, target = 10) {
  const total = parts.reduce((n, p) => n + p.weight, 0);
  const known = parts.filter((p) => p.mark !== null);
  const points = known.reduce((n, p) => n + p.weight * p.mark, 0);
  if (known.length === parts.length) return { average: points / total };
  const missing = total - known.reduce((n, p) => n + p.weight, 0);
  return { needed: Math.ceil(((target * total - points) / missing) * 100 - 1e-6) / 100, started: known.length > 0 };
}
