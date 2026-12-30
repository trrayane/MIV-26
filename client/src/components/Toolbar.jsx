import { Search, X } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';

export default function Toolbar({ semesters, active, onSelect, query, onQuery }) {
  const { t } = useLang();

  const tabs = [{ number: 0, label: t('sem.all') }, ...semesters.map((s) => ({ number: s.number, label: `S${s.number}` }))];

  return (
    <div className="mt-12 flex flex-col gap-4 border-b border-hair sm:flex-row sm:items-end sm:justify-between">
      <div role="tablist" aria-label={t('stats.semester')} className="order-last -mb-px flex gap-5 overflow-x-auto sm:order-first">
        {tabs.map((tab) => {
          const selected = active === tab.number;
          return (
            <button
              key={tab.number}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelect(tab.number)}
              className={`whitespace-nowrap border-b-2 px-0.5 pb-3 pt-2 text-sm font-medium transition-colors ${
                selected ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="relative w-full sm:mb-3 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.9} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={t('search.placeholder')}
          aria-label={t('search.placeholder')}
          className="field pl-10 pr-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQuery('')}
            aria-label={t('search.reset')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        )}
      </div>
    </div>
  );
}
