import { clsx } from 'clsx';
import { Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useMatches, useParams } from 'react-router-dom';
import { useBenchmark } from '../../../api/client';
import { BenchmarkContext } from '../../../articles/benchmarkContext';
import { BenchmarkSiteContext } from '../../../components/benchmark/links';
import { BrandMark } from '../../../components/shell/BrandMark';
import { LanguageSwitch } from '../../../components/shell/LanguageSwitch';
import { LocaleLink } from '../../../i18n/LocaleRouting';
import { useLocale } from '../../../i18n/localeContext';
import { sitePath } from '../../../i18n/locales';
import { fillsWindow } from '../../../routes/address';
import { standaloneLinks, type BenchmarkLinks } from '../../../routes/benchmarkLinks';
import { Loading } from '../../../ui/content';
import { CopyButton, IconButton, TextLink } from '../../../ui/controls';
import { MetricsIcon, StepListIcon, ThemeIcon } from '../../../ui/icons';
import { TabRow } from '../../../ui/navigation';
import { toggleTheme } from '../../../ui/theme';
import styles from './BenchmarkSite.module.css';

/** A public benchmark has its own navigation, even when a visitor starts at an individual step. */
export function BenchmarkSite() {
  const { benchmarkId = '' } = useParams();
  const benchmark = useBenchmark(benchmarkId);
  const { t } = useTranslation();
  const wide = fillsWindow(useMatches());
  const links = standaloneLinks(benchmark.id);
  return (
    <BenchmarkSiteContext.Provider value={links}>
      <BenchmarkContext.Provider value={benchmark}>
        <div data-half={benchmark.stage.half}>
          <BenchmarkNav links={links} name={benchmark.name} />
          <main>
            <Suspense fallback={<div className="page"><Loading /></div>}><Outlet /></Suspense>
          </main>
          {!wide && (
            <footer className={clsx('page', styles.footer)}>
              <LocaleLink to={links.home} className="t-label">{benchmark.name}</LocaleLink>
              <TextLink to="/" className="t-small">{t('benchmarkSite.explore')}</TextLink>
            </footer>
          )}
        </div>
      </BenchmarkContext.Provider>
    </BenchmarkSiteContext.Provider>
  );
}

export function BenchmarkNav({ name, links }: { name: string; links: BenchmarkLinks }) {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const path = sitePath(useLocale(), pathname);
  const pages = [
    { to: links.home, label: t('benchmarkSite.overview') },
    { to: links.runs(), label: t('benchmarkSite.records'), short: t('runs.tasks'), icon: <StepListIcon /> },
    { to: links.leaderboard(), label: t('leaderboard.title'), icon: <MetricsIcon /> },
  ];
  const directory = path.endsWith('/') ? path : `${path}/`;
  const current = pages.find(page => page.to === directory);
  const active = current ?? pages[1];
  const title = active.to === links.home ? name : `${current?.label ?? t('tasks.files')} · ${name}`;
  useEffect(() => {
    document.title = title;
    return () => {
      if (document.title === title) {
        document.title = t('site.title');
      }
    };
  }, [t, title]);
  return (
    <header className={styles.header}>
      <LocaleLink to={links.home} className={clsx(styles.name, 't-bench')} title={name}>{name}</LocaleLink>
      <nav aria-label={t('site.mainNav')}>
        <TabRow current={active.to} className={styles.tabs}>
          {pages.map(page => (
            <LocaleLink key={page.to} to={page.to} data-tab={page.to} className={clsx(styles.tab, 't-label')}
              aria-current={page.to === active.to ? 'page' : undefined} aria-label={page.label} title={page.label}>
              <span className={page.short ? styles.long : undefined}>{page.label}</span>
              {page.short && <span className={styles.short}>{page.short}</span>}
              {page.icon}
            </LocaleLink>
          ))}
        </TabRow>
      </nav>
      <div className={styles.controls}>
        <CopyButton compact label={t('benchmarkSite.share')} text={() => window.location.href} />
        <LanguageSwitch path={path} search={search} />
        <IconButton label={t('site.toggleTheme')} onClick={toggleTheme} variant="quiet"><ThemeIcon /></IconButton>
        <LocaleLink to="/" className={clsx('t-small', styles.network)} aria-label={t('benchmarkSite.network')} title={t('benchmarkSite.network')}>
          <BrandMark width={28} /><span className={styles.long}>Aegis Bench</span>
        </LocaleLink>
      </div>
    </header>
  );
}
