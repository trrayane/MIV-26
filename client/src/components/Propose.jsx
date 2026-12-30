import { useState } from 'react';
import { Upload } from 'lucide-react';
import { api } from '../lib/api.js';
import { useLang } from '../lib/i18n.jsx';
import { useStudent } from '../lib/student.jsx';
import SignInGate from './SignInGate.jsx';
import { Select } from './ui.jsx';

const MAX_BYTES = 4 * 1024 * 1024; // the server's limit

/** Lets a student send a document for this module; it appears once the admin accepts it. */
export default function Propose({ course }) {
  const { t } = useLang();
  const { student } = useStudent();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('cour');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (data.get('file').size > MAX_BYTES) return setError(t('propose.tooLarge'));
    data.append('course_id', course.id);
    data.append('category', category);
    setBusy(true);
    setError(null);
    try {
      await api.proposeDocument(data);
      form.reset();
      setSent(true);
      setOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <button type="button" onClick={() => { setOpen((o) => !o); setSent(false); }} aria-expanded={open} className="btn-ghost w-full">
        <Upload className="h-4 w-4" strokeWidth={1.9} />
        {t('propose.title')}
      </button>
      {sent && <p role="status" className="mt-3 text-sm font-medium text-accent">{t('propose.sent')}</p>}
      {open && (
        <div className="card mt-3 p-5">
          {!student ? (
            <SignInGate label={t('propose.signIn')} />
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <p className="text-sm text-muted">{t('propose.lead')}</p>
              <div>
                <label className="label" htmlFor="propose-title">{t('propose.name')}</label>
                <input id="propose-title" name="title" required minLength={2} maxLength={120} placeholder={t('propose.example')} className="field" />
              </div>
              <div>
                <label className="label" htmlFor="propose-category">{t('admin.category')}</label>
                <Select
                  id="propose-category"
                  value={category}
                  onChange={setCategory}
                  options={['cour', 'td', 'tp', 'exams'].map((c) => ({ value: c, label: t(c === 'cour' ? 'propose.course' : `group.${c}`) }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="propose-file">{t('propose.file')}</label>
                <input
                  id="propose-file"
                  name="file"
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,.ppt,.pptx"
                  className="field py-2 file:mr-3 file:rounded file:border-0 file:bg-accent-soft file:px-2.5 file:py-0.5 file:text-accent"
                />
              </div>
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              <button type="submit" disabled={busy} className="btn-primary w-full">
                {t(busy ? 'admin.uploading' : 'propose.send')}
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
