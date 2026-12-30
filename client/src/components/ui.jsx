import { AnimatePresence, motion } from 'framer-motion';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  FolderOpen,
  GraduationCap,
  Globe,
  Library,
  Moon,
  PlayCircle,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { fileUrl } from '../lib/api.js';
import { openMode } from '../lib/documents.js';
import { useBackClose } from '../lib/useBackClose.js';
import { useLang } from '../lib/i18n.jsx';
import { getPage, savePage } from '../lib/reading.js';

const PdfPages = lazy(() => import('./PdfPages.jsx'));

export const KIND_ICON = {
  drive: FolderOpen,
  pdf: FileText,
  video: PlayCircle,
  course: GraduationCap,
  tool: Wrench,
  reference: Library,
  lab: FlaskConical,
  platform: Globe,
};

export function KindIcon({ kind, className = 'h-4 w-4' }) {
  const Icon = KIND_ICON[kind] ?? BookOpen;
  return <Icon className={className} strokeWidth={1.75} aria-hidden="true" />;
}

/* --------------------------------------------------------------- branding */

export function LangToggle() {
  const { lang, toggle, t } = useLang();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t('lang.aria')}
      title={t('lang.aria')}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-sm font-medium text-muted transition-colors hover:bg-hair/50 hover:text-ink"
    >
      {lang === 'fr' ? 'EN' : 'FR'}
    </button>
  );
}

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  const stored = localStorage.getItem('miv.theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeToggle() {
  const { t } = useLang();
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('miv.theme', theme);
  }, [theme]);

  const dark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-pressed={dark}
      aria-label={t('theme.aria')}
      title={t('theme.aria')}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-hair/50 hover:text-ink"
    >
      {dark ? <Sun className="h-4 w-4" strokeWidth={1.8} /> : <Moon className="h-4 w-4" strokeWidth={1.8} />}
    </button>
  );
}

/* ------------------------------------------------------------ data pieces */

/** Weekly hours as text: "C 1h30 · TD 1h30". */
export const weeklyHours = (course) =>
  [['C', course.h_c], ['TD', course.h_td], ['TP', course.h_tp]]
    .filter(([, hours]) => hours > 0)
    .map(([label, hours]) => `${label} ${formatHours(hours)}`)
    .join(' · ');

export function formatHours(h) {
  if (!h) return '—';
  const hours = Math.floor(h);
  const minutes = Math.round((h - hours) * 60);
  return minutes ? `${hours}h${String(minutes).padStart(2, '0')}` : `${hours}h`;
}

export function ProgressBar({ value = 0, label }) {
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="bar"
    >
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-md bg-hair/60 ${className}`} />;
}

/** Only computers can show a PDF embedded in a page: iPhones stop at page one, Android shows nothing. */
const embedsPdf = () => navigator.pdfViewerEnabled !== false && window.matchMedia('(pointer: fine)').matches;

/** Full-screen reader: documents open over the page, never in another tab. */
export function DocumentViewer({ resource, onClose }) {
  const { t } = useLang();
  useBackClose(Boolean(resource), onClose);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const view = resource && openMode(resource.url);
  const src = view && fileUrl(view.src);
  const frame = resource && <iframe src={src} title={resource.label} className="min-h-0 flex-1 bg-white" />;

  return (
    <AnimatePresence>
      {resource && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={resource.label}
          className="fixed inset-0 z-[70] flex flex-col bg-neutral-800"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div className="flex items-center gap-3 border-b border-white/10 bg-neutral-900 px-4 py-2.5 text-white">
            <FileText className="h-4 w-4 shrink-0 text-white/70" strokeWidth={1.8} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{resource.label}</span>
            <a
              href={fileUrl(resource.url)}
              target="_blank"
              rel="noreferrer"
              title={t('preview.newTab')}
              aria-label={t('preview.newTab')}
              className="rounded-md p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <ExternalLink className="h-4 w-4" strokeWidth={1.9} />
            </a>
            {view.download && (
              <a
                href={fileUrl(view.download)}
                download
                title={t('preview.download')}
                aria-label={t('preview.download')}
                className="rounded-md p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <Download className="h-4 w-4" strokeWidth={1.9} />
              </a>
            )}
            <button
              type="button"
              autoFocus
              onClick={onClose}
              title={t('preview.close')}
              aria-label={t('preview.close')}
              className="rounded-md p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
          {view.type === 'pdf' ? (
            <Suspense fallback={<p role="status" className="m-auto p-6 text-white">{t('preview.loading')}</p>}>
              <PdfPages
                src={src}
                page={resource.page ?? getPage(resource.id)}
                onPage={resource.id ? (page) => savePage(resource.id, page) : undefined}
                fallback={embedsPdf() ? frame : undefined}
              />
            </Suspense>
          ) : (
            frame
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 flex-none items-center rounded-full transition-colors duration-200 ${
        checked ? 'bg-accent' : 'bg-hair'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[22px]' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export function Select({ id, value, onChange, options, placeholder }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const current = options.find((o) => String(o.value) === String(value));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        id={id}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="field flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="truncate">{current ? current.label : placeholder ?? ''}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1.5 max-h-56 w-full overflow-auto card p-1.5 shadow-lift"
        >
          {options.map((o) => {
            const selected = String(o.value) === String(value);
            return (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition ${
                    selected ? 'bg-accent text-on-accent' : 'hover:bg-accent-soft'
                  }`}
                >
                  <span className="truncate">{o.label}</span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
