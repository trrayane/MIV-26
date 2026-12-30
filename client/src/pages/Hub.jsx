import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, RotateCw } from 'lucide-react';
import { api } from '../lib/api.js';
import { useLang } from '../lib/i18n.jsx';
import { Hero } from '../components/Header.jsx';
import Dashboard from '../components/Dashboard.jsx';
import Toolbar from '../components/Toolbar.jsx';
import CourseRow from '../components/CourseRow.jsx';
import CourseDetail from '../components/CourseDetail.jsx';
import AssistantWidget from '../components/AssistantWidget.jsx';
import ExamDates from '../components/ExamDates.jsx';
import { Skeleton } from '../components/ui.jsx';
import { isBookmarked, useBookmarksVersion } from '../lib/bookmarks.js';
import { setLastViewed } from '../lib/recent.js';

export default function Hub({ program }) {
  const { t, lang } = useLang();
  const [curriculum, setCurriculum] = useState(null);
  const [error, setError] = useState(null);
  const [semester, setSemester] = useState(1);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [focusResources, setFocusResources] = useState(false);
  const bookmarksVersion = useBookmarksVersion();

  const openCourse = (course, focus = false) => {
    setSelected(course);
    setFocusResources(focus);
    setLastViewed(course.code);
  };

  const load = () => {
    setError(null);
    setCurriculum(null);
    api
      .curriculum()
      .then(setCurriculum)
      .catch((e) => setError(e.message));
  };

  useEffect(load, []);

  const scoped = useMemo(() => {
    if (!curriculum) return [];
    return semester === 0 ? curriculum : curriculum.filter((s) => s.number === semester);
  }, [curriculum, semester]);

  const needle = query.trim().toLowerCase();
  const matches = (course) => {
    if (!needle) return true;
    const haystack = [
      course.code,
      course.title_fr,
      course.title_en,
      course.summary_fr,
      course.summary_en,
      course.teachers,
      ...course.chapters.flatMap((c) => [c.title_fr, c.title_en]),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  };

  const groups = useMemo(
    () =>
      scoped.flatMap((sem) =>
        sem.units
          .map((unit) => ({
            sem,
            unit,
            courses: unit.courses
              .filter(matches)
              .slice()
              .sort((a, b) => (isBookmarked(b.code) ? 1 : 0) - (isBookmarked(a.code) ? 1 : 0)),
          }))
          .filter((g) => g.courses.length > 0)
      ),
    [scoped, needle, bookmarksVersion]
  );

  const allCourses = useMemo(
    () => (curriculum ?? []).flatMap((s) => s.units.flatMap((u) => u.courses)),
    [curriculum]
  );

  const totals = useMemo(() => {
    const courses = scoped.flatMap((s) => s.units.flatMap((u) => u.courses));
    return {
      credits: courses.reduce((n, c) => n + c.credits, 0),
      hours: courses.reduce((n, c) => n + c.vhs, 0),
      courses: courses.length,
      chapters: courses.reduce((n, c) => n + c.chapters.length, 0),
      resources: courses.reduce((n, c) => n + c.resources.length, 0),
    };
  }, [scoped]);

  const visibleCount = groups.reduce((n, g) => n + g.courses.length, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-5 sm:pt-14">
      <div className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-16">
        <Hero program={program}>
          {curriculum && <Dashboard curriculum={curriculum} onContinue={(course) => openCourse(course, true)} />}
        </Hero>
        {curriculum && <ExamDates semester={semester} courses={allCourses} />}
      </div>

      {curriculum && (
        <Toolbar semesters={curriculum} active={semester} onSelect={setSemester} query={query} onQuery={setQuery} />
      )}

      {curriculum && (
        <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 text-sm text-muted">
          <p className="tabular-nums">
            {[
              [totals.courses, 'stats.courses'],
              [totals.credits, 'stats.credits'],
              [totals.hours, 'stats.hours'],
              [totals.chapters, 'stats.chapters'],
              [totals.resources, 'stats.resources'],
            ]
              .map(([n, key]) => `${n.toLocaleString(lang)} ${t(key).toLowerCase()}`)
              .join(' · ')}
          </p>
          <DriveLinks curriculum={scoped} />
        </div>
      )}

      <main className="pb-4">
        {error && (
          <div className="card mt-10 flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center">
            <AlertTriangle className="h-5 w-5 shrink-0 text-accent" strokeWidth={1.9} aria-hidden="true" />
            <p className="flex-1 text-sm">{t('error.load')}</p>
            <button type="button" onClick={load} className="btn-ghost text-sm">
              <RotateCw className="h-4 w-4" strokeWidth={1.9} />
              {t('error.retry')}
            </button>
          </div>
        )}

        {!curriculum && !error && (
          <div className="mt-10 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        )}

        {curriculum && visibleCount === 0 && (
          <div className="card mt-10 p-8 text-center">
            <p className="text-sm text-muted">{t('search.empty')}</p>
            <button type="button" onClick={() => setQuery('')} className="btn-ghost mt-4 text-sm">
              {t('search.reset')}
            </button>
          </div>
        )}

        {groups.map(({ sem, unit, courses }) => (
          <section key={`${sem.number}-${unit.code}`} className="mt-9" id={unit.code}>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 className="text-lg font-semibold">
                {t(`unit.${unit.type}`)}
                {semester === 0 && <span className="font-normal text-muted">, {t('sem.s').toLowerCase()} {sem.number}</span>}
              </h2>
              <p className="text-sm tabular-nums text-muted">
                {unit.code} · {unit.credits} {t('card.credits')} · {unit.vhs} h · {t('card.coef')} {unit.coef}
              </p>
            </div>
            <ul className="card divide-y divide-hair overflow-hidden">
              {courses.map((course) => (
                <CourseRow key={course.id} course={course} onOpen={openCourse} />
              ))}
            </ul>
          </section>
        ))}
      </main>

      <CourseDetail
        key={lang}
        course={selected}
        focusResources={focusResources}
        onClose={() => setSelected(null)}
      />

      <AssistantWidget curriculum={scoped} semester={semester} />
    </div>
  );
}

function DriveLinks({ curriculum }) {
  const links = curriculum.flatMap((sem) => sem.driveLinks ?? []);
  if (!links.length) return null;

  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1">
      {links.map((l) => (
        <li key={l.id}>
          <a href={l.url} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">
            {l.label}
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}
