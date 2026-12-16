import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useConsoleTaskPage } from '../../../api/consoleClient';
import type { ConsoleTaskQuery } from '../../../api/types';
import { ListFeedback } from '../../../components/change/ListFeedback';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { TaskFilters, TaskTable } from '../../../components/task/TaskTable';
import { searchOf } from '../../../routes/address';
import { consoleBenchmarkPath } from '../../../routes/console';
import { TASK_LIST_PAGE_SIZE, TASK_QUERY_PARAMS, parseTaskQuery } from '../../../routes/consoleTasks';
import { SmallPill } from '../../../ui/controls';
import { Pager } from '../../../ui/navigation';
import styles from './TaskListPage.module.css';

/** A benchmark's tasks, hardest first, with what each combination made of them; the filters and the page live in the address. */
export function TaskListPage() {
  const { t } = useTranslation();
  const { benchmarkId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const query = parseTaskQuery(params);
  const { result, isFetching, error, refetch } = useConsoleTaskPage(benchmark.id, query, TASK_LIST_PAGE_SIZE);
  const page = result?.page;
  const shown = result?.query ?? query;
  const filtered = query.q || query.tag || query.spread;
  const previous = [
    shown.q, shown.tag ?? t('console.tasks.everyTag'), shown.spread && t(`console.tasks.spread.${shown.spread}`),
    t(`console.tasks.order.${shown.order}`), t('console.filters.page', { page: shown.offset / TASK_LIST_PAGE_SIZE + 1 }),
  ].filter(Boolean).join(' · ');
  const update = (next: Partial<ConsoleTaskQuery>) => setParams(searchOf(TASK_QUERY_PARAMS, { ...query, offset: 0, ...next }), { replace: true, preventScrollReset: true });
  const last = shown.offset + (page?.items.length ?? 0);
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.tasks.title') }]} title={t('console.tasks.title')} about={t('console.tasks.about')}
        lead={filtered && page && !error && !isFetching ? t('console.filters.matched', { matched: page.total, total: benchmark.taskCount }) : t('console.tasks.lead', { count: benchmark.taskCount })} />
      <TaskFilters query={query} tags={page?.tags} onChange={update} />
      <ListFeedback busy={isFetching} failed={Boolean(error)} previous={page && previous} onRetry={() => void refetch()} />
      {page && (
        <div aria-busy={isFetching}>
          {page.items.length ? <TaskTable benchmarkId={benchmark.id} rows={page.items} /> : (
            <div role="status" className="t-small c-muted">
              <p>{t(page.total ? 'console.changelog.outside' : 'console.tasks.empty')}</p>
              {(page.total > 0 || filtered) && <SmallPill onClick={() => update(page.total ? { offset: 0 } : TASK_QUERY_PARAMS)}>{t(page.total ? 'console.changelog.first' : 'console.changelog.reset')}</SmallPill>}
            </div>
          )}
        </div>
      )}
      {page && page.total > TASK_LIST_PAGE_SIZE && page.items.length > 0 && (
        <Pager
          className={styles.pager} label={t('console.tasks.range', { from: shown.offset + 1, to: last, total: page.total })}
          atStart={isFetching || Boolean(error) || shown.offset === 0} atEnd={isFetching || Boolean(error) || last >= page.total}
          onPrevious={() => update({ offset: shown.offset - TASK_LIST_PAGE_SIZE })} onNext={() => update({ offset: last })}
        />
      )}
    </div>
  );
}
