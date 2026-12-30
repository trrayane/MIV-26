import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { courseDoneCount, useProgressVersion } from '../lib/progress.js';
import { getLastViewed, useRecentVersion } from '../lib/recent.js';
import { recentReading, useReadingVersion } from '../lib/reading.js';
import Average from './Average.jsx';
import { ProgressBar } from './ui.jsx';

export default function Dashboard({ curriculum, semester, onContinue }) {
  const { t, pick } = useLang();
  useProgressVersion();
  const recentVersion = useRecentVersion();
  const readingVersion = useReadingVersion();
  const [averageOpen, setAverageOpen] = useState(false);

  const courses = useMemo(() => curriculum.flatMap((s) => s.units.flatMap((u) => u.courses)), [curriculum]);

  const { doneChapters, totalChapters } = useMemo(() => {
    let done = 0;
    let total = 0;
    for (const c of courses) {
      const ids = c.chapters.map((ch) => ch.id);
      total += ids.length;
      done += courseDoneCount(c.code, ids);
    }
    return { doneChapters: done, totalChapters: total };
  }, [courses]);

  const pct = totalChapters ? doneChapters / totalChapters : 0;
  const lastCourse = useMemo(() => {
    const code = getLastViewed();
    return code ? courses.find((c) => c.code === code) : null;
  }, [courses, recentVersion]);

  // The PDF read last, skipping those removed since.
  const reading = useMemo(() => {
    for (const { id, page } of recentReading()) {
      for (const course of courses) {
        const resource = course.resources.find((r) => r.id === id);
        if (resource) return { course, resource: { ...resource, page } };
      }
    }
    return null;
  }, [courses, readingVersion]);

  if (!totalChapters) return null;

  return (
    <section className="card p-5">
      <h2 className="text-xl font-semibold">{t('dash.title')}</h2>
      <p className="mt-1 text-sm tabular-nums text-muted">
        {doneChapters}/{totalChapters} {t('card.chapters')}
      </p>
      <div className="mt-3">
        <ProgressBar value={pct} label={t('dash.title')} />
      </div>
      {reading ? (
        <button type="button" onClick={() => onContinue(reading.course, reading.resource)} className="btn-primary mt-4 w-full flex-col !gap-0.5">
          <span className="max-w-full truncate">
            {t('dash.continue')} {pick(reading.course, 'title')}
          </span>
          <span className="max-w-full truncate font-normal">
            {reading.resource.label.split(' — ').pop()}, {t('preview.page').toLowerCase()} {reading.resource.page}
          </span>
        </button>
      ) : lastCourse ? (
        <button type="button" onClick={() => onContinue(lastCourse)} className="btn-primary mt-4 w-full">
          <span className="truncate">
            {t('dash.continue')} {pick(lastCourse, 'title')}
          </span>
        </button>
      ) : (
        doneChapters === 0 && <p className="mt-3 text-sm text-muted">{t('dash.empty')}</p>
      )}
      <button type="button" onClick={() => setAverageOpen(true)} className="btn-ghost mt-3 w-full">
        <Calculator className="h-4 w-4" strokeWidth={1.9} />
        {t('average.open')}
      </button>
      {averageOpen && <Average curriculum={curriculum} semester={semester} onClose={() => setAverageOpen(false)} />}
    </section>
  );
}
