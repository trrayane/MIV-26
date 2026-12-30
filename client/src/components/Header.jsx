import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, PenTool, ScrollText } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';
import { LangToggle, ThemeToggle } from './ui.jsx';
import Logo from './Logo.jsx';
import AccountButton from './AccountButton.jsx';

export function TopBar() {
  const { t } = useLang();
  const { pathname } = useLocation();
  const onAdmin = pathname.startsWith('/admin');
  const onDraw = pathname === '/draw';

  return (
    <header className="sticky top-0 z-40 border-b border-hair bg-surface">
      <div className={`mx-auto flex h-14 items-center gap-2 px-4 sm:gap-4 ${onDraw ? '' : 'max-w-6xl sm:px-5'}`}>
        <Link to="/" className="shrink-0">
          <Logo className="h-9" />
        </Link>

        <nav className="ml-auto flex shrink-0 items-center gap-1">
          {onAdmin && (
            <Link to="/" className="btn hidden px-3 text-muted hover:text-ink sm:inline-flex">
              <ScrollText className="h-4 w-4" strokeWidth={1.75} />
              {t('admin.backToHub')}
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
          <ThemeToggle />
          <LangToggle />
          <AccountButton />
        </nav>
      </div>
    </header>
  );
}

export function Hero({ program, children }) {
  const { t } = useLang();
  const links = program?.links ?? {};

  return (
    <div>
      <h1 className="text-4xl font-bold leading-tight sm:text-5xl">{t('hero.title')}</h1>
      <p className="mt-3 max-w-xl leading-relaxed text-muted">{t('hero.lead')}</p>
      <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {[
          [t('hero.fiche'), links.ficheTechnique],
          [t('hero.cahier'), links.cahierDesCharges],
        ].map(([label, href]) => (
          <a key={label} href={href} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">
            {label}
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </a>
        ))}
      </p>
      {children}
    </div>
  );
}
