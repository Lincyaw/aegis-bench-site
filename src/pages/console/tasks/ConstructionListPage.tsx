import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useConsoleBenchmark, useConstructions } from '../../../api/consoleClient';
import { ConstructionTable } from '../../../components/construction/ConstructionTable';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { consoleBenchmarkPath } from '../../../routes/console';
import styles from './TaskListPage.module.css';

/** The benchmark's tasks that are being built, the latest change first, each with where it stands and its versions' verdicts. */
export function ConstructionListPage() {
  const { t } = useTranslation();
  const { benchmarkId = '' } = useParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const { items, included } = useConstructions(benchmarkId);
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.construction.title') }]}
        title={t('console.construction.title')} lead={t('console.construction.listLead', { count: items.length, included })}
      />
      {items.length === 0 ? <p className="t-small c-muted">{t('console.construction.listEmpty')}</p> : <ConstructionTable benchmarkId={benchmark.id} rows={items} />}
    </div>
  );
}
