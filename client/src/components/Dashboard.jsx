import { useMemo } from 'react';
import { useLang } from '../lib/i18n.jsx';
import { courseDoneCount, useProgressVersion } from '../lib/progress.js';
import { getLastViewed, useRecentVersion } from '../lib/recent.js';
import { ProgressBar } from './ui.jsx';

export default function Dashboard({ curriculum, onContinue }) {
  const { t, pick } = useLang();
  useProgressVersion();
  const recentVersion = useRecentVersion();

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

  if (!totalChapters) return null;

  return (
    <section className="mt-8 max-w-xl">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <h2 className="font-semibold">{t('dash.title')}</h2>
        <p className="tabular-nums text-muted">
          {doneChapters}/{totalChapters} {t('card.chapters')}
        </p>
      </div>
      <div className="mt-2">
        <ProgressBar value={pct} label={t('dash.title')} />
      </div>
      {lastCourse ? (
        <button type="button" onClick={() => onContinue(lastCourse)} className="btn-primary mt-4 max-w-full">
          <span className="truncate">
            {t('dash.continue')} {pick(lastCourse, 'title')}
          </span>
        </button>
      ) : (
        <p className="mt-3 text-sm text-muted">{t('dash.empty')}</p>
      )}
    </section>
  );
}
