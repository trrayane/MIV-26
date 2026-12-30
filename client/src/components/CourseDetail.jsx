import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useIsPresent } from 'framer-motion';
import { ChevronDown, ArrowUpRight, Check, Download, Eye, Flag, ListChecks, PenLine, Send, Share2, X } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { api, fileUrl } from '../lib/api.js';
import { openMode } from '../lib/documents.js';
import { getNote, setNote } from '../lib/notes.js';
import { courseDoneCount, isChapterDone, toggleChapter, useProgressVersion } from '../lib/progress.js';
import { KindIcon, DocumentViewer, ProgressBar, weeklyHours } from './ui.jsx';
import { groupResources } from '../lib/resourceGroups.js';
import { useBackClose } from '../lib/useBackClose.js';
import { useStudent } from '../lib/student.jsx';
import { useAiKey } from '../lib/aiKey.js';
import AiKey from './AiKey.jsx';
import Doodle from './Doodle.jsx';
import Propose from './Propose.jsx';
import Quiz from './Quiz.jsx';
import SignInGate from './SignInGate.jsx';

/** True if the resource was added within the last 7 days. */
function isRecent(createdAt) {
  if (!createdAt) return false;
  const t = Date.parse(createdAt.replace(' ', 'T'));
  if (Number.isNaN(t)) return false;
  return Date.now() - t < 7 * 24 * 60 * 60 * 1000;
}

export default function CourseDetail({ course, ...props }) {
  return <AnimatePresence>{course && <CoursePanel key={course.code} course={course} {...props} />}</AnimatePresence>;
}

