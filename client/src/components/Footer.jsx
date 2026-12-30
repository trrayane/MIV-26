import { Link } from 'react-router-dom';
import { Github, Globe, Linkedin } from 'lucide-react';

const SOCIALS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/rayane-terki-334b19378/', Icon: Linkedin },
  { label: 'GitHub', href: 'https://github.com/trrayane', Icon: Github },
  { label: 'Portfolio', href: 'https://portdolio-beta.vercel.app/', Icon: Globe },
];
import { useLang } from '../lib/i18n.jsx';
import Logo from './Logo.jsx';

export default function Footer({ program }) {
  const { t } = useLang();
  const l = program?.links ?? {};

  const quick = [
    [t('footer.ent'), l.ent],
    [t('footer.virtual'), l.campusVirtuel],
    [t('footer.schedule'), l.emploiDuTemps],
    [t('footer.exams'), l.examens],
    [t('footer.library'), l.bibliotheque],
    [t('footer.pfe'), l.pfe],
  ].filter(([, href]) => Boolean(href));

  return (
    <footer className="mt-20 border-t border-hair bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-5 md:grid-cols-[1.2fr_1fr]">
        <div>
          <Logo className="h-10" />
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">{t('hero.university')}</p>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">{t('footer.note')}</p>
        </div>

        <nav aria-label={t('footer.links')}>
          <h2 className="font-semibold">{t('footer.links')}</h2>
          <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
            {quick.map(([label, href]) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noreferrer" className="inline-block py-1.5 text-sm text-muted transition-colors hover:text-ink">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-hair">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-3 text-sm text-muted sm:px-5">
          <span>© {new Date().getFullYear()} Rayane Terki</span>
          <div className="-mx-2.5 flex items-center gap-1">
            <Link to="/admin" className="p-2.5 transition-colors hover:text-ink">
              {t('nav.admin')}
            </Link>
            {SOCIALS.map(({ label, href, Icon }) => (
              <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} title={label} className="p-2.5 transition-colors hover:text-ink">
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
