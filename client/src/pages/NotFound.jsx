import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { Underlined } from '../components/Doodle.jsx';

export default function NotFound() {
  const { t } = useLang();

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-7xl flex-col items-start justify-center px-4 py-16 sm:px-5">
      <h1 className="text-4xl font-bold leading-tight sm:text-5xl"><Underlined>{t('notfound.title')}</Underlined></h1>
      <p className="mt-3 leading-relaxed text-muted">{t('notfound.lead')}</p>
      <Link to="/" className="btn-primary mt-6">
        <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
        {t('notfound.back')}
      </Link>
    </div>
  );
}
