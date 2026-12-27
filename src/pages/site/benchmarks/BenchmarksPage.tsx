import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBenchmarks, useStages } from '../../../api/client';
import { benchmarkSites } from '../../../articles/library';
import { BenchmarkRow } from '../../../components/benchmark/BenchmarkList';
import { DataNotice } from '../../../components/benchmark/DataNotice';
import { BuildingDot, HalfDot, LifecycleMap } from '../../../components/lifecycle/LifecycleMap';
import { HALF_LABELS, benchmarkStageLabels, benchmarksAt } from '../../../components/lifecycle/stages';
import { stageName } from '../../../components/result/presentation';
import { BrandMark } from '../../../components/shell/BrandMark';
import { useLocale } from '../../../i18n/localeContext';
import { LocaleLink } from '../../../i18n/LocaleRouting';
import { stageAnchor, stagePath } from '../../../routes/site';
import { HintedHeading } from '../../../ui/content';
import { ChevronIcon, SmallPill, TextLink } from '../../../ui/controls';
import { InfoHint } from '../../../ui/hint';
import { NARROW_QUERY, useMediaQuery } from '../../../ui/media';
import styles from './BenchmarksPage.module.css';

/** The benchmarks grouped by the lifecycle stage they evaluate, with the stages still under construction. */
export function BenchmarksPage() {
  const { t } = useTranslation();
  const stages = useStages();
  const benchmarks = useBenchmarks();
  const sites = benchmarkSites(useLocale());
  const [mapOpen, setMapOpen] = useState(false);
  const narrow = useMediaQuery(NARROW_QUERY);
  const covered = stages.filter(stage => stage.benchmarks.length > 0);
  const building = stages.filter(stage => stage.benchmarks.length === 0);
  const sharedNotice = benchmarks.length > 0 && benchmarks.every(benchmark => benchmark.demo && !benchmark.scorecard?.simulated);
  return (
    <div className={clsx('page', styles.page)}>
      <header className={styles.head}>
        <HintedHeading rank="h1" className="t-display" title={t('benchmarks.title')} about={t('benchmarks.lead')} />
        {sharedNotice && !narrow && <DataNotice benchmark={benchmarks[0]} />}
        <SmallPill className={styles.mapButton} aria-expanded={mapOpen} onClick={() => setMapOpen(!mapOpen)}>
          <BrandMark width={36} />{t('benchmarks.stageMap')}<ChevronIcon />
        </SmallPill>
      </header>
      {covered.length > 0 && (
        <nav className={clsx(styles.stages, 't-small c-muted')} aria-label={t('landing.lifecycle')}>
          {covered.map(stage => (
            <LocaleLink key={stage.id} to={stagePath(stage.id)}><HalfDot half={stage.half} />{stageName(stage)}</LocaleLink>
          ))}
        </nav>
      )}
      {mapOpen && (
        <div className={styles.map}>
          <LifecycleMap stages={stages} labels={benchmarkStageLabels(stages)} />
          <ul className={clsx(styles.legend, 't-micro c-muted')}>
            <li><HalfDot half="dev" />{t('benchmarks.published')}</li>
            <li><BuildingDot />{t('benchmarks.building')}</li>
            <li><InfoHint label={t('ui.about', { subject: t('landing.lifecycle') })}>{t('benchmarks.mapHint')}</InfoHint></li>
          </ul>
        </div>
      )}
      {sites.length > 0 && (
        <nav aria-label={t('benchmarkSite.directory')} className={styles.legend}>
          {sites.map(site => <TextLink key={site.id} className="t-small" href={site.href} external>{t('benchmarkSite.open', { name: site.name })}</TextLink>)}
        </nav>
      )}
      <div className={styles.groups}>
        {covered.map((stage, index) => (
          <section key={stage.id} aria-labelledby={stageAnchor(stage.id)} data-half={stage.half}>
            <header className={styles.groupHead}>
              <h2 id={stageAnchor(stage.id)}>
                <span className={clsx(styles.number, 't-mono')}>{stage.id}</span>
                <span className="t-heading">{stage.name}</span>
              </h2>
              <span className="t-micro c-faint">
                {t(HALF_LABELS[stage.half])} · {t('benchmarks.count', { count: stage.benchmarks.length })}
                {sharedNotice && narrow && index === 0 && <> · <DataNotice benchmark={benchmarks[0]} /></>}
              </span>
            </header>
            {benchmarksAt(stage, benchmarks).map(benchmark => <BenchmarkRow key={benchmark.id} benchmark={benchmark} sharedNotice={sharedNotice} />)}
          </section>
        ))}
      </div>
      {building.length > 0 && (
        <section className={styles.building}>
          <HintedHeading rank="h2" className="t-label" title={t('benchmarks.building')} about={t('benchmarks.comingSoon')} />
          <p className="t-small c-muted">{building.map(stageName).join(' · ')}</p>
        </section>
      )}
    </div>
  );
}
