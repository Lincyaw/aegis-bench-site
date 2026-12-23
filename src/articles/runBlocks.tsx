import { clsx } from 'clsx';
import { Suspense, useContext, type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { useBenchmark, useRun } from '../api/client';
import { ApiError, HuggingFaceUnreachableError } from '../api/errors';
import type { RunDetail } from '../api/types';
import { useBenchmarkLinks } from '../components/benchmark/links';
import { ModelLabel } from '../components/model/ModelBadge';
import { NO_VALUE, formatCost } from '../components/result/presentation';
import { OutcomeBadge } from '../components/run/Outcome';
import { OUTCOME_LEGEND_KEY, OutcomeLegend } from '../components/run/OutcomeLegend';
import { RunTimeline, TimelineLegendGroup } from '../components/run/RunTimeline';
import { LocaleLink } from '../i18n/LocaleRouting';
import { useLocale } from '../i18n/localeContext';
import { groupedNumber } from '../i18n/locales';
import content from '../ui/content.module.css';
import { BenchmarkContext } from './benchmarkContext';
import styles from './runBlocks.module.css';

/*
 * The blocks a report cites its runs with, each reading the run from the public API: a run as a card, and one
 * of its figures inside a sentence. A run id that names no run, or a run whose record cannot be read from Hugging Face,
 * is said where the block stands, so the rest of the report still reads.
 */

/** The figures of a run a report can quote. */
export type RunFigureField = 'steps' | 'durationMinutes' | 'outputTokens' | 'cost';

/** A run's model, task, outcome and step timeline, opening the run's trajectory. */
export function RunCard({ run }: { run: string }) {
  return <RunBlock run={run}>{detail => <RunSummary detail={detail} />}</RunBlock>;
}

/** One figure of a run, such as its steps, set inside a sentence; NO_VALUE for a figure the run's records do not give. */
export function RunNumber({ run, field }: { run: string; field: RunFigureField }) {
  const locale = useLocale();
  return (
    <RunBlock run={run}>
      {detail => {
        const value = detail.metrics[field];
        return <span className="t-numeric">{field === 'cost' ? formatCost(detail.metrics.cost) : typeof value === 'number' ? groupedNumber(locale, value) : NO_VALUE}</span>;
      }}
    </RunBlock>
  );
}

/** Reads the run a block cites, saying so in place while it loads, when the id is empty and when it names no run. */
export function RunBlock({ run, children }: { run: string; children: (detail: RunDetail) => ReactNode }) {
  const { t } = useTranslation();
  return run === ''
    ? <span className="t-small c-bad">{t('reports.run.empty')}</span>
    : (
      <ErrorBoundary
        resetKeys={[run]}
        fallbackRender={({ error }) => {
          if (error instanceof HuggingFaceUnreachableError) {
            return <span className="t-small c-faint">{t('reports.run.unreachable')} <a className="c-main" href={error.huggingFaceUrl} target="_blank" rel="noreferrer">{t('ui.openOnHuggingFace')}</a></span>;
          }
          if (error instanceof ApiError && error.status === 404) {
            return <span className="t-small c-bad">{t('reports.run.missing', { run })}</span>;
          }
          throw error;
        }}
      >
        <Suspense fallback={<span className="t-small c-faint">{t('reports.run.loading')}</span>}><RunOf run={run}>{children}</RunOf></Suspense>
      </ErrorBoundary>
    );
}

export function RunOf({ run, children }: { run: string; children: (detail: RunDetail) => ReactNode }) {
  const { t } = useTranslation();
  const benchmark = useContext(BenchmarkContext);
  const detail = useRun(run);
  if (benchmark && detail.benchmark.id !== benchmark.id) {
    return <span className="t-small c-bad">{t('reports.run.missing', { run })}</span>;
  }
  return children(detail);
}

/** A run as a report cites it, with the legend of its outcome and its timeline's marks in the benchmark's words. */
export function RunSummary({ detail }: { detail: RunDetail }) {
  const { t } = useTranslation();
  const benchmark = useBenchmark(detail.benchmark.id);
  const links = useBenchmarkLinks(benchmark.id);
  return (
    <span className={clsx(content.panel, styles.card)} data-half={benchmark.stage.half}>
      <span className={styles.head}>
        <ModelLabel model={detail.model} />
        <span className="t-small c-muted">{detail.harness.name}</span>
        <span className={styles.outcome}>
          <OutcomeBadge outcome={detail.outcome} />
          <OutcomeLegend storageKey={OUTCOME_LEGEND_KEY} size="small">{!detail.resultsOnly && <TimelineLegendGroup legend={benchmark.timelineLegend} />}</OutcomeLegend>
        </span>
      </span>
      {!detail.resultsOnly && <RunTimeline timeline={detail.timeline} />}
      <span className={styles.foot}>
        <span className="t-small"><span className="t-mono c-faint">{detail.task.id}</span> {detail.task.title}</span>
        <LocaleLink className="t-small" to={links.runs({ task: detail.task.id, run: detail.id, tab: detail.resultsOnly ? 'grading' : 'trajectory' })}>
          {t(detail.resultsOnly ? 'runs.tab.grading' : 'reports.run.open')}
        </LocaleLink>
      </span>
    </span>
  );
}
