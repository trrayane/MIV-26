import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, RotateCw } from 'lucide-react';
import { api } from '../lib/api.js';
import { openMode } from '../lib/documents.js';
import { useLang } from '../lib/i18n.jsx';
import { Underlined } from '../components/Doodle.jsx';
import Dashboard from '../components/Dashboard.jsx';
import Toolbar from '../components/Toolbar.jsx';
import CourseCard from '../components/CourseCard.jsx';
import CourseDetail from '../components/CourseDetail.jsx';
import AssistantWidget from '../components/AssistantWidget.jsx';
import ExamDates from '../components/ExamDates.jsx';
import NotFound from './NotFound.jsx';
import { DocumentViewer, Skeleton } from '../components/ui.jsx';
import { isBookmarked, useBookmarksVersion } from '../lib/bookmarks.js';
import { setLastViewed } from '../lib/recent.js';

const GRID = 'grid gap-6 sm:grid-cols-2 xl:grid-cols-3';

export default function Hub({ program }) {
  const { t, lang } = useLang();
  const [curriculum, setCurriculum] = useState(null);
  const [error, setError] = useState(null);
  const [semester, setSemester] = useState(1);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [focusResources, setFocusResources] = useState(false);
  const [reading, setReading] = useState(null); // { ...resource, page } to open with the module
  const [hits, setHits] = useState([]);
  const { code } = useParams(); // /m/ALGC: a shared link to one module
  const navigate = useNavigate();
  const bookmarksVersion = useBookmarksVersion();

  const openCourse = (course, focus = false, document = null) => {
    setSelected(course);
    setReading(document);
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
      scoped
        .map((sem) => ({
          sem,
          courses: sem.units
            .flatMap((u) => u.courses)
            .filter(matches)
            .sort((a, b) => (isBookmarked(b.code) ? 1 : 0) - (isBookmarked(a.code) ? 1 : 0)),
        }))
        .filter((g) => g.courses.length > 0),
    [scoped, needle, bookmarksVersion]
  );

  const allCourses = useMemo(
    () => (curriculum ?? []).flatMap((s) => s.units.flatMap((u) => u.courses)),
    [curriculum]
  );

  const linked = code && allCourses.find((c) => c.code.toLowerCase() === code.toLowerCase());

  useEffect(() => {
    if (!linked || selected) return;
    // The hub goes under the module, so that closing it or going back leads there.
    navigate('/', { replace: true });
    setSemester(linked.semester);
    openCourse(linked);
  }, [linked]);

  useEffect(() => {
    setHits([]);
    if (needle.length < 3) return;
    let live = true;
    const timer = setTimeout(() => {
      api.search(needle).then((rows) => live && setHits(rows)).catch(() => {});
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [needle]);

  const openHit = (hit) => {
    const course = allCourses.find((c) => c.code === hit.course_code);
    const resource = course?.resources.find((r) => r.id === hit.resource_id);
    if (resource) openCourse(course, true, { ...resource, page: hit.page });
  };

  const totals = useMemo(() => {
    const courses = scoped.flatMap((s) => s.units.flatMap((u) => u.courses));
    return {
      credits: courses.reduce((n, c) => n + c.credits, 0),
      courses: courses.length,
      resources: courses.reduce((n, c) => n + c.resources.length, 0),
    };
  }, [scoped]);

  if (curriculum && code && !linked) return <NotFound />;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-5 sm:pt-10">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-4xl font-bold leading-tight sm:text-6xl">
            <Underlined>{semester === 0 ? t('sem.all') : `${t('sem.s')} ${semester}`}</Underlined>
          </h1>
          <p className="mt-2 text-muted">
            {t('hero.title')}
            {curriculum &&
              ` · ${[
                [totals.courses, 'stats.courses'],
                [totals.credits, 'stats.credits'],
                [totals.resources, 'stats.resources'],
              ]
                .map(([n, key]) => `${n.toLocaleString(lang)} ${t(key).toLowerCase()}`)
                .join(' · ')}`}
          </p>
        </div>
        {curriculum && (
          <Toolbar semesters={curriculum} active={semester} onSelect={setSemester} query={query} onQuery={setQuery} />
        )}
      </div>

      {error && (
        <div className="card mt-8 flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center">
          <AlertTriangle className="h-5 w-5 shrink-0 text-danger" strokeWidth={2} aria-hidden="true" />
          <p className="flex-1 text-sm">{t('error.load')}</p>
          <button type="button" onClick={load} className="btn-ghost">
            <RotateCw className="h-4 w-4" strokeWidth={2} />
            {t('error.retry')}
          </button>
        </div>
      )}

      {!curriculum && !error && (
        <div className={`${GRID} mt-8`}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[17rem]" />
          ))}
        </div>
      )}

      {curriculum && (
        <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="min-w-0 space-y-10">
            {groups.length === 0 && hits.length === 0 && (
              <div className="card p-8 text-center">
                <p className="text-muted">{t('search.empty')}</p>
                <button type="button" onClick={() => setQuery('')} className="btn-ghost mt-4">
                  {t('search.reset')}
                </button>
              </div>
            )}

            {groups.map(({ sem, courses }, i) => (
              <section key={sem.number}>
                <h2 className={semester === 0 ? 'mb-4 text-2xl font-semibold' : 'sr-only'}>
                  {t('sem.s')} {sem.number}
                </h2>
                <ul className={GRID}>
                  {courses.map((course) => (
                    <CourseCard key={course.id} course={course} onOpen={openCourse} />
                  ))}
                  {!needle && i === groups.length - 1 && (
                    <Documents program={program} curriculum={scoped} after={courses.length} />
                  )}
                </ul>
              </section>
            ))}

            {hits.length > 0 && <PdfHits hits={hits} onOpen={openHit} />}
          </div>

          <aside className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-1">
            <ExamDates semester={semester} courses={allCourses} />
            <Dashboard curriculum={curriculum} semester={semester} onContinue={(course, resource) => openCourse(course, true, resource)} />
          </aside>
        </div>
      )}

      <CourseDetail
        key={lang}
        course={selected}
        focusResources={focusResources}
        reading={reading}
        onClose={() => setSelected(null)}
      />

      <AssistantWidget curriculum={scoped} semester={semester} />
    </div>
  );
}

