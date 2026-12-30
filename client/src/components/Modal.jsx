import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';

/** Dialog shell for the whiteboard. */
export default function Modal({ title, onClose, children }) {
  const { t } = useLang();
  const panel = useRef(null);

  useEffect(() => panel.current.focus(), []);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="card scroll-slim relative max-h-full w-full max-w-md overflow-y-auto p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('account.close')}
          className="absolute right-4 top-4 rounded-md p-1.5 text-muted transition hover:bg-accent-soft hover:text-accent"
        >
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
        <h2 className="text-xl font-semibold">{title}</h2>
        {children}
      </div>
    </div>,
    document.body
  );
}
