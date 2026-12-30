import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, Send, X } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { api } from '../lib/api.js';
import { useBackClose } from '../lib/useBackClose.js';
import { useStudent } from '../lib/student.jsx';
import ModulePicker from './ModulePicker.jsx';
import { useAiKey } from '../lib/aiKey.js';
import AiKey from './AiKey.jsx';
import SignInGate from './SignInGate.jsx';

export default function AssistantWidget({ curriculum, semester }) {
  const { t, lang } = useLang();
  const { student } = useStudent();
  const aiKey = useAiKey();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  useBackClose(open, () => setOpen(false));
  const [code, setCode] = useState('');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.assistantStatus().then((s) => setEnabled(s.enabled)).catch(() => setEnabled(false));
  }, []);

  const courses = useMemo(
    () => (curriculum ?? []).flatMap((s) => s.units.flatMap((u) => u.courses)),
    [curriculum]
  );

  useEffect(() => {
    if (!courses.length) return setCode('');
    if (!courses.some((c) => c.code === code)) {
      setCode(courses[0].code);
      setMessages([]);
    }
  }, [courses, code]);

  if (!enabled) return null;

  const ask = async (e) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy || !code) return;
    setBusy(true);
    setError(null);
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setQuestion('');
    try {
      const { answer } = await api.askAssistant(code, q, lang);
      setMessages((m) => [...m, { role: 'assistant', text: answer }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {createPortal(
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={t('assistant.title')}
          title={t('assistant.title')}
          aria-expanded={open}
          className={`btn px-3 ${open ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink'}`}
        >
          <MessageCircle className="h-4 w-4" strokeWidth={2} />
          <span className="hidden md:inline">{t('assistant.short')}</span>
        </button>,
        document.getElementById('assistant-slot')
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-label={t('assistant.title')}
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            className={`card fixed inset-x-4 top-[4.5rem] z-40 flex flex-col p-5 shadow-lift sm:left-auto sm:right-5 sm:w-full ${
              student && aiKey ? 'h-[80dvh] max-h-[720px] sm:max-w-lg' : 'sm:max-w-sm'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{t('assistant.title')}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('detail.close')}
                className="-mr-1.5 rounded-xl p-2 text-muted transition-colors hover:bg-accent-soft hover:text-accent"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            {!student ? (
              <div className="mt-1">
                <SignInGate />
              </div>
            ) : !aiKey ? (
              <div className="mt-5">
                <AiKey />
              </div>
            ) : (
              <>
                <p className="mt-1 text-xs text-muted">
                  {semester === 0 ? t('stats.whole') : `${t('sem.s')} ${semester}`} · {courses.length} {t('assistant.modules')}
                </p>

                <div className="mt-3">
                  <ModulePicker courses={courses} code={code} onChange={(c) => { setCode(c); setMessages([]); }} />
                </div>

                <div className="scroll-slim mt-3 min-h-[80px] flex-1 space-y-3 overflow-y-auto">
                  {messages.length === 0 && (
                    <p className="text-xs text-muted">{t('assistant.hint')}</p>
                  )}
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

                <form onSubmit={ask} className="mt-3 flex items-center gap-2">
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
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
