import { Star } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { isBookmarked, toggleBookmark, useBookmarksVersion } from '../lib/bookmarks.js';
import { courseProgress, useProgressVersion } from '../lib/progress.js';
import { ProgressBar, weeklyHours } from './ui.jsx';

/** One module as a line of the programme. The whole line opens the module. */
export default function CourseRow({ course, onOpen }) {
  const { t, pick } = useLang();
  useProgressVersion();
  useBookmarksVersion();
  const chapterIds = course.chapters?.map((c) => c.id) ?? [];
  const progress = courseProgress(course.code, chapterIds);
  const bookmarked = isBookmarked(course.code);
  const resources = course.resources?.length ?? 0;
  const bookmarkLabel = t(bookmarked ? 'card.unbookmark' : 'card.bookmark');

  return (
    <li
      data-course={course.code}
      className="relative flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-canvas sm:gap-5"
    >
      <span className="hidden w-14 shrink-0 text-sm font-semibold text-muted sm:block">{course.code}</span>

      <div className="min-w-0 flex-1">
        <h3 className="font-semibold leading-snug">
          <button type="button" onClick={() => onOpen(course, false)} className="text-left after:absolute after:inset-0">
            {pick(course, 'title')}
          </button>
        </h3>
        <p className="mt-0.5 text-sm text-muted">
          <span className="sm:hidden">{course.code} · </span>
          {weeklyHours(course)}
        </p>
      </div>

      <div className="hidden w-36 shrink-0 md:block">
        {chapterIds.length > 0 && (
          <>
            <p className="mb-1.5 flex justify-between text-xs tabular-nums text-muted">
              <span>{chapterIds.length} {t('card.chapters')}</span>
              {progress > 0 && <span>{Math.round(progress * 100)}%</span>}
            </p>
            <ProgressBar value={progress} label={t('card.progress')} />
          </>
        )}
      </div>

      <span className="hidden w-20 shrink-0 text-right text-sm tabular-nums text-muted sm:block">
        {course.credits} {t('card.credits')}
      </span>

      {/* z-10: above the stretched title button */}
      <span className="z-10 hidden w-28 shrink-0 text-right text-sm sm:block">
        {resources > 0 ? (
          <button type="button" onClick={() => onOpen(course, true)} className="link tabular-nums">
            {resources} {t('stats.resources').toLowerCase().slice(0, resources === 1 ? -1 : undefined)}
          </button>
        ) : (
          <span className="text-muted">{t('card.noResources')}</span>
        )}
      </span>

      <button
        type="button"
        onClick={() => toggleBookmark(course.code)}
        aria-pressed={bookmarked}
        aria-label={bookmarkLabel}
        title={bookmarkLabel}
        className={`z-10 -mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-md transition-colors hover:bg-hair/60 ${
          bookmarked ? 'text-accent' : 'text-muted'
        }`}
      >
        <Star className="h-4 w-4" strokeWidth={1.75} fill={bookmarked ? 'currentColor' : 'none'} />
      </button>
    </li>
  );
}
