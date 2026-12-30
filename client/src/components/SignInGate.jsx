import { useLang } from '../lib/i18n.jsx';
import { useStudent } from '../lib/student.jsx';

/** Drop-in "sign in to use this" prompt for features that need a student account. */
export default function SignInGate({ label }) {
  const { t } = useLang();
  const { openAuth } = useStudent();

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted">{label || t('account.gateHint')}</p>
      <button type="button" onClick={openAuth} className="btn-primary">
        {t('account.signIn')}
      </button>
    </div>
  );
}
