import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { BenchmarkDetail } from '../../api/types';
import type { BenchmarkLinks } from '../../routes/benchmarkLinks';
import { FactList, Tag } from '../../ui/content';
import { ButtonLink } from '../../ui/controls';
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

export function BenchmarkEdition({ benchmark }: { benchmark: BenchmarkDetail }) {
  const { t } = useTranslation();
  return (
    <p className={clsx(styles.version, 't-micro c-faint')}>
      <DataNotice benchmark={benchmark} />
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
  return (
    <header className={clsx(styles.intro, children && styles.pair)}>
      <div className={styles.text}>
        <div className={clsx(styles.edition, 't-micro c-muted')}>
          {title && title !== benchmark.name && <span className={clsx(styles.name, 't-bench')}>{benchmark.name}</span>}
          <Tag>{benchmark.version}</Tag>
          <span>{t('benchmarks.updated', { date: benchmark.updatedOn })}</span>
        </div>
        <h1 className={styles.title}>{title ?? benchmark.name}</h1>
        <p className="t-lead c-muted">{summary ?? benchmark.summary}</p>
        <BenchmarkFacts benchmark={benchmark} />
        <div className={styles.actions}>
          <ButtonLink variant="solid" to={links.runs()}>{t('benchmarkSite.browse')}</ButtonLink>
          {benchmark.combinationCount > benchmark.topFive.length && (
            <ButtonLink variant="line" to={links.leaderboard()}>{t('benchmarks.viewLeaderboard')}</ButtonLink>
          )}
        </div>
      </div>
      {children && <div className={styles.feature}>{children}</div>}
    </header>
  );
}
