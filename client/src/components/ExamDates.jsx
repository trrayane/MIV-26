import { useEffect, useState } from 'react';
import { CalendarPlus, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useLang } from '../lib/i18n.jsx';
import { useStudent } from '../lib/student.jsx';
import { addDeadline, listDeadlines, removeDeadline, useDeadlinesVersion } from '../lib/deadlines.js';
import ModulePicker from './ModulePicker.jsx';
import DatePicker from './DatePicker.jsx';
import SignInGate from './SignInGate.jsx';

/** Whole days from today (local midnight) until an ISO date string (YYYY-MM-DD). */
function daysUntil(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  return Math.round((target - today) / (24 * 60 * 60 * 1000));
}

function AddDeadlineForm({ courses, onAdded, onClose }) {
  const { t } = useLang();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [courseCode, setCourseCode] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    addDeadline({ title, date, course_code: courseCode || null });
    onAdded();
  };

  return (
    <form onSubmit={submit} className="mt-3 space-y-2 card p-3">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={t('exams.titlePlaceholder')}
        className="field"
        autoFocus
      />
      <div className="grid gap-2 sm:grid-cols-2">
        <DatePicker value={date} onChange={setDate} />
        {courses?.length > 0 && (
          <ModulePicker courses={courses} code={courseCode} onChange={setCourseCode} placeholder={t('exams.noCourse')} />
        )}
      </div>
      <div className="flex items-center gap-2">
        <button type="submit" disabled={!title.trim() || !date} className="btn-primary flex-1 text-sm">
          {t('exams.add')}
        </button>
        <button type="button" onClick={onClose} className="btn-ghost text-sm">
          {t('detail.close')}
        </button>
      </div>
    </form>
  );
}

/** "Prochaines échéances" — official exam dates + personal deadlines, merged and sorted, scoped to the active semester. */
export default function ExamDates({ semester, courses }) {
  const { t, pick, lang } = useLang();
  const { student, openAuth } = useStudent();
  const [rows, setRows] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  useDeadlinesVersion();

  useEffect(() => {
    api
      .examDates(semester && semester !== 0 ? semester : undefined)
      .then(setRows)
      .catch(() => setRows([]));
  }, [semester]);

  if (!rows) return null;

  const personal = listDeadlines()
    .filter((d) => !d.course_code || !courses || courses.some((c) => c.code === d.course_code))
    .map((d) => ({ ...d, title_fr: d.title, title_en: d.title, source: 'personal' }));

  const combined = [...rows, ...personal];
  const upcoming = combined
    .filter((r) => daysUntil(r.date) >= 0)
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  const event = (r) => ({
    date: r.date,
    title: [t(`examkind.${r.kind}`), r.course_code, pick(r, 'title')].filter(Boolean).join(' · '),
  });

  const googleUrl = (r) => {
    const { date, title } = event(r);
    const next = new Date(`${date}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    const dates = `${date}/${next.toISOString().slice(0, 10)}`.replaceAll('-', '');
    return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, dates })}`;
  };

  const countdown = (n) => {
    if (n === 0) return t('exams.today');
    if (n === 1) return t('exams.tomorrow');
    return t('exams.inDays').replace('{n}', n);
  };

  const fmtDate = (d) =>
    new Date(`${d}T00:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'short' });

  const toggleForm = () => {
    if (!student) return openAuth();
    setFormOpen((o) => !o);
  };

  return (
    <section className="card bg-note p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{t('exams.title')}</h2>
        <button type="button" onClick={toggleForm} aria-expanded={formOpen} aria-label={t('exams.add')} title={t('exams.add')} className="btn-ghost p-2.5">
          {formOpen ? <X className="h-4 w-4" strokeWidth={2} /> : <Plus className="h-4 w-4" strokeWidth={2} />}
        </button>
      </div>

      {formOpen && !student && (
        <div className="mt-3">
          <SignInGate label={t('exams.signInHint')} />
        </div>
      )}
      {formOpen && student && (
        <AddDeadlineForm courses={courses} onClose={() => setFormOpen(false)} onAdded={() => setFormOpen(false)} />
      )}

      {upcoming.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{t('exams.empty')}</p>
      ) : (
        <ul className="mt-2 divide-y divide-ink/20">
          {upcoming.slice(0, 8).map((r) => {
            const n = daysUntil(r.date);
            return (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <span className="w-[4.25rem] shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums">{fmtDate(r.date)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium leading-snug">{pick(r, 'title')}</span>
                  <span className="block text-sm text-muted">
                    {[t(`examkind.${r.kind}`), r.course_code].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className={`shrink-0 text-sm tabular-nums ${n <= 7 ? 'font-semibold text-danger' : 'text-muted'}`}>
                  {countdown(n)}
                </span>
                <a
                  href={googleUrl(r)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${t('exams.google')} : ${pick(r, 'title')}`}
                  title={t('exams.google')}
                  className={`shrink-0 rounded-md p-2 text-muted transition-colors hover:text-accent ${r.source === 'personal' ? '-mx-2' : '-mr-2'}`}
                >
                  <CalendarPlus className="h-4 w-4" strokeWidth={1.75} />
                </a>
                {r.source === 'personal' && (
                  <button
                    type="button"
                    onClick={() => removeDeadline(r.id)}
                    aria-label={t('admin.delete')}
                    className="-mr-2 shrink-0 rounded-md p-2 text-muted transition-colors hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {upcoming.length > 0 && (
        <>
          <a href={api.calendarUrl(upcoming.slice(0, 50).map(event))} className="btn-ghost mt-3 w-full">
            <CalendarPlus className="h-4 w-4" strokeWidth={1.9} />
            {t('exams.calendar')}
          </a>
          <p className="mt-2 text-xs text-muted">{t('exams.calendarHint')}</p>
        </>
      )}
    </section>
  );
}
