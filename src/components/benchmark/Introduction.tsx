import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { BenchmarkDetail } from '../../api/types';
import type { BenchmarkLinks } from '../../routes/benchmarkLinks';
import { FactList } from '../../ui/content';
import { ButtonLink, TextLink } from '../../ui/controls';
import { InfoHint } from '../../ui/hint';
import { NARROW_QUERY, useMediaQuery } from '../../ui/media';
import { DataNotice } from './DataNotice';
import styles from './Introduction.module.css';

export function BenchmarkFacts({ benchmark }: { benchmark: BenchmarkDetail }) {
  const { t } = useTranslation();
  return (
    <FactList layout="stacked" facts={[
      { label: t('benchmarks.facts.tasks'), value: t('benchmarks.tasks', { count: benchmark.taskCount }) },
      { label: t('benchmarks.facts.metric'), value: benchmark.metric.name },
      { label: t('benchmarks.facts.combinations'), value: t('benchmarks.combinations', { count: benchmark.combinationCount }) },
      { label: t('benchmarks.facts.runsPerTask'), value: (benchmark.runsPerTaskVariants ?? [benchmark.runsPerTask]).map(count => t('benchmarks.times', { count })).join(' / ') },
    ]} />
  );
}

export function BenchmarkEdition({ benchmark, hideNotice }: { benchmark: BenchmarkDetail; hideNotice?: boolean }) {
  const { t } = useTranslation();
  return (
    <p className={clsx(styles.version, 't-micro c-faint')}>
      {!hideNotice && <DataNotice benchmark={benchmark} />}
      <span>{benchmark.version}</span>
      <span>{t('benchmarks.updated', { date: benchmark.updatedOn })}</span>
    </p>
  );
}

/** The optional opening block. Its companion can be a recorded trajectory, an illustration or the author's own content. */
export function Introduction({ benchmark, links, title, summary, children }: {
  benchmark: BenchmarkDetail; links: BenchmarkLinks; title?: string; summary?: string; children?: ReactNode;
}) {
  const { t } = useTranslation();
  const narrow = useMediaQuery(NARROW_QUERY);
  const { metric, taskCount, combinationCount, runsPerTask, runsPerTaskVariants } = benchmark;
  const counts = runsPerTaskVariants ?? [runsPerTask];
  return (
    <>
      <header className={clsx(styles.intro, children && styles.pair)}>
        <div className={styles.text}>
          <h1 className={styles.title}>{title ?? benchmark.name}</h1>
          <p className="t-lead c-muted">{summary ?? benchmark.summary}</p>
          <ul className={clsx(styles.facts, 't-small c-muted')}>
            <li>{t('benchmarkSite.taskCount', { count: taskCount })}</li>
            <li>{t('benchmarkSite.combinationCount', { count: combinationCount })}</li>
            <li>{t('benchmarkSite.runsPerTask', { count: counts.at(-1), counts: counts.join(' / ') })}</li>
            <li>
              {metric.name}
              <InfoHint label={t('ui.about', { subject: metric.name })}>
                {!benchmark.scorecard && !runsPerTaskVariants && <p>{t('leaderboard.note', { count: runsPerTask, metric: metric.name })}</p>}
                <p>{t(metric.higherIsBetter ? 'leaderboard.descending' : 'leaderboard.ascending', { metric: metric.name })}</p>
              </InfoHint>
            </li>
          </ul>
          <div className={styles.actions}>
            <ButtonLink variant="solid" to={links.runs()}>{t('benchmarkSite.browse')}</ButtonLink>
            {combinationCount > benchmark.topFive.length && (
              <TextLink className="t-small" to={links.leaderboard()}>{t('benchmarks.viewLeaderboard')}</TextLink>
            )}
            {narrow && <DataNotice benchmark={benchmark} />}
          </div>
        </div>
        {children && <div className={styles.feature}>{children}</div>}
      </header>
      <BenchmarkEdition benchmark={benchmark} hideNotice={narrow} />
    </>
  );
}
