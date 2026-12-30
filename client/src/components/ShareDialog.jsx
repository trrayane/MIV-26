import { useState } from 'react';
import { Check, Copy, Link2, LogOut, Users } from 'lucide-react';
import { renderSVG } from 'uqr';
import { useLang } from '../lib/i18n.jsx';
import Modal from './Modal.jsx';

/** Live session and view-link controls for the whiteboard. */
export default function ShareDialog({ link, roomUrl, username, onRename, onStart, onStop, onCreateLink, onClose }) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const run = (action) => async () => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t('draw.shareTitle')} onClose={onClose}>
      {link ? (
        <>
          <p className="mt-1.5 text-sm text-muted">{t('draw.linkLead')}</p>
          <CopyLink url={link} />
        </>
      ) : (
        <>
          <p className="mt-1.5 text-sm text-muted">{t('draw.roomLead')}</p>
          <label className="label mt-5" htmlFor="draw-name">{t('draw.name')}</label>
          <input
            id="draw-name"
            className="field"
            maxLength={40}
            value={username}
            onChange={(e) => onRename(e.target.value)}
          />
          {roomUrl ? (
            <>
              <CopyLink url={roomUrl} />
              <button type="button" disabled={busy} onClick={run(onStop)} className="btn-ghost mt-3 w-full">
                <LogOut className="h-4 w-4" strokeWidth={1.8} />
                {t('draw.stop')}
              </button>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={run(onStart)} className="btn-primary mt-4 w-full">
              <Users className="h-4 w-4" strokeWidth={1.8} />
              {t('draw.start')}
            </button>
          )}
          <div className="rule my-5" />
          <p className="text-sm text-muted">{t('draw.linkLead')}</p>
          <button type="button" disabled={busy} onClick={run(onCreateLink)} className="btn-ghost mt-3 w-full">
            <Link2 className="h-4 w-4" strokeWidth={1.8} />
            {t('draw.createLink')}
          </button>
        </>
      )}
      {error && <p role="alert" className="mt-3 text-xs text-danger">{error}</p>}
    </Modal>
  );
}

function CopyLink({ url }) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);

  return (
    <div className="mt-4">
      <input readOnly value={url} aria-label={t('draw.copy')} onFocus={(e) => e.target.select()} className="field font-mono" />
      <button
        type="button"
        className="btn-primary mt-3 w-full"
        onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => {})}
      >
        {copied ? <Check className="h-4 w-4" strokeWidth={2.5} /> : <Copy className="h-4 w-4" strokeWidth={1.8} />}
        {t(copied ? 'draw.copied' : 'draw.copy')}
      </button>
      <img
        className="mx-auto mt-4 h-40 w-40 rounded-md"
        alt={t('draw.qr')}
        src={`data:image/svg+xml,${encodeURIComponent(renderSVG(url))}`}
      />
    </div>
  );
}
