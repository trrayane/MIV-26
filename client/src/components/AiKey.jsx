import { useId, useState } from 'react';
import { ArrowUpRight, KeyRound, Trash2 } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { AI_SERVICES, detectService, setAiKey, useAiKey } from '../lib/aiKey.js';

/** Lets a user add or remove their own AI key; the service is recognised from the key. */
export default function AiKey({ heading = true }) {
  const { t } = useLang();
  const saved = useAiKey();
  const id = useId();
  const [value, setValue] = useState('');
  const [chosen, setChosen] = useState('');

  const key = value.trim();
  const detected = detectService(key);

  const save = (e) => {
    e.preventDefault();
    setAiKey({ provider: chosen || detected, key });
    setValue('');
    setChosen('');
  };

  return (
    <div>
      {heading && (
        <p className="label flex items-center gap-1.5">
          <KeyRound className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          {t('ai.title')}
        </p>
      )}
      {saved ? (
        <div className="flex items-center gap-2">
          <span className="flex-1 truncate text-sm">
            {AI_SERVICES.find((s) => s.id === saved.provider)?.name} <span className="text-muted">•••• {saved.key.slice(-4)}</span>
          </span>
          <button type="button" onClick={() => setAiKey(null)} className="btn-ghost px-3 py-2 text-sm">
            <Trash2 className="h-4 w-4" strokeWidth={1.8} />
            {t('ai.remove')}
          </button>
        </div>
      ) : (
        <form onSubmit={save}>
          <p className="mb-3 text-sm text-muted">{t('ai.lead')}</p>
          <div className="flex gap-2">
            <input
              type="password"
              required
              pattern="\s*[!-~]{20,300}\s*"
              title={t('ai.format')}
              autoComplete="off"
              aria-label={t('ai.title')}
              placeholder={t('ai.placeholder')}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setChosen('');
              }}
              className="field min-w-0 flex-1"
            />
            <button type="submit" className="btn-primary">{t('ai.save')}</button>
          </div>
          {key.length >= 20 && (
            <div className="mt-3">
              <label htmlFor={id} className="mb-1.5 block text-sm text-muted">
                {t(detected ? 'ai.detected' : 'ai.unknown')}
              </label>
              <select id={id} required value={chosen || detected} onChange={(e) => setChosen(e.target.value)} className="field">
                <option value="" disabled>{t('ai.choose')}</option>
                {AI_SERVICES.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline"
          >
            {t('ai.get')}
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </a>
        </form>
      )}
    </div>
  );
}
