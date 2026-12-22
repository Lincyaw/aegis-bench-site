import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useConsoleTaskPage, useConstructionRuns } from '../../../api/consoleClient';
import type { ConsoleTaskQuery } from '../../../api/types';
import { ListFeedback } from '../../../components/change/ListFeedback';
import { ConstructionSync } from '../../../components/construction/ConstructionSync';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { TaskFilters, TaskTable } from '../../../components/task/TaskTable';
import { useLocalizedNavigate } from '../../../i18n/localeContext';
import { pathWithSearch, searchOf } from '../../../routes/address';
import { benchmarkSectionPath, consoleBenchmarkPath } from '../../../routes/console';
import { TASK_LIST_PAGE_SIZE, TASK_QUERY_PARAMS, constructionSideSearch, parseTaskQuery } from '../../../routes/consoleTasks';
import { SmallPill, TextLink } from '../../../ui/controls';
import { Pager, Tab, TabRow } from '../../../ui/navigation';
import { ConstructionOverview } from './ConstructionOverview';
import boardStyles from './ConstructionBoard.module.css';
import styles from './TaskListPage.module.css';

/** A benchmark's tasks, hardest first, with what each combination made of them; the filters and the page live in the address. */
export function TaskListPage() {
  const { t } = useTranslation();
  const { benchmarkId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const board = useConstructionRuns(benchmarkId);
  const disconnected = board.isError || board.isPaused;
  const navigate = useLocalizedNavigate();
  const registered = board.monitored && params.size === 0;
  const current = registered ? 'registered' : 'results';
  const query = parseTaskQuery(params);
  const { result, isFetching, error, refetch } = useConsoleTaskPage(benchmark.id, query, TASK_LIST_PAGE_SIZE);
  const page = result?.page;
  const shown = result?.query ?? query;
  const filtered = query.q || query.tag || query.spread;
  const previous = [
    shown.q, shown.tag ?? t('console.tasks.everyTag'), shown.spread && t(`console.tasks.spread.${shown.spread}`),
    t(`console.tasks.order.${shown.order}`), t('console.filters.page', { page: shown.offset / TASK_LIST_PAGE_SIZE + 1 }),
  ].filter(Boolean).join(' · ');
  const update = (next: Partial<ConsoleTaskQuery>) => {
    const search = searchOf(TASK_QUERY_PARAMS, { ...query, offset: 0, ...next });
    if (board.monitored) {
      search.set('view', 'results');
    }
    setParams(search, { replace: true, preventScrollReset: true });
  };
  const last = shown.offset + (page?.items.length ?? 0);
  return (
    <div className={registered ? boardStyles.page : styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.tasks.title') }]} title={t('console.tasks.title')} about={registered ? undefined : t('console.tasks.about')}
        actions={registered && <ConstructionSync snapshotAt={board.snapshotAt} timestamp={board.data ? Date.parse(board.data.observedAt) : 0}
          disconnected={disconnected} refreshing={board.isFetching} onRetry={() => void board.refetch()} />}
        lead={registered ? undefined : filtered && page && !error && !isFetching ? t('console.filters.matched', { matched: page.total, total: benchmark.taskCount }) : t('console.tasks.lead', { count: benchmark.taskCount })} />
      {board.monitored && <TabRow current={current} role="tablist">
        <Tab id="registered" current={current} count={board.data?.tasks.length} onSelect={() => setParams({})}>{t('console.construction.board.registered')}</Tab>
        <Tab id="results" current={current} count={benchmark.taskCount} onSelect={() => setParams({ view: 'results' })}>{t('console.construction.board.results')}</Tab>
      </TabRow>}
      {registered ? <>
        {disconnected && !board.data && <p role="status">{t('console.construction.live.unavailable')}{' '}
          <TextLink onClick={() => setParams({ view: 'results' })}>{t('console.construction.board.results')}</TextLink>
        </p>}
        {board.isLoading && <p role="status">{t('console.construction.live.loading')}</p>}
        {board.data && <ConstructionOverview board={board.data} benchmarkId={benchmarkId} view="cases"
          show={(id, detail) => navigate(pathWithSearch(benchmarkSectionPath(benchmarkId, 'construction'), constructionSideSearch(new URLSearchParams({ view: 'cases' }), id, detail)))} />}
      </> : <>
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
      </>}
    </div>
  );
}
