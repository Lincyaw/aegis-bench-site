import * as Popover from '@radix-ui/react-popover';
import { clsx } from 'clsx';
import { Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useMatches } from 'react-router-dom';
import { useConsoleBenchmarks, useConsoleSession, useSettings, useSignOut } from '../../api/consoleClient';
import type { ConsoleUser } from '../../api/types';
import { BrandMark } from '../../components/shell/BrandMark';
import { LanguageSwitch } from '../../components/shell/LanguageSwitch';
import { NavIconOf } from '../../components/shell/NavIcons';
import { LocaleLink, LocaleNavigate } from '../../i18n/LocaleRouting';
import { useLocale, useLocalizedNavigate } from '../../i18n/localeContext';
import { groupedNumber, sitePath } from '../../i18n/locales';
import { fillsWindow } from '../../routes/address';
import { benchmarkSwitchPath } from '../../routes/benchmarkSwitch';
import { CONSOLE_PATH, benchmarkSectionOf, benchmarkSectionPath, signInPath } from '../../routes/console';
import { publicCounterpartOf } from '../../routes/publicCounterpart';
import { Loading } from '../../ui/content';
import { Button, ButtonLink, IconButton, Select } from '../../ui/controls';
import hint from '../../ui/hint.module.css';
import { LinkArrowIcon, MenuIcon, ThemeIcon } from '../../ui/icons';
import { toggleTheme } from '../../ui/theme';
import { BENCHMARK_NAV, WORKSPACE_CHOICE, WORKSPACE_NAV } from './consoleNav';
import { PublicCounterpartContext, type NamedCounterpart } from './publicSiteLink';
import styles from './ConsoleLayout.module.css';

/**
 * Every console page but the sign-in page: the bar along the top, the sidebar of the benchmark being read and the page.
 * A browser that has signed out goes to the sign-in page, which brings it back here. The link to the public site
 * leads where the page names, or else where its address tells.
 */
export function ConsoleLayout() {
  const session = useConsoleSession();
  const locale = useLocale();
  const { pathname, search } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [named, setNamed] = useState<NamedCounterpart>();
  const matches = useMatches();
  const benchmarkId = matches.at(-1)?.params.benchmarkId;
  const wide = fillsWindow(matches);
  if (!session.user) {
    return <LocaleNavigate replace to={signInPath(`${sitePath(locale, pathname)}${search}`)} />;
  }
  const publicSite = named?.page === pathname ? named.to : publicCounterpartOf(sitePath(locale, pathname));
  return (
    <PublicCounterpartContext.Provider value={setNamed}>
      <div className={styles.console} data-fills-window={wide ? '' : undefined}>
        <ConsoleBar user={session.user} publicSite={publicSite} menuOpen={menuOpen} onMenu={() => setMenuOpen(!menuOpen)} />
        <ConsoleSidebar benchmarkId={benchmarkId} publicSite={publicSite} open={menuOpen} onNavigate={() => setMenuOpen(false)} />
        <main className={styles.main}>
          <Suspense fallback={<Loading />}><Outlet /></Suspense>
        </main>
      </div>
    </PublicCounterpartContext.Provider>
  );
}

export function ConsoleBar({ user, publicSite, menuOpen, onMenu }: { user: ConsoleUser; publicSite: string; menuOpen: boolean; onMenu: () => void }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { pathname, search } = useLocation();
  const path = sitePath(locale, pathname);
  return (
    <header className={styles.bar}>
      <span className={styles.menuButton}><IconButton label={t('console.openMenu')} expanded={menuOpen} onClick={onMenu}><MenuIcon /></IconButton></span>
      <LocaleLink className={styles.brand} to={CONSOLE_PATH} aria-label={t('console.home')}>
        <BrandMark />
        <span className="t-small c-muted">{t('console.name')}</span>
      </LocaleLink>
      <div className={styles.end}>
        <ButtonLink variant="quiet" size="medium" className={styles.publicSite} to={publicSite}>{t('console.publicSite')}</ButtonLink>
        <LanguageSwitch path={path} search={search} />
        <IconButton label={t('site.toggleTheme')} onClick={toggleTheme} variant="quiet"><ThemeIcon /></IconButton>
        <AccountMenu user={user} />
      </div>
    </header>
  );
}