function CoursePanel({ course, focusResources = false, reading, onClose }) {
  const { t, pick } = useLang();
  useProgressVersion();
  const present = useIsPresent();
  // No taps while the panel slides in: the second tap of a double tap would open whatever lands under the finger.
  const [settled, setSettled] = useState(false);
  const [preview, setPreview] = useState(null);
  const [quiz, setQuiz] = useState(null); // the chapter being tested
  const [aiEnabled, setAiEnabled] = useState(false);
  const panel = useRef(null);
  const resources = useRef(null);
  useBackClose(present, onClose, `/m/${course.code}`);

  useEffect(() => {
    // After useBackClose's own timer: the document must come above the module in the history.
    const timer = reading && setTimeout(() => setPreview(reading));
    return () => clearTimeout(timer);
  }, [reading]);

  useEffect(() => {
    api.assistantStatus().then((s) => setAiEnabled(s.enabled)).catch(() => {});
  }, []);

  useEffect(() => {
    // Not scrollIntoView: the panel is still off screen, so it would also push the page sideways.
    if (focusResources) panel.current.scrollTop = resources.current.offsetTop - panel.current.firstElementChild.offsetHeight - 20;
  }, [focusResources]);

  useEffect(() => {
    if (!present) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [present]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !preview && !quiz && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, preview, quiz]);

  const general = course.resources?.filter((r) => !r.chapter_id) ?? [];
  const groupedGeneral = groupResources(general);
  const byChapter = (id) => course.resources?.filter((r) => r.chapter_id === id) ?? [];
  const chapterIds = course.chapters?.map((c) => c.id) ?? [];
  const doneCount = courseDoneCount(course.code, chapterIds);

  return (
    <motion.div
      className={`fixed inset-0 z-50 flex justify-end ${present ? '' : 'pointer-events-none'}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="absolute inset-0 bg-black/40" onClick={settled ? onClose : undefined} aria-hidden="true" />

      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={pick(course, 'title')}
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 260, damping: 30 }}
        onAnimationComplete={() => setSettled(true)}
        className={`scroll-slim relative flex h-full w-full max-w-xl flex-col overflow-y-auto overscroll-contain border-ink bg-canvas shadow-lift sm:border-l-2 ${settled ? '' : 'pointer-events-none'}`}
      >
        <header className="sticky top-0 z-10 border-b-2 border-ink bg-canvas px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted">
                {course.code} · {course.unit && `${t(`unit.${course.unit.type}`)} ${course.unit.code} · `}{t('sem.s')}&nbsp;{course.semester}
              </p>
              <h2 className="mt-1 text-2xl font-bold leading-tight">
                {pick(course, 'title')}
              </h2>
            </div>
            <div className="flex shrink-0 gap-2">
              <ShareButton course={course} />
              <button type="button" onClick={onClose} aria-label={t('detail.close')} className="btn-ghost p-2">
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        </header>

        <div className="space-y-6 px-4 py-5 sm:px-6 sm:py-6">
          <section>
            <Doodle code={course.code} className="mb-4" />
            <p className="leading-relaxed">{pick(course, 'summary')}</p>
            <dl className="mt-5 divide-y divide-hair border-y border-hair text-sm">
              {[
                [t('stats.credits'), `${course.credits} (${t('card.coef')} ${course.coef})`],
                [t('detail.weekly'), `${weeklyHours(course)} (${course.vhs} h ${t('detail.total')})`],
                [
                  t('detail.eval'),
                  [
                    course.continu > 0 && `${t('detail.continu')} ${Math.round(course.continu * 100)}%`,
                    course.examen > 0 && `${t('detail.examen')} ${Math.round(course.examen * 100)}%`,
                  ]
                    .filter(Boolean)
                    .join(', '),
                ],
                [t('detail.teachers'), course.teachers !== '—' && course.teachers],
                [t('detail.prereq'), pick(course, 'prereq')],
              ]
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="grid gap-x-4 py-2.5 sm:grid-cols-[10rem_1fr]">
                    <dt className="text-muted">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
            </dl>
          </section>

          {aiEnabled && <AssistantPanel course={course} />}

          <div ref={resources}>
            {course.resources?.some((r) => r.url?.startsWith('/files/')) && (
              <a
                href={api.moduleDownloadUrl(course.code)}
                className="btn-ghost mb-5 w-full text-sm"
              >
                <Download className="h-4 w-4" strokeWidth={1.9} />
                {t('detail.downloadAll')}
              </a>
            )}
            {general.length > 0 && (
              <section>
                <h3 className="mb-3 text-lg font-semibold">
                  {t('detail.resources')}
                </h3>
                <div className="space-y-5">
                  {groupedGeneral.map(([key, list]) => (
                    <div key={key}>
                      <h4 className="mb-2 text-sm font-medium text-muted">
                        {t(`group.${key}`)}
                      </h4>
                      <ul className="card divide-y divide-hair overflow-hidden">
                        {list.map((r) => (
                          <ResourceRow key={r.id} resource={r} onPreview={setPreview} />
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className={general.length > 0 ? 'mt-6' : ''}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">
                  {t('detail.program')}
                </h3>
                {chapterIds.length > 0 && (
                  <span className="text-xs tabular-nums text-muted">
                    {doneCount}/{chapterIds.length}
                  </span>
                )}
              </div>

              {chapterIds.length > 0 && (
                <div className="mb-4">
                  <ProgressBar value={doneCount / chapterIds.length} label={t('card.progress')} />
                </div>
              )}

              {course.chapters.length === 0 ? (
                <p className="card p-4 text-sm text-muted">{t('detail.noChapters')}</p>
              ) : (
                <ol className="card divide-y divide-hair overflow-hidden">
                  {course.chapters.map((ch) => {
                    const links = byChapter(ch.id);
                    return <ChapterRow key={ch.id} course={course} chapter={ch} links={links} onPreview={setPreview} onQuiz={aiEnabled ? setQuiz : null} />;
                  })}
                </ol>
              )}
            </section>
          </div>

          <Propose course={course} />
        </div>
      </motion.div>

      {quiz && <Quiz chapter={quiz} onClose={() => setQuiz(null)} />}

      <DocumentViewer resource={preview} onClose={() => setPreview(null)} />
    </motion.div>
  );
}

/** Phones open their share sheet (WhatsApp, Discord…); computers copy the address. */
function ShareButton({ course }) {
  const { t, pick } = useLang();
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/m/${course.code}`;

  const share = async () => {
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: `${pick(course, 'title')} · MIV Hub`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      if (err.name !== 'AbortError') window.prompt(t('draw.copy'), url); // clipboard refused: copy by hand
    }
  };

  return (
    <button type="button" onClick={share} aria-label={t('detail.share')} title={t('detail.share')} className="btn-ghost p-2">
      {copied ? (
        <>
          <Check className="h-4 w-4" strokeWidth={2} />
          <span role="status">{t('draw.copied')}</span>
        </>
      ) : (
        <Share2 className="h-4 w-4" strokeWidth={2} />
      )}
    </button>
  );
}

function AssistantPanel({ course }) {
  const { t, lang } = useLang();
  const aiKey = useAiKey();
  const { student } = useStudent();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setMessages([]);
    setQuestion('');
    setError(null);
  }, [course?.code]);

  const ask = async (e) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;
    setBusy(true);
    setError(null);
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setQuestion('');
    try {
      const { answer } = await api.askAssistant(course.code, q, lang);
      setMessages((m) => [...m, { role: 'assistant', text: answer }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card p-5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 text-left"
      >
        <span className="flex-1">
          <span className="block text-base font-semibold">
            {t('assistant.title')}
          </span>
          <span className="block text-xs text-muted">{t('assistant.hint')}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.9} aria-hidden="true" />
      </button>

      {open && (
        <div className="mt-4">
          {!student ? (
            <SignInGate />
          ) : !aiKey ? (
            <AiKey />
          ) : (
            <>
              {messages.length > 0 && (
                <div className="scroll-slim mb-3 max-h-[420px] min-h-[160px] space-y-3 overflow-y-auto">
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={`rounded-md px-3 py-2 text-sm leading-relaxed ${
                        m.role === 'user' ? 'ml-6 bg-accent-soft text-ink' : 'mr-6 bg-canvas text-ink'
                      }`}
                    >
                      {m.text}
                    </div>
                  ))}
                  {busy && <div className="mr-6 rounded-md bg-canvas px-3 py-2 text-sm text-muted">{t('assistant.thinking')}</div>}
                </div>
              )}
              <form onSubmit={ask} className="flex items-center gap-2">
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={t('assistant.placeholder')}
                  aria-label={t('assistant.placeholder')}
                  className="field flex-1"
                />
                <button type="submit" aria-label={t('assistant.send')} disabled={busy || !question.trim()} className="btn-primary px-3">
                  <Send className="h-4 w-4" strokeWidth={2} />
                </button>
              </form>
              {error && <p className="mt-2 text-xs text-danger">{error}</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function ChapterRow({ course, chapter, links, onPreview, onQuiz }) {
  const { t, pick } = useLang();
  const done = isChapterDone(course.code, chapter.id);

  return (
    <li className="p-4">
      <div className="flex items-start gap-3">
        <span className="w-5 shrink-0 text-sm tabular-nums leading-snug text-muted">{chapter.position}</span>
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-medium leading-snug ${done ? 'text-muted' : ''}`}>
            {pick(chapter, 'title')}
          </p>
          {links.length > 0 && (
            <ul className="-mx-3 mt-2">
              {links.map((r) => (
                <ResourceRow key={r.id} resource={r} dense onPreview={onPreview} />
              ))}
            </ul>
          )}
          <ChapterNotes course={course} chapter={chapter}>
            {onQuiz && (
              <button type="button" onClick={() => onQuiz(chapter)} className="inline-flex items-center gap-1.5 py-1 text-xs text-muted transition hover:text-accent">
                <ListChecks className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                {t('quiz.open')}
              </button>
            )}
          </ChapterNotes>
        </div>
        <button
          type="button"
          onClick={() => toggleChapter(course.code, chapter.id)}
          aria-pressed={done}
          aria-label={done ? t('detail.markUndone') : t('detail.markDone')}
          title={done ? t('detail.markUndone') : t('detail.markDone')}
          className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-[5px_7px_6px_8px] border-2 transition ${
            done ? 'border-ink bg-accent text-on-accent' : 'border-ink bg-surface text-transparent hover:border-accent hover:text-accent/50'
          }`}
        >
          <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>
      </div>
    </li>
  );
}

function ChapterNotes({ course, chapter, children }) {
  const { t } = useLang();
  const [value, setValue] = useState(() => getNote(course.code, chapter.id));
  const [open, setOpen] = useState(() => Boolean(getNote(course.code, chapter.id)));

  const onChange = (e) => {
    setValue(e.target.value);
    setNote(course.code, chapter.id, e.target.value);
  };

  return (
    <div className="mt-2.5">
      <div className="flex flex-wrap gap-x-5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 py-1 text-xs text-muted transition hover:text-accent"
        >
          <PenLine className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
          {t('detail.notes')}
          {value && !open && <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />}
        </button>
        {children}
      </div>
      {open && (
        <textarea
          value={value}
          onChange={onChange}
          placeholder={t('detail.notesPlaceholder')}
          aria-label={t('detail.notes')}
          rows={3}
          className="field mt-1.5 leading-relaxed"
        />
      )}
    </div>
  );
}

function ResourceRow({ resource, dense = false, onPreview }) {
  const { t } = useLang();
  const mode = openMode(resource.url);
  const download = mode?.type === 'download';
  const previewable = mode && !download;
  const recent = isRecent(resource.created_at);

  const inner = (
    <>
      <span className="shrink-0 text-muted">
        <KindIcon kind={resource.kind} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="min-w-0 truncate text-sm font-medium">{resource.label}</span>
          {recent && (
            <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
              {t('resource.new')}
            </span>
          )}
        </span>
        <span className="block text-xs text-muted">
          {t(`kind.${resource.kind}`) ?? resource.kind}
        </span>
      </span>
      {previewable ? (
        <Eye className="h-4 w-4 shrink-0 text-muted transition group-hover:text-accent" strokeWidth={2} aria-hidden="true" />
      ) : download ? (
        <Download className="h-4 w-4 shrink-0 text-muted transition group-hover:text-accent" strokeWidth={2} aria-hidden="true" />
      ) : (
        <ArrowUpRight
          className="h-4 w-4 shrink-0 text-muted transition group-hover:text-accent"
          strokeWidth={2}
          aria-hidden="true"
        />
      )}
    </>
  );

  const cls = `group flex min-w-0 flex-1 items-center gap-3 pl-4 pr-2 text-left transition-colors hover:bg-canvas ${
    dense ? 'py-2' : 'py-2.5'
  }`;

  return (
    <li className="flex">
      {previewable ? (
        <button type="button" onClick={() => onPreview(resource)} className={cls}>
          {inner}
        </button>
      ) : (
        <a
          href={download ? mode.src : fileUrl(resource.url)}
          {...(!download && { target: '_blank', rel: 'noreferrer' })}
          className={cls}
        >
          {inner}
        </a>
      )}
      <ReportButton resource={resource} />
    </li>
  );
}

/** Tells the admin that a link is dead. */
function ReportButton({ resource }) {
  const { t } = useLang();
  const [sent, setSent] = useState(false);

  const report = async () => {
    if (!window.confirm(t('report.confirm').replace('{label}', resource.label))) return;
    try {
      await api.reportResource(resource.id);
      setSent(true);
    } catch (err) {
      window.alert(err.message);
    }
  };

  const label = t(sent ? 'report.sent' : 'report.open');
  return (
    <button
      type="button"
      onClick={report}
      disabled={sent}
      aria-label={label}
      title={label}
      className={`grid w-11 shrink-0 place-items-center transition-colors ${sent ? 'text-accent' : 'text-muted hover:text-danger'}`}
    >
      {sent ? <Check className="h-4 w-4" strokeWidth={2} /> : <Flag className="h-3.5 w-3.5" strokeWidth={1.9} />}
    </button>
  );
}
