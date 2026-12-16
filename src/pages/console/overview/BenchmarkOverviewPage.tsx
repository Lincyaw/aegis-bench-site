import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useBenchmarkOverview } from '../../../api/consoleClient';
import { EntrantTable, PendingItem, RecentFailure } from '../../../components/benchmark/BenchmarkOverview';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { HintedHeading } from '../../../ui/content';
import content from '../../../ui/content.module.css';
import { InfoHint } from '../../../ui/hint';
import styles from './BenchmarkOverviewPage.module.css';

/** All internal combinations, followed by the failures and work waiting on this benchmark. */
export function BenchmarkOverviewPage() {
  const { t } = useTranslation();
  const { benchmarkId = '' } = useParams();
  const { benchmark, entrants, recentFailures, pending } = useBenchmarkOverview(benchmarkId);
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader crumbs={[{ label: `${benchmark.name} · ${benchmark.stage.name}` }]} title={t('console.overview.title')} lead={benchmark.summary} />
      <section className={styles.section}>
        <HintedHeading rank="h2" className="t-heading" title={t('console.overview.entrants')} about={t('console.overview.entrantsNote')} />
        <div className={clsx(styles.scope, 't-small c-muted')}>
          <span>{t('console.overview.scope', { count: entrants.length })}</span>
          <InfoHint label={t('console.overview.rules')} caption={t('console.overview.rules')}>{t('console.overview.rulesNote')}</InfoHint>
        </div>
        {entrants.length > 0 ? <EntrantTable benchmarkId={benchmark.id} entrants={entrants} /> : <p className="t-small c-muted">{t('console.overview.noResults')}</p>}
      </section>
      <div className={styles.columns}>
        <section className={clsx(content.panel, styles.panel)}>
          <h2 className="t-heading">{t('console.overview.recentFailures')}</h2>
          {recentFailures.length === 0 && <p className="t-small c-muted">{t('console.overview.noFailures')}</p>}
          <ul className={styles.list}>{recentFailures.map(run => <RecentFailure key={run.id} benchmarkId={benchmark.id} run={run} />)}</ul>
        </section>
        <section className={clsx(content.panel, styles.panel)}>
          <h2 className="t-heading">{t('console.overview.pending')}</h2>
          {pending.length === 0 && <p className="t-small c-muted">{t('console.overview.noPending')}</p>}
          <ul className={styles.list}>{pending.map(work => <PendingItem key={work.kind} benchmarkId={benchmark.id} work={work} />)}</ul>
        </section>
      </div>
    </div>
  );
}
