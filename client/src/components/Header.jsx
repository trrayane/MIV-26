import { Link, useLocation } from 'react-router-dom';
import { PenTool, ScrollText } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { LangToggle, ThemeToggle } from './ui.jsx';
import Logo from './Logo.jsx';
import AccountButton from './AccountButton.jsx';

export default function TopBar() {
  const { t } = useLang();
  const { pathname } = useLocation();
  const onAdmin = pathname.startsWith('/admin');
  const onDraw = pathname === '/draw';

  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-canvas">
      <div className={`mx-auto flex h-14 items-center gap-2 px-4 sm:gap-4 ${onDraw ? '' : 'max-w-7xl sm:px-5'}`}>
        <Link to="/" className="shrink-0">
          <Logo mark className="h-9 min-[440px]:hidden" />
          <Logo className="hidden h-9 min-[440px]:block" />
        </Link>

        <nav className="ml-auto flex shrink-0 items-center min-[360px]:gap-1">
          {onAdmin && (
            <Link to="/" aria-label={t('admin.backToHub')} className="btn px-3 text-muted hover:text-ink">
              <ScrollText className="h-4 w-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">{t('admin.backToHub')}</span>
            </Link>
          )}
          <Link
            to="/draw"
            aria-label={t('nav.draw')}
            title={t('nav.draw')}
            aria-current={onDraw ? 'page' : undefined}
            className={`btn px-3 ${onDraw ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink'}`}
          >
            <PenTool className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">{t('nav.draw')}</span>
          </Link>
          <span id="assistant-slot" className="contents" />
          <ThemeToggle />
          <LangToggle />
          {!onAdmin && <AccountButton />}
        </nav>
      </div>
    </header>
  );
}
