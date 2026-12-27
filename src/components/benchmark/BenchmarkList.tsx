import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { combinationKey } from '../../api/constraints';
import type { BenchmarkSummary } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { benchmarkPath } from '../../routes/site';
import { GoArrowIcon } from '../../ui/icons';
import { VendorBadge } from '../model/ModelBadge';
import { formatScore } from '../result/presentation';
import { ScoreBar } from '../result/ScoreBar';
import styles from './BenchmarkList.module.css';
import { DataNotice } from './DataNotice';

/** The same published combinations and scores on the home page and in the directory. */
export function BenchmarkScores({ benchmark }: { benchmark: BenchmarkSummary }) {
  const { t } = useTranslation();
  const { topThree, metric } = benchmark;
  if (!topThree.length) {
    return <p className="t-small c-muted">{t('leaderboard.noEntries')}</p>;
  }
  return (
    <ol className={styles.scores} data-unit={metric.unit} aria-label={metric.name}>
      {topThree.map(entry => (
        <li key={combinationKey(entry.model.id, entry.harness.id)}>
          <span className="t-small c-muted">{entry.rank}</span>
          <VendorBadge model={entry.model} />
          <span className={styles.names}>
            <span className="t-small">{entry.model.name}</span>
            <span className="t-micro c-muted">{entry.harness.name}</span>
          </span>
          {metric.unit === 'percent' && <ScoreBar score={entry.score} />}
          <span className={clsx(styles.value, 't-numeric')}>
            {formatScore(entry.score, metric)}
            {entry.metricLabel && <><br /><span className="t-micro c-muted">{entry.metricLabel}</span></>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function BenchmarkRow({ benchmark, sharedNotice }: { benchmark: BenchmarkSummary; sharedNotice?: boolean }) {
  const { t } = useTranslation();
  return (
    <LocaleLink className={styles.bench} to={benchmarkPath(benchmark.id)} data-half={benchmark.stage.half}>
      <div className={styles.benchMain}>
        <div className={clsx(styles.benchName, 't-bench')}>{benchmark.name}<GoArrowIcon /></div>
        <p className="t-small c-muted">{benchmark.summary}</p>
        <p className={clsx(styles.meta, 't-micro c-faint')}>
          <span>{t('benchmarks.rowMeta', { count: benchmark.taskCount, version: benchmark.version, date: benchmark.updatedOn })}</span>
          {!sharedNotice && <DataNotice benchmark={benchmark} />}
        </p>
      </div>
      <div className={styles.top}>
        {benchmark.topThree.length > 0 && (
          <p className="t-micro c-faint">
            <span>{t(benchmark.combinationCount < 3 ? 'benchmarks.allCombinations' : 'benchmarks.topThree')}</span>
            <span>{benchmark.metric.name}</span>
          </p>
        )}
        <BenchmarkScores benchmark={benchmark} />
      </div>
      <span className={styles.arrow}><GoArrowIcon /></span>
    </LocaleLink>
  );
}
