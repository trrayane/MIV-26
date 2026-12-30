import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, FolderOpen, LogOut, Pencil, Plus, Trash2, UploadCloud } from 'lucide-react';
import { api, getToken, setToken } from '../lib/api.js';
import { useLang } from '../lib/i18n.jsx';
import { DocumentViewer, KindIcon, Select, Skeleton, Toggle } from '../components/ui.jsx';
import DatePicker from '../components/DatePicker.jsx';
import { Underlined } from '../components/Doodle.jsx';
import { groupResources } from '../lib/resourceGroups.js';

const KINDS = ['drive', 'pdf', 'video', 'course', 'tool', 'reference', 'lab', 'platform'];
const CATEGORIES = ['cour', 'td', 'tp', 'exams'];

export default function Admin() {
  const { t } = useLang();
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!getToken()) return setChecking(false);
    api
      .me()
      .then(() => setAuthed(true))
      .catch(() => setToken(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <Shell>
        <div className="mx-auto max-w-md space-y-3">
          <Skeleton className="h-11 w-11 rounded-md" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </Shell>
    );
  }
  if (!authed) return <SignIn onSuccess={() => setAuthed(true)} />;
  return <Workspace onSignOut={() => { setToken(null); setAuthed(false); }} />;
}

function Shell({ children }) {
  return <div className="mx-auto max-w-7xl px-4 py-8 sm:px-5 sm:py-12">{children}</div>;
}

/* ------------------------------------------------------------- sign-in */

function SignIn({ onSuccess }) {
  const { t } = useLang();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { token } = await api.login(password);
      setToken(token);
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <div className="card mx-auto max-w-md p-6">
        <h1 className="text-2xl font-semibold">{t('admin.title')}</h1>
        <p className="mt-1.5 text-sm text-muted">{t('admin.loginIntro')}</p>

        <form onSubmit={submit} className="mt-6">
          <label className="label" htmlFor="pw">{t('admin.password')}</label>
          <input
            id="pw"
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
            autoComplete="current-password"
          />
          {error && <p className="mt-2 text-xs text-danger">{error}</p>}
          <button type="submit" disabled={busy || !password} className="btn-primary mt-4 w-full">
            {t('admin.signin')}
          </button>
        </form>

      </div>
    </Shell>
  );
}

/* ----------------------------------------------------------- workspace */

