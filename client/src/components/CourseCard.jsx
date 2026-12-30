import { Check, Star } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { isBookmarked, toggleBookmark, useBookmarksVersion } from '../lib/bookmarks.js';
import { isChapterDone, useProgressVersion } from '../lib/progress.js';
import Doodle from './Doodle.jsx';
import { weeklyHours } from './ui.jsx';

/** One module as an index card. The whole card opens the module. */
export default function CourseCard({ course, onOpen }) {
  const { t, pick } = useLang();
  useProgressVersion();
  useBookmarksVersion();
  const chapters = (course.chapters ?? []).map((c) => isChapterDone(course.code, c.id));
  const bookmarked = isBookmarked(course.code);
  const resources = course.resources?.length ?? 0;
  const bookmarkLabel = t(bookmarked ? 'card.unbookmark' : 'card.bookmark');

  return (
    <li
      data-course={course.code}
      className="card relative flex min-h-[17rem] flex-col p-5 transition-transform hover:-translate-y-0.5"
    >
      <div className="flex items-center justify-between text-sm">
        <span className="text-base font-bold text-accent">{course.code}</span>
        <span className="flex items-center gap-1 text-muted">
          {course.credits} {t('card.credits')}
          {/* z-10: above the stretched title button */}
          <button
            type="button"
            onClick={() => toggleBookmark(course.code)}
            aria-pressed={bookmarked}
            aria-label={bookmarkLabel}
            title={bookmarkLabel}
            className={`z-10 -my-2 -mr-2.5 grid h-10 w-10 place-items-center rounded-xl transition-colors hover:bg-accent-soft ${
              bookmarked ? 'text-accent' : 'text-muted'
            }`}
          >
            <Star className="h-4 w-4" strokeWidth={2} fill={bookmarked ? 'currentColor' : 'none'} />
          </button>
        </span>
      </div>

      <Doodle code={course.code} className="my-2 -ml-1" />

      <h3 className="text-lg font-semibold leading-snug">
        <button type="button" onClick={() => onOpen(course, false)} className="text-left after:absolute after:inset-0">
          {pick(course, 'title')}
        </button>
      </h3>
      <p className="mt-0.5 text-sm text-muted">{weeklyHours(course)}</p>

      <div className="mt-auto flex items-end justify-between gap-3 pt-4 text-sm text-muted">
        <ul
          className="flex flex-wrap gap-[3px]"
          aria-label={`${chapters.filter(Boolean).length}/${chapters.length} ${t('card.chapters')}`}
        >
          {chapters.map((done, i) => (
            <li
              key={i}
              className={`grid h-4 w-4 place-items-center rounded-[4px_6px_5px_7px] border-2 border-ink ${
                done ? 'bg-accent text-on-accent' : 'bg-surface'
              }`}
            >
              {done && <Check className="h-2.5 w-2.5" strokeWidth={4} aria-hidden="true" />}
            </li>
          ))}
        </ul>
        {resources > 0 ? (
          <button type="button" onClick={() => onOpen(course, true)} className="z-10 -mx-2 -mb-3 shrink-0 px-2 py-3 tabular-nums underline-offset-4 hover:text-accent hover:underline">
            {resources} {t('stats.resources').toLowerCase().slice(0, resources === 1 ? -1 : undefined)}
          </button>
        ) : (
          <span className="shrink-0">{t('card.noResources')}</span>
        )}
      </div>
    </li>
  );
}
