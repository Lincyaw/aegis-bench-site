import { clsx } from 'clsx';
import { Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useMatches, useParams } from 'react-router-dom';
import { useBenchmark } from '../../../api/client';
import { BenchmarkContext } from '../../../articles/benchmarkContext';
import type { BenchmarkConfig } from '../../../../framework';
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
export function BenchmarkSite({ site }: { site?: BenchmarkConfig & { id: string } }) {
  const { benchmarkId = site?.id ?? '' } = useParams();
  const benchmark = useBenchmark(benchmarkId);
  const locale = useLocale();
  const { t } = useTranslation();
  const wide = fillsWindow(useMatches());
  const links = standaloneLinks(site ? undefined : benchmark.id);
  const name = site?.name ?? benchmark.name;
  const hub = site ? (typeof site.hubUrl === 'string' ? site.hubUrl : site.hubUrl?.[locale]) : '/';
  return (
    <BenchmarkSiteContext.Provider value={links}>
      <BenchmarkContext.Provider value={site?.name ? { ...benchmark, name } : benchmark}>
        <div data-half={benchmark.stage.half}>
          <BenchmarkNav links={links} name={name} hub={hub} logo={site?.logo} navigation={site?.navigation} />
          <main>
            <Suspense fallback={<div className="page"><Loading /></div>}><Outlet /></Suspense>
          </main>
          {!wide && (
            <footer className={clsx('page', styles.footer)}>
              <LocaleLink to={links.home} className="t-label">{name}</LocaleLink>
              {hub && (site
                ? <TextLink href={hub} external className="t-small">{t('benchmarkSite.explore')}</TextLink>
                : <TextLink to={hub} className="t-small">{t('benchmarkSite.explore')}</TextLink>)}
            </footer>
          )}
        </div>
      </BenchmarkContext.Provider>
    </BenchmarkSiteContext.Provider>
  );
}

export function BenchmarkNav({ name, links, hub, logo, navigation }: {
  name: string; links: BenchmarkLinks; hub?: string; logo?: string; navigation?: BenchmarkConfig['navigation'];
}) {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const path = sitePath(useLocale(), pathname);
  const pages = {
    home: { to: links.home, label: t('benchmarkSite.overview'), short: undefined, icon: undefined },
    runs: { to: links.runs(), label: t('benchmarkSite.records'), short: t('runs.tasks'), icon: <StepListIcon /> },
    leaderboard: { to: links.leaderboard(), label: t('leaderboard.title'), short: undefined, icon: <MetricsIcon /> },
  };
  const tabs = navigation ?? ['home', 'runs', 'leaderboard'];
  const directory = path.endsWith('/') ? path : `${path}/`;
  const current = Object.values(pages).find(page => page.to === directory);
  const active = current ?? pages.runs;
  const title = active.to === links.home ? name : `${current?.label ?? t('tasks.files')} · ${name}`;
  const network = { className: clsx('t-small', styles.network), 'aria-label': t('benchmarkSite.network'), title: t('benchmarkSite.network') };
  const mark = <><BrandMark width={28} /><span className={styles.long}>Aegis Bench</span></>;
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
      <LocaleLink to={links.home} className={clsx(styles.name, 't-bench')} title={name}>
        {logo && <img className={styles.logo} src={logo} alt="" />}{name}
      </LocaleLink>
      {tabs.length > 0 && <nav aria-label={t('site.mainNav')}>
        <TabRow current={active.to} className={styles.tabs}>
          {tabs.map(key => pages[key]).map(page => (
            <LocaleLink key={page.to} to={page.to} data-tab={page.to} className={clsx(styles.tab, page === pages.home && styles.overview, 't-label')}
              aria-current={page.to === active.to ? 'page' : undefined} aria-label={page.label} title={page.label}>
              <span className={page.short ? styles.long : undefined}>{page.label}</span>
              {page.short && <span className={styles.short}>{page.short}</span>}
              {page.icon}
            </LocaleLink>
          ))}
        </TabRow>
      </nav>}
      <div className={styles.controls}>
        <CopyButton compact label={t('benchmarkSite.share')} text={() => window.location.href} />
        <LanguageSwitch path={path} search={search} />
        <IconButton label={t('site.toggleTheme')} onClick={toggleTheme} variant="quiet"><ThemeIcon /></IconButton>
        {hub && (hub === '/' ? <LocaleLink to={hub} {...network}>{mark}</LocaleLink> : <a href={hub} {...network}>{mark}</a>)}
      </div>
    </header>
  );
}