function Workspace({ onSignOut }) {
  const { t, pick } = useLang();
  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [activeCode, setActiveCode] = useState(null);
  const [course, setCourse] = useState(null);
  const [courseLoading, setCourseLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.adminCourses().then((rows) => {
      setCourses(rows);
      setCoursesLoading(false);
      if (rows.length) setActiveCode(rows[0].code);
    });
  }, []);

  useEffect(() => {
    if (!activeCode) return;
    setCourseLoading(true);
    api.course(activeCode).then((c) => {
      setCourse(c);
      setCourseLoading(false);
    });
  }, [activeCode]);

  const module = useRef(null);
  const openModule = (code) => {
    setActiveCode(code);
    module.current.scrollIntoView();
  };

  const refresh = () => activeCode && api.course(activeCode).then(setCourse);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2200);
  };

  const bySemester = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const filtered = needle
      ? courses.filter((c) => `${c.code} ${c.title_fr} ${c.title_en}`.toLowerCase().includes(needle))
      : courses;
    const map = new Map();
    for (const c of filtered) {
      if (!map.has(c.semester)) map.set(c.semester, []);
      map.get(c.semester).push(c);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [courses, search]);

  return (
    <Shell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold leading-tight"><Underlined>{t('admin.title')}</Underlined></h1>
          <p className="mt-1.5 max-w-lg text-sm text-muted">{t('admin.subtitle')}</p>
        </div>
        <button type="button" onClick={onSignOut} className="btn-ghost text-sm">
          <LogOut className="h-4 w-4" strokeWidth={1.8} />
          {t('admin.signout')}
        </button>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-6">
          <Submissions onChanged={() => { flash(t('admin.saved')); refresh(); }} />
          <Reports onOpen={openModule} />
          <SearchIndex />
          <AssistantToggle onChanged={(msg) => flash(msg)} />
          <AiHistory />
        </div>
        <div className="min-w-0 space-y-6">
          <SemesterManager onChanged={(msg) => flash(msg)} />
          <ExamManager courses={courses} onChanged={() => flash(t('admin.saved'))} />
        </div>
      </div>

      <div ref={module} className="mt-6 grid scroll-mt-20 gap-6 lg:grid-cols-[280px_1fr] lg:items-start">
        <nav aria-label={t('admin.pickCourse')} className="card scroll-slim max-h-[45vh] overflow-y-auto p-3 lg:sticky lg:top-24 lg:max-h-[70vh]">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.searchModule')}
            aria-label={t('admin.searchModule')}
            className="field mb-3"
          />
          {coursesLoading && (
            <div className="space-y-2 p-1">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          )}
          {!coursesLoading && bySemester.length === 0 && (
            <p className="px-2 py-1.5 text-sm text-muted">{t('search.empty')}</p>
          )}
          {bySemester.map(([number, rows]) => (
            <div key={number} className="mb-3 last:mb-0">
              <p className="px-2 py-1.5 text-xs text-muted">
                {t('sem.s')} {number}
              </p>
              <ul>
                {rows.map((row) => {
                  const active = row.code === activeCode;
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => setActiveCode(row.code)}
                        className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition ${
                          active ? 'bg-accent text-on-accent' : 'hover:bg-accent-soft'
                        }`}
                      >
                        <span className={`w-11 shrink-0 truncate text-xs font-semibold ${active ? 'text-on-accent' : 'text-accent'}`}>
                          {row.code}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{pick(row, 'title')}</span>
                        <span className={`text-xs ${active ? 'text-on-accent' : 'text-muted'}`}>
                          {row.resource_count}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="w-full min-w-0 space-y-6">
          {courseLoading && (
            <div className="space-y-6">
              <Skeleton className="h-24" />
              <Skeleton className="h-32" />
              <Skeleton className="h-56" />
            </div>
          )}
          {!courseLoading && course && (
            <>
              <CourseHeader course={course} />
              <ChapterManager course={course} onChanged={() => { flash(t('admin.saved')); refresh(); }} />
              <DriveField course={course} onSaved={(msg) => { flash(msg); refresh(); }} />
              <UploadFile course={course} onAdded={() => { flash(t('admin.saved')); refresh(); }} />
              <AddLink course={course} onAdded={() => { flash(t('admin.saved')); refresh(); }} />
              <LinkList course={course} onChanged={refresh} />
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {notice && (
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm text-canvas shadow-lift"
          >
            <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            {notice}
          </motion.p>
        )}
      </AnimatePresence>
    </Shell>
  );
}

function AssistantToggle({ onChanged }) {
  const { t } = useLang();
  const [enabled, setEnabled] = useState(null);

  useEffect(() => { api.assistantStatus().then((s) => setEnabled(s.enabled)); }, []);

  const toggle = async () => {
    const next = !enabled;
    setEnabled(next);
    await api.setAssistantEnabled(next);
    onChanged(t('admin.saved'));
  };

  if (enabled === null) return null;

  return (
    <section className="card flex w-full items-center p-5">
      <Toggle checked={enabled} onChange={toggle} label={t('admin.assistant')} />
      <div className="ml-3 flex-1">
        <h2 className="text-base font-semibold">{t('admin.assistant')}</h2>
        <p className="mt-0.5 text-xs text-muted">{t('admin.assistantHint')}</p>
      </div>
      <span className={`chip ml-3 flex-none ${enabled ? 'bg-accent-soft text-accent' : 'bg-canvas text-muted'}`}>
        {enabled ? t('admin.assistantOn') : t('admin.assistantOff')}
      </span>
    </section>
  );
}

function SemesterManager({ onChanged }) {
  const { t, pick } = useLang();
  const [semesters, setSemesters] = useState([]);
  const [open, setOpen] = useState(null);

  const load = () => api.adminSemesters().then(setSemesters);
  useEffect(() => { load(); }, []);

  const toggle = async (number, visible) => {
    await api.setSemesterVisibility(number, visible);
    load();
    onChanged(t('admin.saved'));
  };

  return (
    <section className="card w-full p-5">
      <h2 className="text-base font-semibold">{t('admin.semesters')}</h2>
      <p className="mt-1 text-xs text-muted">{t('admin.semestersHint')}</p>

      <ul className="mt-4 divide-y divide-hair border-t border-hair">
        {semesters.map((s) => (
          <li key={s.number}>
            <div className="flex items-center py-2.5">
              <Toggle checked={!!s.visible} onChange={() => toggle(s.number, !s.visible)} label={`${t('sem.s')} ${s.number}`} />
              <span className="ml-3 flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
                <span className="truncate">{pick(s, 'label')}</span>
                {!s.visible && (
                  <span className="chip shrink-0 bg-canvas text-muted">{t('admin.hidden')}</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setOpen(open === s.number ? null : s.number)}
                className="btn-ghost ml-2 flex-none px-3 text-xs sm:ml-3"
                title={t('admin.driveLinks')}
              >
                <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span className="hidden sm:inline">{t('admin.driveLinks')}</span>
              </button>
            </div>
            {open === s.number && (
              <div className="pb-5 pt-1">
                <SemesterDriveLinks semester={s.number} onAdded={() => onChanged(t('admin.saved'))} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CourseHeader({ course }) {
  const { pick, t } = useLang();
  return (
    <header className="card p-5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="chip bg-accent-soft text-accent">{course.code}</span>
        <span className="chip bg-canvas text-muted">{course.unit?.code}</span>
        <span className="chip bg-canvas text-muted">
          {t('sem.s')} {course.semester}
        </span>
      </div>
      <h2 className="mt-3 text-xl font-semibold">{pick(course, 'title')}</h2>
    </header>
  );
}

function DriveField({ course, onSaved }) {
  const { t } = useLang();
  const [value, setValue] = useState(course.drive_url || '');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setValue(course.drive_url || ''), [course.id, course.drive_url]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.setDrive(course.id, value.trim());
      onSaved(t('admin.saved'));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card p-5">
      <label className="label" htmlFor="drive">{t('admin.driveFolder')}</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <FolderOpen className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.8} aria-hidden="true" />
          <input
            id="drive"
            type="url"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://drive.google.com/drive/folders/…"
            className="field pl-10"
          />
        </div>
        <button type="button" onClick={save} disabled={busy} className="btn-primary sm:w-32">
          {t('admin.save')}
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">{t('admin.driveHint')}</p>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </section>
  );
}

function UploadFile({ course, onAdded }) {
  const { t, pick } = useLang();
  const empty = { category: 'cour', chapter_id: '', label: '' };
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm(empty);
    setFile(null);
  }, [course.id]);

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setError(t('admin.pickFile'));
    setBusy(true);
    setError(null);
    try {
      const data = new FormData();
      data.append('file', file);
      data.append('course_id', course.id);
      data.append('category', form.category);
      if (form.chapter_id) data.append('chapter_id', form.chapter_id);
      if (form.label) data.append('label', form.label);
      await api.uploadResource(data);
      setForm(empty);
      setFile(null);
      e.target.reset();
      onAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-5">
      <h3 className="text-base font-semibold">{t('admin.uploadFile')}</h3>
      <p className="mt-1 text-xs text-muted">{t('admin.uploadHint')}</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="category">{t('admin.category')}</label>
          <Select
            id="category"
            value={form.category}
            onChange={(v) => setForm({ ...form, category: v })}
            options={CATEGORIES.map((c) => ({ value: c, label: t(`group.${c}`) }))}
          />
        </div>
        <div>
          <label className="label" htmlFor="chapter-up">{t('admin.linkChapter')}</label>
          <Select
            id="chapter-up"
            value={form.chapter_id}
            onChange={(v) => setForm({ ...form, chapter_id: v })}
            options={[
              { value: '', label: t('admin.wholeCourse') },
              ...course.chapters.map((ch) => ({
                value: ch.id,
                label: `${String(ch.position).padStart(2, '0')} — ${pick(ch, 'title')}`,
              })),
            ]}
          />
        </div>
        <div>
          <label className="label" htmlFor="label-up">{t('admin.optionalName')}</label>
          <input
            id="label-up"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
            className="field"
            placeholder="Chapitre 1"
          />
        </div>
        <div>
          <label className="label" htmlFor="file">{t('admin.pickFile')}</label>
          <input
            id="file"
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="field file:mr-3 py-2 file:rounded file:border-0 file:bg-accent-soft file:px-2.5 file:py-0.5 file:text-accent"
          />
        </div>
      </div>

      {error && <p className="mt-3 text-xs text-danger">{error}</p>}

      <button type="submit" disabled={busy} className="btn-primary mt-4">
        <UploadCloud className="h-4 w-4" strokeWidth={2} />
        {busy ? t('admin.uploading') : t('admin.upload')}
      </button>
    </form>
  );
}

function SemesterDriveLinks({ semester, onAdded }) {
  const { t } = useLang();
  const empty = { label: '', url: '' };
  const [links, setLinks] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.semesterLinks(semester).then(setLinks);
  useEffect(() => {
    setForm(empty);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semester]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.createSemesterLink({ semester, label: form.label, url: form.url });
      setForm(empty);
      load();
      onAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm(t('admin.confirmDelete'))) return;
    await api.deleteSemesterLink(id);
    load();
    onAdded();
  };

  return (
    <section>
      <p className="text-sm font-semibold">
        {t('admin.driveLinks')} · {t('sem.s')} {semester}
      </p>
      <p className="mt-1 text-xs text-muted">{t('admin.driveLinksHint')}</p>

      {links.length > 0 && (
        <ul className="mt-3 divide-y divide-hair border-y border-hair">
          {links.map((l) => (
            <li key={l.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{l.label}</p>
                <p className="truncate text-xs text-muted">{l.url}</p>
              </div>
              <button
                type="button"
                onClick={() => remove(l.id)}
                aria-label={t('admin.delete')}
                className="rounded-md p-2 text-muted transition hover:bg-accent-soft hover:text-accent"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="drive-label">{t('admin.linkName')}</label>
          <input
            id="drive-label"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
            className="field"
            placeholder="Drive — Cours complet"
          />
        </div>
        <div>
          <label className="label" htmlFor="drive-url">{t('admin.linkUrl')}</label>
          <input
            id="drive-url"
            type="url"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            className="field"
            placeholder="https://drive.google.com/drive/folders/…"
          />
        </div>

        {error && <p className="sm:col-span-2 text-xs text-danger">{error}</p>}

        <button type="submit" disabled={busy} className="btn-primary sm:col-span-2">
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t('admin.addDriveLink')}
        </button>
      </form>
    </section>
  );
}

function AddLink({ course, onAdded }) {
  const { t, pick } = useLang();
  const empty = { label: '', url: '', kind: 'drive', chapter_id: '' };
  const [form, setForm] = useState(empty);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setForm(empty), [course.id]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.createResource({
        course_id: course.id,
        chapter_id: form.chapter_id ? Number(form.chapter_id) : null,
        label: form.label,
        url: form.url,
        kind: form.kind,
      });
      setForm(empty);
      onAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-5">
      <h3 className="text-base font-semibold">{t('admin.addLink')}</h3>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="label">{t('admin.linkName')}</label>
          <input
            id="label"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
            className="field"
            placeholder="Cours 01 — Introduction"
          />
        </div>
        <div>
          <label className="label" htmlFor="url">{t('admin.linkUrl')}</label>
          <input
            id="url"
            type="url"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            className="field"
            placeholder="https://drive.google.com/file/d/…"
          />
        </div>
        <div>
          <label className="label" htmlFor="kind">{t('admin.linkKind')}</label>
          <Select
            id="kind"
            value={form.kind}
            onChange={(v) => setForm({ ...form, kind: v })}
            options={KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) }))}
          />
        </div>
        <div>
          <label className="label" htmlFor="chapter">{t('admin.linkChapter')}</label>
          <Select
            id="chapter"
            value={form.chapter_id}
            onChange={(v) => setForm({ ...form, chapter_id: v })}
            options={[
              { value: '', label: t('admin.wholeCourse') },
              ...course.chapters.map((ch) => ({
                value: ch.id,
                label: `${String(ch.position).padStart(2, '0')} — ${pick(ch, 'title')}`,
              })),
            ]}
          />
        </div>
      </div>

      {error && <p className="mt-3 text-xs text-danger">{error}</p>}

      <button type="submit" disabled={busy} className="btn-primary mt-4">
        <Plus className="h-4 w-4" strokeWidth={2} />
        {t('admin.addLink')}
      </button>
    </form>
  );
}

function LinkList({ course, onChanged }) {
  const { t, pick } = useLang();
  const chapterName = (id) => {
    const ch = course.chapters.find((c) => c.id === id);
    return ch ? `${String(ch.position).padStart(2, '0')} — ${pick(ch, 'title')}` : t('admin.wholeCourse');
  };

  const remove = async (id) => {
    if (!window.confirm(t('admin.confirmDelete'))) return;
    await api.deleteResource(id);
    onChanged();
  };

  const groups = groupResources(course.resources);

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">{t('admin.existing')}</h3>
        <span className="text-xs tabular-nums text-muted">{course.resources.length}</span>
      </div>

      {course.resources.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t('admin.empty')}</p>
      ) : (
        <div className="mt-4 space-y-5">
          {groups.map(([key, list]) => (
            <div key={key}>
              <h4 className="mb-2 flex items-center gap-2 text-sm font-medium text-muted">
                <KindIcon kind={key === 'drive' ? 'drive' : list[0].kind} className="h-3.5 w-3.5" />
                {t(`group.${key}`)}
                <span>· {list.length}</span>
              </h4>
              <ul className="divide-y divide-hair border-y border-hair">
                {list.map((r) => (
                  <EditableResource
                    key={r.id}
                    resource={r}
                    course={course}
                    chapterName={chapterName}
                    onRemove={() => remove(r.id)}
                    onChanged={onChanged}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function EditableResource({ resource, course, chapterName, onRemove, onChanged }) {
  const { t, pick } = useLang();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ label: resource.label, url: resource.url, kind: resource.kind, chapter_id: resource.chapter_id ?? '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.updateResource(resource.id, {
        label: form.label,
        url: form.url,
        kind: form.kind,
        chapter_id: form.chapter_id ? Number(form.chapter_id) : null,
      });
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <li className="rounded-md bg-accent-soft p-3">
        <form onSubmit={save} className="grid gap-2.5 sm:grid-cols-2">
          <input
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
            className="field sm:col-span-2"
            placeholder={t('admin.linkName')}
          />
          <input
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            className="field sm:col-span-2"
            placeholder={t('admin.linkUrl')}
          />
          <Select
            value={form.kind}
            onChange={(v) => setForm({ ...form, kind: v })}
            options={KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) }))}
          />
          <Select
            value={form.chapter_id}
            onChange={(v) => setForm({ ...form, chapter_id: v })}
            options={[
              { value: '', label: t('admin.wholeCourse') },
              ...course.chapters.map((ch) => ({
                value: ch.id,
                label: `${String(ch.position).padStart(2, '0')} — ${pick(ch, 'title')}`,
              })),
            ]}
          />
          {error && <p className="text-xs text-danger sm:col-span-2">{error}</p>}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className="btn-primary flex-1 text-sm">
              <Check className="h-4 w-4" strokeWidth={2} />
              {t('admin.save')}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="btn-ghost text-sm">
              {t('admin.cancel')}
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{resource.label}</p>
        <p className="truncate text-xs text-muted">
          {chapterName(resource.chapter_id)} · {resource.url}
        </p>
      </div>
      {resource.origin === 'seeded' && (
        <span className="chip hidden bg-canvas text-muted sm:inline-flex">{t('admin.seeded')}</span>
      )}
      <button
        type="button"
        onClick={() => { setForm({ label: resource.label, url: resource.url, kind: resource.kind, chapter_id: resource.chapter_id ?? '' }); setEditing(true); }}
        aria-label={t('admin.edit')}
        title={t('admin.edit')}
        className="rounded-md p-2 text-muted transition hover:bg-accent-soft hover:text-accent"
      >
        <Pencil className="h-4 w-4" strokeWidth={1.8} />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t('admin.delete')}
        title={t('admin.delete')}
        className="rounded-md p-2 text-muted transition hover:bg-accent-soft hover:text-accent"
      >
        <Trash2 className="h-4 w-4" strokeWidth={1.8} />
      </button>
    </li>
  );
}

/* ------------------------------------------------------------- chapters */

function ChapterManager({ course, onChanged }) {
  const { t } = useLang();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ title_fr: '', title_en: '' });
  const [busy, setBusy] = useState(false);

  const add = async (e) => {
    e.preventDefault();
    if (!draft.title_fr.trim()) return;
    setBusy(true);
    try {
      await api.createChapter(course.id, { title_fr: draft.title_fr, title_en: draft.title_en || draft.title_fr });
      setDraft({ title_fr: '', title_en: '' });
      setAdding(false);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm(t('admin.confirmDeleteChapter'))) return;
    await api.deleteChapter(id);
    onChanged();
  };

  return (
    <section className="card p-5">
      <div className="flex items-center gap-2">
        <h3 className="text-base font-semibold">{t('admin.chapters')}</h3>
        <span className="ml-auto text-xs tabular-nums text-muted">{course.chapters.length}</span>
      </div>
      <p className="mt-1 text-xs text-muted">{t('admin.chaptersHint')}</p>

      {course.chapters.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t('admin.noChapters')}</p>
      ) : (
        <ol className="mt-4 divide-y divide-hair border-y border-hair">
          {course.chapters.map((ch) => (
            <ChapterItem key={ch.id} chapter={ch} onRemove={() => remove(ch.id)} onChanged={onChanged} />
          ))}
        </ol>
      )}

      {adding ? (
        <form onSubmit={add} className="mt-3 grid gap-2.5 rounded-md bg-accent-soft p-3 sm:grid-cols-2">
          <input
            autoFocus
            value={draft.title_fr}
            onChange={(e) => setDraft({ ...draft, title_fr: e.target.value })}
            className="field"
            placeholder={t('admin.chapterTitle')}
          />
          <input
            value={draft.title_en}
            onChange={(e) => setDraft({ ...draft, title_en: e.target.value })}
            className="field"
            placeholder={t('admin.chapterTitleEn')}
          />
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy || !draft.title_fr.trim()} className="btn-primary flex-1 text-sm">
              <Check className="h-4 w-4" strokeWidth={2} />
              {t('admin.save')}
            </button>
            <button type="button" onClick={() => setAdding(false)} className="btn-ghost text-sm">
              {t('admin.cancel')}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="btn-ghost mt-3 text-sm">
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t('admin.addChapter')}
        </button>
      )}
    </section>
  );
}

function ChapterItem({ chapter, onRemove, onChanged }) {
  const { t, pick } = useLang();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ title_fr: chapter.title_fr, title_en: chapter.title_en });
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.updateChapter(chapter.id, form);
      setEditing(false);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <li className="rounded-md bg-accent-soft p-3">
        <form onSubmit={save} className="grid gap-2.5 sm:grid-cols-2">
          <input value={form.title_fr} onChange={(e) => setForm({ ...form, title_fr: e.target.value })} className="field" placeholder={t('admin.chapterTitle')} />
          <input value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} className="field" placeholder={t('admin.chapterTitleEn')} />
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className="btn-primary flex-1 text-sm">
              <Check className="h-4 w-4" strokeWidth={2} />
              {t('admin.save')}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="btn-ghost text-sm">{t('admin.cancel')}</button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 py-2">
      <span className="w-5 shrink-0 text-sm tabular-nums text-muted">
        {chapter.position}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{pick(chapter, 'title')}</span>
      <button type="button" onClick={() => { setForm({ title_fr: chapter.title_fr, title_en: chapter.title_en }); setEditing(true); }} aria-label={t('admin.edit')} title={t('admin.edit')} className="rounded-md p-2 text-muted transition hover:bg-accent-soft hover:text-accent">
        <Pencil className="h-4 w-4" strokeWidth={1.8} />
      </button>
      <button type="button" onClick={onRemove} aria-label={t('admin.delete')} title={t('admin.delete')} className="rounded-md p-2 text-muted transition hover:bg-accent-soft hover:text-accent">
        <Trash2 className="h-4 w-4" strokeWidth={1.8} />
      </button>
    </li>
  );
}

/* ------------------------------------------------ documents from students */

function Submissions({ onChanged }) {
  const { t } = useLang();
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  const load = () => api.submissions().then(setRows);
  useEffect(() => { load(); }, []);

  const answer = (send, id) => async () => {
    setBusy(id);
    setError(null);
    try {
      await send(id);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
      load();
    }
  };

  return (
    <section className="card p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-semibold">{t('admin.submissions')}</h2>
        <span className="ml-auto text-xs tabular-nums text-muted">{rows.length}</span>
      </div>
      <p className="mt-1 text-xs text-muted">{t('admin.submissionsHint')}</p>
      {rows.length > 0 && (
        <ul className="mt-4 divide-y divide-hair border-t border-hair">
          {rows.map((r) => (
            <li key={r.id} className="py-3">
              <button type="button" onClick={() => setPreview({ label: r.label, url: r.url })} className="link break-words text-left text-sm">
                {r.label}
              </button>
              <p className="mt-0.5 text-xs text-muted">{r.course_code} · {r.student}</p>
              <div className="mt-2.5 flex gap-2">
                <button type="button" disabled={busy !== null} onClick={answer(api.acceptSubmission, r.id)} className="btn-primary py-2">
                  <Check className="h-4 w-4" strokeWidth={2} />
                  {t('admin.accept')}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => window.confirm(t('admin.confirmRefuse')) && answer(api.refuseSubmission, r.id)()}
                  className="btn-ghost py-2"
                >
                  {t('admin.refuse')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-3 text-xs text-danger">{error}</p>}
      <DocumentViewer resource={preview} onClose={() => setPreview(null)} />
    </section>
  );
}

/* ------------------------------------------------------------ dead links */

function Reports({ onOpen }) {
  const { t } = useLang();
  const [rows, setRows] = useState([]);

  const load = () => api.reports().then(setRows);
  useEffect(() => { load(); }, []);

  const clear = async (id) => {
    await api.clearReport(id);
    load();
  };

  return (
    <section className="card p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-semibold">{t('admin.reports')}</h2>
        <span className="ml-auto text-xs tabular-nums text-muted">{rows.length}</span>
      </div>
      <p className="mt-1 text-xs text-muted">{t('admin.reportsHint')}</p>
      {rows.length > 0 && (
        <ul className="mt-4 divide-y divide-hair border-t border-hair">
          {rows.map((r) => (
            <li key={r.id} className="py-3">
              <a href={r.url} target="_blank" rel="noreferrer" className="link break-words text-sm">{r.label}</a>
              <p className="mt-0.5 text-xs text-muted">{r.course_code} · {t('admin.reportCount').replace('{n}', r.count)}</p>
              <div className="mt-2.5 flex gap-2">
                <button type="button" onClick={() => onOpen(r.course_code)} className="btn-ghost py-2">
                  <Pencil className="h-4 w-4" strokeWidth={1.8} />
                  {t('admin.openModule')}
                </button>
                <button type="button" onClick={() => clear(r.id)} className="btn-ghost py-2">{t('admin.reportDone')}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------- search inside the PDFs */

function SearchIndex() {
  const { t } = useLang();
  const [counts, setCounts] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = () => api.searchIndex().then(setCounts);
  useEffect(() => { load(); }, []);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      let after = 0;
      while (after !== null) {
        ({ after } = await api.indexNext(after));
        await load();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!counts) return null;
  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold">{t('admin.searchIndex')}</h2>
      <p role="status" className="mt-1 text-sm">
        {t('admin.searchReady').replace('{n}', counts.ready)}
        {counts.scanned > 0 && ` · ${t('admin.searchScanned').replace('{n}', counts.scanned)}`}
        {counts.pending > 0 && ` · ${t('admin.searchPending').replace('{n}', counts.pending)}`}
      </p>
      <p className="mt-1 text-xs text-muted">{t('admin.searchHint')}</p>
      {counts.pending > 0 && (
        <button type="button" disabled={busy} onClick={run} className="btn-primary mt-3">
          {t(busy ? 'admin.searchRunning' : 'admin.searchRun')}
        </button>
      )}
      {error && <p role="alert" className="mt-3 text-xs text-danger">{error}</p>}
    </section>
  );
}

/* ------------------------------------------------------------- exam dates */

const EXAM_KINDS = ['exam', 'deadline', 'td', 'tp', 'other'];

function ExamManager({ courses, onChanged }) {
  const { t, pick } = useLang();
  const empty = { semester: 1, title_fr: '', date: '', kind: 'exam', course_code: '' };
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = () => api.adminExamDates().then(setRows);
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.createExamDate(form);
      setForm({ ...empty, semester: form.semester });
      load();
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm(t('admin.confirmDelete'))) return;
    await api.deleteExamDate(id);
    load();
    onChanged();
  };

  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold">{t('admin.examDates')}</h2>
      <p className="mt-1 text-xs text-muted">{t('admin.examDatesHint')}</p>

      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t('admin.noExams')}</p>
      ) : (
        <ul className="scroll-slim mt-4 max-h-80 divide-y divide-hair overflow-y-auto border-y border-hair">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{pick(r, 'title')}</span>
                <span className="block text-xs text-muted">
                  {[r.date, t(`examkind.${r.kind}`), `S${r.semester}`, r.course_code].filter(Boolean).join(' · ')}
                </span>
              </span>
              <button type="button" onClick={() => remove(r.id)} aria-label={t('admin.delete')} title={t('admin.delete')} className="rounded-md p-2 text-muted transition hover:bg-accent-soft hover:text-accent">
                <Trash2 className="h-4 w-4" strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="exam-title">{t('admin.examTitle')}</label>
          <input id="exam-title" value={form.title_fr} onChange={(e) => setForm({ ...form, title_fr: e.target.value })} className="field" placeholder="Examen final" />
        </div>
        <div>
          <span className="label">{t('admin.examDate')}</span>
          <DatePicker value={form.date} onChange={(date) => setForm({ ...form, date })} />
        </div>
        <div>
          <label className="label" htmlFor="exam-kind">{t('admin.examKind')}</label>
          <Select id="exam-kind" value={form.kind} onChange={(kind) => setForm({ ...form, kind })} options={EXAM_KINDS.map((k) => ({ value: k, label: t(`examkind.${k}`) }))} />
        </div>
        <div>
          <label className="label" htmlFor="exam-semester">{t('sem.s')}</label>
          <Select
            id="exam-semester"
            value={form.semester}
            onChange={(semester) => setForm({ ...form, semester, course_code: '' })}
            options={[1, 2, 3, 4].map((n) => ({ value: n, label: `${t('sem.s')} ${n}` }))}
          />
        </div>
        <div>
          <label className="label" htmlFor="exam-course">{t('admin.examModule')}</label>
          <Select
            id="exam-course"
            value={form.course_code}
            onChange={(course_code) => setForm({ ...form, course_code })}
            options={[
              { value: '', label: t('admin.examAll') },
              ...courses.filter((c) => c.semester === form.semester).map((c) => ({ value: c.code, label: `${c.code} — ${pick(c, 'title')}` })),
            ]}
          />
        </div>
        {error && <p role="alert" className="text-xs text-danger sm:col-span-2">{error}</p>}
        <button type="submit" disabled={busy || !form.title_fr.trim() || !form.date} className="btn-primary sm:col-span-2">
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t('admin.addExam')}
        </button>
      </form>
    </section>
  );
}

/* ------------------------------------------------------------- AI history */

function AiHistory() {
  const { t } = useLang();
  const [rows, setRows] = useState(null);
  const [openId, setOpenId] = useState(null);

  const load = () => api.aiQuestions(100).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    if (!window.confirm(t('admin.confirmDelete'))) return;
    await api.deleteAiQuestion(id);
    load();
  };

  return (
    <section className="card p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-semibold">{t('admin.aiHistory')}</h2>
        {rows && <span className="ml-auto text-xs tabular-nums text-muted">{rows.length}</span>}
      </div>
      <p className="mt-1 text-xs text-muted">{t('admin.aiHistoryHint')}</p>

      {!rows ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t('admin.aiEmpty')}</p>
      ) : (
        <ul className="scroll-slim mt-4 max-h-96 divide-y divide-hair overflow-y-auto border-t border-hair">
          {rows.map((r) => {
            const open = openId === r.id;
            return (
              <li key={r.id} className="py-3">
                <div className="flex items-start gap-3">
                  <span className="chip mt-0.5 shrink-0 bg-accent-soft text-accent">{r.course_code}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{r.question}</p>
                    <p className="mt-0.5 text-xs text-muted">{r.created_at}</p>
                    {open && r.answer && (
                      <p className="mt-2 whitespace-pre-wrap rounded-md bg-canvas p-3 text-sm leading-relaxed text-muted">{r.answer}</p>
                    )}
                    {r.answer && (
                      <button type="button" onClick={() => setOpenId(open ? null : r.id)} className="mt-2 text-xs text-accent hover:underline">
                        {open ? t('admin.aiHideAnswer') : t('admin.aiShowAnswer')}
                      </button>
                    )}
                  </div>
                  <button type="button" onClick={() => remove(r.id)} aria-label={t('admin.delete')} title={t('admin.delete')} className="rounded-md p-2 text-muted transition hover:bg-accent-soft hover:text-accent">
                    <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