/** The account's initials; they open the account and the way to sign out. */
export function AccountMenu({ user }: { user: ConsoleUser }) {
  const { t } = useTranslation();
  const signOut = useSignOut();
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <IconButton label={t('console.account.menu', { account: user.account })} className={styles.avatar}>
          <span className="t-label">{user.initials}</span>
        </IconButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={clsx(hint.popover, styles.accountMenu)} align="end" sideOffset={8} collisionPadding={12}>
          <span className="t-micro c-faint">{t('console.account.signedInAs')}</span>
          <span className="t-label">{user.name}</span>
          <span className="t-mono c-muted">{user.account} · {t(`console.roles.${user.role}`)}</span>
          <Button variant="line" onClick={() => signOut.mutate()}>{t('console.account.signOut')}</Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/**
 * The workspace or the benchmark being read, which another can replace in the same section, filtered alike where the
 * filter means the same there, and its pages. On a narrow screen it is a drawer, which any choice closes. Where the bar
 * has no room for the link to the public site, the sidebar ends with it.
 */
export function ConsoleSidebar({ benchmarkId, publicSite, open, onNavigate }: { benchmarkId: string | undefined; publicSite: string; open: boolean; onNavigate: () => void }) {
  const { t } = useTranslation();
  const benchmarks = useConsoleBenchmarks();
  const { workspace } = useSettings();
  const locale = useLocale();
  const navigate = useLocalizedNavigate();
  const { pathname, search } = useLocation();
  const path = sitePath(locale, pathname);
  const current = benchmarkSectionOf(path);
  const benchmark = benchmarks.find(candidate => candidate.id === benchmarkId);
  return (
    <nav className={styles.sidebar} data-state={open ? 'open' : 'closed'} aria-label={t('console.mainNav')}>
      <Select
        label={t('console.context')}
        className={styles.context}
        choices={[{ value: WORKSPACE_CHOICE, label: workspace.name }, ...benchmarks.map(entry => ({ value: entry.id, label: `${entry.name} · ${entry.stage.name}` }))]}
        value={benchmarkId ?? WORKSPACE_CHOICE}
        onChange={next => { navigate(next === WORKSPACE_CHOICE ? CONSOLE_PATH : benchmarkSwitchPath(next, path, new URLSearchParams(search))); onNavigate(); }}
      />
      {!benchmarkId && WORKSPACE_NAV.map(group => (
        <div key={group.label ?? ''} className={styles.group}>
          {group.label && <span className={clsx(styles.groupLabel, 't-micro c-faint')}>{t(group.label)}</span>}
          <ul className={styles.items}>
            {group.sections.map(item => (
              <li key={item.path}>
                <LocaleLink className={styles.item} to={item.path} aria-current={item.path === path ? 'page' : undefined} onClick={onNavigate}>
                  <NavIconOf icon={item.icon} />
                  <span className="t-label">{t(item.label)}</span>
                </LocaleLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {benchmarkId && (
        <>
          {BENCHMARK_NAV.map(group => (
            <div key={group.label ?? ''} className={styles.group}>
              {group.label && <span className={clsx(styles.groupLabel, 't-micro c-faint')}>{t(group.label)}</span>}
              <ul className={styles.items}>
                {group.sections.map(item => (
                  <li key={item.section}>
                    <LocaleLink className={styles.item} to={benchmarkSectionPath(benchmarkId, item.section)} aria-current={item.section === current ? 'page' : undefined} onClick={onNavigate}>
                      <NavIconOf icon={item.icon} />
                      <span className="t-label">{t(item.label)}</span>
                      {item.count && benchmark && <span className="t-micro c-faint">{groupedNumber(locale, item.count(benchmark))}</span>}
                    </LocaleLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
      <ul className={clsx(styles.items, styles.publicSiteEntry)}>
        <li>
          <LocaleLink className={styles.item} to={publicSite} onClick={onNavigate}>
            <LinkArrowIcon />
            <span className="t-label">{t('console.publicSite')}</span>
          </LocaleLink>
        </li>
      </ul>
    </nav>
  );
}