/** Pages of the PDFs that contain the search. */
function PdfHits({ hits, onOpen }) {
  const { t } = useLang();
  return (
    <section>
      <h2 className="mb-4 text-2xl font-semibold">{t('search.inPdfs')}</h2>
      <ul className="card divide-y divide-hair overflow-hidden">
        {hits.map((hit) => {
          const [before, match, after] = hit.excerpt;
          return (
            <li key={`${hit.resource_id}-${hit.page}`}>
              <button type="button" onClick={() => onOpen(hit)} className="w-full px-4 py-3 text-left transition-colors hover:bg-accent-soft">
                <span className="block text-sm font-semibold">
                  <span className="text-accent">{hit.course_code}</span> {hit.label}
                  <span className="whitespace-nowrap font-normal text-muted">, {t('preview.page').toLowerCase()} {hit.page}</span>
                </span>
                <span className="mt-1 block break-words text-sm text-muted">
                  {before}<mark className="rounded bg-note px-0.5 text-ink">{match}</mark>{after}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Programme documents and class Drives. Fills what is left of the last row of cards. */
function Documents({ program, curriculum, after }) {
  const { t } = useLang();
  const [preview, setPreview] = useState(null);
  const links = [
    ...curriculum.flatMap((sem) => sem.driveLinks ?? []).map((l) => [l.label, l.url]),
    [t('hero.fiche'), program?.links?.ficheTechnique],
    [t('hero.cahier'), program?.links?.cahierDesCharges],
  ].filter(([, href]) => href);
  if (!links.length) return null;

  return (
    <li
      className="card flex min-h-[17rem] flex-col items-start justify-between gap-5 bg-accent-soft p-5 sm:[grid-column:span_var(--two)] xl:[grid-column:span_var(--three)]"
      style={{ '--two': 2 - (after % 2), '--three': 3 - (after % 3) }}
    >
      <div>
        <h3 className="text-xl font-semibold">{t('hub.documents')}</h3>
        <ul className="mt-3 space-y-2">
          {links.map(([label, href]) => (
            <li key={href}>
              {openMode(href) ? (
                <button type="button" onClick={() => setPreview({ label, url: href })} className="link text-left">
                  {label}
                </button>
              ) : (
                <a href={href} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">
                  {label}
                  <ArrowUpRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>
      <DocumentViewer resource={preview} onClose={() => setPreview(null)} />
      <svg
        viewBox="0 0 274 96"
        className="h-20 max-w-full fill-surface stroke-ink"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M6 22Q5 14 12 13L44 12L54 22L104 21Q111 22 110 30L108 80Q107 88 99 88L14 89Q6 88 6 80Z" />
        <path d="M6 36Q58 33 110 35" fill="none" />
        <path d="M132 56Q160 40 190 52M180 42L191 52L179 60" fill="none" className="stroke-accent" strokeWidth="3.6" />
        <path d="M214 14L252 13L268 29L267 87L214 88Z" />
        <path d="M252 13L252 30L268 29M226 44H254M226 56H254M226 68H244" fill="none" />
      </svg>
    </li>
  );
}
