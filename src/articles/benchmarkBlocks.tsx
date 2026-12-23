import { clsx } from 'clsx';
import { Suspense, useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useRecentRuns } from '../api/client';
import { resourceAxisValues } from '../api/schema';
import type { ResourceAxis } from '../api/types';
import { LocaleLink } from '../i18n/LocaleRouting';
import { useLocalizedNavigate } from '../i18n/localeContext';
import { pathWithSearch } from '../routes/address';
import { useBenchmarkLinks } from '../components/benchmark/links';
import { ResourceFrontier } from '../components/benchmark/ResourceFrontier';
import { Citation } from '../components/citation/Citation';
import { LeaderboardTable } from '../components/leaderboard/LeaderboardTable';
import { CombinationLabel } from '../components/model/ModelBadge';
import { NO_VALUE } from '../components/result/presentation';
import { ScoreBar } from '../components/result/ScoreBar';
import { HuggingFaceBoundary } from '../components/run/HuggingFace';
import { OutcomeText } from '../components/run/Outcome';
import { OUTCOME_LEGEND_KEY, OutcomeLegend } from '../components/run/OutcomeLegend';
import { RunTimeline, TimelineLegendGroup } from '../components/run/RunTimeline';
import { Loading } from '../ui/content';
import { TextLink } from '../ui/controls';
import { GoArrowIcon } from '../ui/icons';
import table from '../ui/table.module.css';
import { useCurrentBenchmark } from './benchmarkContext';
import styles from './benchmarkBlocks.module.css';

/* Blocks a benchmark page's document places to show the benchmark's data. */

export function BenchmarkCitation({ children }: { children: ReactNode }) {
  const benchmark = useCurrentBenchmark();
  return <Citation edition={`${benchmark.name} · ${benchmark.version}`}>{children}</Citation>;
}

/** Both public benchmark routes share the cost axis, including on refresh and shared links. */
export function ResourceFrontierBlock() {
  const benchmark = useCurrentBenchmark();
  const links = useBenchmarkLinks(benchmark.id);
  const { search, hash } = useLocation();
  const navigate = useLocalizedNavigate();
  const section = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The document may arrive after the browser's initial jump to its heading.
    const heading = section.current?.previousElementSibling;
    if (!window.scrollY && heading?.id && location.hash === `#${encodeURIComponent(heading.id)}`) {
      heading.scrollIntoView();
    }
  }, []);
  const params = new URLSearchParams(search);
  const axis = resourceAxisValues.find(key => key === params.get('cost')) ?? 'tokens';
  const select = (value: ResourceAxis) => {
    if (value === 'tokens') {
      params.delete('cost');
    } else {
      params.set('cost', value);
    }
    navigate(pathWithSearch(links.home, params) + hash, { replace: true, preventScrollReset: true });
  };
  return (
    <div ref={section}>
      <ResourceFrontier points={benchmark.resourceFrontier ?? []} metric={benchmark.metric} axis={axis} onAxis={select} links={links} />
    </div>
  );
}

/** The benchmark's top combinations, at most five, with a link to its full leaderboard. */
export function LeaderboardBlock({ top = 5 }: { top?: number }) {
  const { t } = useTranslation();
  const benchmark = useCurrentBenchmark();
  const links = useBenchmarkLinks(benchmark.id);
  return (
    <div className={styles.block}>
      <LeaderboardTable links={links} entries={benchmark.topFive.slice(0, top)} metric={benchmark.metric} />
      {benchmark.combinationCount > Math.min(top, benchmark.topFive.length) && (
        <TextLink className="t-small" to={links.leaderboard()}>{t('benchmarks.fullLeaderboard')}</TextLink>
      )}
    </div>
  );
}

/**
 * Runs the benchmark page lists, each opening its trajectory, under the legend of their outcomes and timelines, with a
 * link to all run records. They are read apart from the page, so the page stands even when their records, kept on
 * Hugging Face, cannot be read.
 */
