import { useState } from 'react';
import { courseParts, readGrades, result, saveGrades, semesterParts, toMark } from '../lib/grades.js';
import { useLang } from '../lib/i18n.jsx';
import { useBackClose } from '../lib/useBackClose.js';
import Modal from './Modal.jsx';
import { Select } from './ui.jsx';

/** Averages from the official coefficients, and the mark still needed to reach a target. */
export default function Average({ curriculum, semester, onClose }) {
  const { t, pick, lang } = useLang();
  const [number, setNumber] = useState(semester || curriculum[0].number);
  const [grades, setGrades] = useState(readGrades);
  const [target, setTarget] = useState('10');
  useBackClose(true, onClose);

  const courses = curriculum.find((s) => s.number === number).units.flatMap((u) => u.courses);
  const goal = toMark(target) ?? 10;
  const format = (n) => n.toLocaleString(lang, { maximumFractionDigits: 2 });

  const change = (code, field, value) => {
    const next = { ...grades, [code]: { ...grades[code], [field]: value } };
    setGrades(next);
    saveGrades(next);
  };

  const sentence = ({ average, needed, started }, missing) => {
    if (average !== undefined) return `${t('average.is')} ${format(average)} / 20`;
    if (!started) return '';
    if (needed <= 0) return t('average.reached').replace('{goal}', format(goal));
    if (needed > 20) return t('average.outOfReach').replace('{goal}', format(goal));
    return t(missing).replace('{n}', format(needed)).replace('{goal}', format(goal));
  };

  return (
    <Modal title={t('average.title')} onClose={onClose}>
      <p className="mt-1 text-sm text-muted">{t('average.lead')}</p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="avg-semester">{t('sem.s')}</label>
          <Select id="avg-semester" value={number} onChange={setNumber} options={curriculum.map((s) => ({ value: s.number, label: `${t('sem.s')} ${s.number}` }))} />
        </div>
        <div>
          <label className="label" htmlFor="avg-target">{t('average.target')}</label>
          <input id="avg-target" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} className="field" />
        </div>
      </div>

      <ul className="mt-4 divide-y divide-hair border-y border-hair">
        {courses.map((course) => {
          const marks = grades[course.code] ?? {};
          const parts = courseParts(course, marks);
          const missingExam = course.examen > 0 && toMark(marks.examen) === null;
          return (
            <li key={course.code} className="py-3">
              <p className="text-sm font-medium leading-snug">
                {pick(course, 'title')} <span className="whitespace-nowrap text-muted">{t('card.coef')} {course.coef}</span>
              </p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {['continu', 'examen'].map((field) =>
                  course[field] > 0 && (
                    <label key={field} className="text-xs text-muted">
                      {t(`detail.${field}`)} {Math.round(course[field] * 100)}%
                      <input
                        inputMode="decimal"
                        value={marks[field] ?? ''}
                        onChange={(e) => change(course.code, field, e.target.value)}
                        aria-invalid={Boolean(marks[field]?.trim()) && toMark(marks[field]) === null}
                        className="field mt-1 text-ink aria-[invalid=true]:text-danger"
                      />
                    </label>
                  )
                )}
              </div>
              <p className="mt-1.5 text-sm empty:hidden">{sentence(result(parts, goal), missingExam ? 'average.needExam' : 'average.needContinu')}</p>
            </li>
          );
        })}
      </ul>

      <p role="status" className="mt-4 text-base font-semibold">
        {sentence(result(semesterParts(courses, grades), goal), 'average.needAll') || t('average.start')}
      </p>
      <p className="mt-2 text-xs text-muted">{t('average.note')}</p>
    </Modal>
  );
}
