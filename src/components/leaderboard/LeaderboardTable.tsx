import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { combinationKey } from '../../api/constraints';
import type { LeaderboardEntry, LeaderboardView, Metric } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import type { BenchmarkLinks } from '../../routes/benchmarkLinks';
import { ChevronIcon, GoArrowIcon } from '../../ui/icons';
import { InfoHint } from '../../ui/hint';
import table from '../../ui/table.module.css';
import { ModelLink } from '../model/ModelBadge';
import { formatCost, formatScore } from '../result/presentation';
import { ScoreBar } from '../result/ScoreBar';
import styles from './LeaderboardTable.module.css';

/** The model name opens the model, the rest of a row opens the combination's run records. */
export function LeaderboardTable({ links, entries, metric, view = 'combination', metricHint }: {
  links: BenchmarkLinks; entries: LeaderboardEntry[]; metric: Metric; view?: LeaderboardView; metricHint?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className={clsx(table.table, styles.table)} role="table" aria-label={t('leaderboard.title')}>
      <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
        <span role="columnheader">{t('leaderboard.column.rank')}</span>
        <span role="columnheader">{t(view === 'harness' ? 'leaderboard.column.bestModel' : links.entry === 'standalone' ? 'benchmarks.column.model' : 'leaderboard.column.model')}</span>
        <span role="columnheader">{t(view === 'model' ? 'leaderboard.column.bestHarness' : 'leaderboard.column.harness')}</span>
        <span role="columnheader" className={table.hinted} aria-sort={metric.higherIsBetter ? 'descending' : 'ascending'}>
          {metric.name}<ChevronIcon />{metricHint}
        </span>
        <span role="columnheader">{t('leaderboard.column.runs')}</span><span role="columnheader">{t('leaderboard.column.cost')}</span>
        <span role="columnheader">{t('leaderboard.column.evaluated')}</span><span role="columnheader" className={styles.records}>{t('leaderboard.column.records')}</span>
      </div>
      {entries.map(entry => {
        const key = combinationKey(entry.model.id, entry.harness.id);
        // A combination's row opens its own runs task by task.
        const runs = links.runs({ by: 'model', combination: key });
        return (
          <div key={key} role="row" className={clsx(table.row, table.link)}>
            <span role="cell" className="t-numeric c-muted" aria-label={t('models.rank', { rank: entry.rank })}>{entry.rank}</span>
            <span role="cell" className={styles.model}><ModelLink model={entry.model} to={links.model(entry.model.id)} /></span>
            <span role="cell" className={clsx(styles.harness, 't-small c-muted')}>{entry.harness.name}</span>
            <span role="cell" className={styles.score}>
              <ScoreBar score={entry.score} />
              <span className="t-numeric">
                <span className="visually-hidden">{metric.name} </span>{formatScore(entry.score, metric)}
                {entry.metricLabel && <><br /><span className="t-micro c-muted">{entry.metricLabel}</span></>}
              </span>
              <span className={styles.details}>
                <InfoHint label={t('leaderboard.entryDetails', { model: entry.model.name, harness: entry.harness.name })}>
                  <span>{t(`leaderboard.method.${view}`)}</span>
                  <span>{t('leaderboard.column.runs')} · {entry.runsPerTask}</span>
                  <span>{t('leaderboard.column.cost')} · {formatCost(entry.avgCost)}</span>
                  <span>{t('leaderboard.column.evaluated')} · {entry.evaluatedIn}</span>
                </InfoHint>
              </span>
            </span>
            <span role="cell" className="t-numeric c-muted">{entry.runsPerTask}</span>
            <span role="cell" className="t-numeric c-muted">{formatCost(entry.avgCost)}</span>
            <span role="cell" className="t-numeric c-muted">{entry.evaluatedIn}</span>
            <span role="cell" className={styles.records}>
              <LocaleLink className={table.primary} to={runs} aria-label={t('leaderboard.runsOf', { model: entry.model.name, harness: entry.harness.name })}><span className={table.arrow}><GoArrowIcon /></span></LocaleLink>
            </span>
          </div>
        );
      })}
    </div>
  );
}