export function RecentRunsBlock() {
  const { t } = useTranslation();
  const benchmark = useCurrentBenchmark();
  const links = useBenchmarkLinks(benchmark.id);
  return (
    <div className={styles.block}>
      <div className={styles.runsArea}>
        <div className={styles.head}>
          <span className="t-label">{t('benchmarks.recentRuns')}</span>
          <OutcomeLegend storageKey={OUTCOME_LEGEND_KEY} size="small">{!benchmark.resultsOnly && <TimelineLegendGroup legend={benchmark.timelineLegend} />}</OutcomeLegend>
        </div>
        <HuggingFaceBoundary resetKey={benchmark.id}>
          <Suspense fallback={<Loading />}>
            <RecentRunsTable benchmarkId={benchmark.id} />
          </Suspense>
        </HuggingFaceBoundary>
      </div>
      <TextLink className="t-small" to={links.runs()}>{t('benchmarks.allRuns')}</TextLink>
    </div>
  );
}

export function RecentRunsTable({ benchmarkId }: { benchmarkId: string }) {
  const { t } = useTranslation();
  const recentRuns = useRecentRuns(benchmarkId);
  const links = useBenchmarkLinks(benchmarkId);
  const { metric, resultsOnly } = useCurrentBenchmark();
  const showScore = resultsOnly || metric.unit === 'ratio';
  return (
    <div className={clsx(table.table, styles.runs)} role="table" aria-label={t('benchmarks.recentRuns')}>
      <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
        <span role="columnheader">{t('benchmarks.column.model')}</span><span role="columnheader">{t('benchmarks.column.task')}</span>
        <span role="columnheader">{t(resultsOnly ? 'benchmarks.column.result' : 'benchmarks.column.process')}</span>
        <span role="columnheader">{showScore ? t('benchmarks.thisScore') : t('benchmarks.column.result')}</span>
        <span role="columnheader">{t('benchmarks.column.steps')}</span><span role="columnheader">{t('benchmarks.column.duration')}</span><span role="columnheader"><span className="visually-hidden">{t(resultsOnly ? 'runs.tab.grading' : 'benchmarks.column.trajectory')}</span></span>
      </div>
      {recentRuns.map(run => (
        <LocaleLink key={run.runId} role="row" className={clsx(table.row, table.link)} to={links.runs({ task: run.task.id, run: run.runId, tab: resultsOnly ? 'grading' : 'trajectory' })}>
          <span role="cell" className={styles.identity}>
            <CombinationLabel model={run.model} harness={run.harness} />
            <span className="t-micro c-faint">{t('benchmarks.attempt', { attempt: run.attempt })}</span>
          </span>
          <span role="cell" className={styles.cell}><span className="t-mono c-faint">{run.task.id}</span><span className="t-small">{run.task.title}</span></span>
          <span role="cell">{resultsOnly ? <OutcomeText outcome={run.outcome}>{t(`runs.outcome.${run.outcome}`)}</OutcomeText> : <RunTimeline timeline={run.timeline} />}</span>
          <span role="cell" className="t-small">
            {showScore && run.outcome !== 'executionFailed'
              ? <span className={styles.ratio}><ScoreBar score={run.score} /><span>{run.resultLabel}</span>{!resultsOnly && <span className="t-micro c-muted">{t(`runs.outcome.${run.outcome}`)}</span>}</span>
              : <OutcomeText outcome={run.outcome}>{run.resultLabel}</OutcomeText>}
          </span>
          <span role="cell" className="t-numeric c-muted">{t('benchmarks.steps', { count: run.stepCount })}</span>
          <span role="cell" className="t-numeric c-muted">{run.durationMinutes === undefined ? NO_VALUE : t('benchmarks.minutes', { count: run.durationMinutes })}</span>
          <span role="cell" className={clsx(table.arrow, 't-small')}>{t(resultsOnly ? 'runs.tab.grading' : 'benchmarks.openTrajectory')}<GoArrowIcon /></span>
        </LocaleLink>
      ))}
    </div>
  );
}
