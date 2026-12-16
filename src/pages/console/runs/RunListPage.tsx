import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useConsoleRunPage } from '../../../api/consoleClient';
import type { ConsoleRunQuery } from '../../../api/types';
import { ListFeedback } from '../../../components/change/ListFeedback';
import { CombinationScopeChip } from '../../../components/model/ModelBadge';
import { RunFilters, RunTable } from '../../../components/run/RunTable';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { searchOf } from '../../../routes/address';
import { consoleBenchmarkPath } from '../../../routes/console';
import { RUN_LIST_PAGE_SIZE, RUN_QUERY_PARAMS, consoleRunsPath, isFilteredRunQuery, parseRunQuery } from '../../../routes/consoleRuns';
import { ScopeChip, SmallPill } from '../../../ui/controls';
import { Pager } from '../../../ui/navigation';
import styles from './RunListPage.module.css';

/** A benchmark's runs, newest first; the filters, the task and combinations it keeps to, and the page live in the address. */
export function RunListPage() {
  const { t } = useTranslation();
  const { benchmarkId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const query = parseRunQuery(params);
  const { result, isFetching, error, refetch } = useConsoleRunPage(benchmark.id, query, RUN_LIST_PAGE_SIZE);
  const page = result?.page;
  const shown = result?.query ?? query;
  const previous = [
    shown.q, shown.task, shown.tag, benchmark.entrants.find(entry => entry.model.id === shown.model)?.model.name,
    benchmark.entrants.find(entry => entry.harness.id === shown.harness)?.harness.name, shown.outcome && t(`runs.outcome.${shown.outcome}`),
    shown.review && t(`console.runs.review.${shown.review}`), shown.countedOnly && t('console.scope.counted'),
    !isFilteredRunQuery(shown) && t('console.runs.everyOutcome'), t('console.filters.page', { page: shown.offset / RUN_LIST_PAGE_SIZE + 1 }),
  ].filter(Boolean).join(' · ');
  const update = (next: Partial<ConsoleRunQuery>) => setParams(searchOf(RUN_QUERY_PARAMS, { ...query, offset: 0, ...next }), { replace: true, preventScrollReset: true });
  const last = shown.offset + (page?.items.length ?? 0);
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.runs.title') }]} title={t('console.runs.title')} about={t('console.runs.about')}
        lead={page && !error && !isFetching && isFilteredRunQuery(shown) ? t('console.runs.leadFiltered', { count: page.total, total: benchmark.runCount }) : t('console.runs.lead', { count: benchmark.runCount })}
      />
      <RunFilters benchmark={benchmark} query={query} onChange={update}>
        {query.tag && <ScopeChip name={t('console.scope.collection', { tag: query.tag })} to={consoleRunsPath(benchmark.id, { ...query, offset: 0, tag: undefined })} />}
        {query.countedOnly && <ScopeChip name={t('console.scope.counted')} to={consoleRunsPath(benchmark.id, { ...query, offset: 0, countedOnly: false })} />}
        {query.task && <ScopeChip name={t('console.scope.task', { task: query.task })} to={consoleRunsPath(benchmark.id, { ...query, offset: 0, task: undefined })} />}
        {query.model && (
          <CombinationScopeChip entrants={benchmark.entrants} scope={query} to={consoleRunsPath(benchmark.id, { ...query, offset: 0, model: undefined, harness: undefined })} />
        )}
        {isFilteredRunQuery(query) && <SmallPill onClick={() => update(RUN_QUERY_PARAMS)}>{t('console.changelog.reset')}</SmallPill>}
      </RunFilters>
      <ListFeedback busy={isFetching} failed={Boolean(error)} previous={page && previous} onRetry={() => void refetch()} />
      {page && (
        <div aria-busy={isFetching}>
          {page.items.length ? <RunTable benchmarkId={benchmark.id} rows={page.items} list={searchOf(RUN_QUERY_PARAMS, shown).toString()} /> : (
            <div role="status" className="t-small c-muted">
              <p>{t(page.total ? 'console.changelog.outside' : 'console.runs.empty')}</p>
              {page.total > 0 && <SmallPill onClick={() => update({ offset: 0 })}>{t('console.changelog.first')}</SmallPill>}
            </div>
          )}
        </div>
      )}
      {page && page.total > RUN_LIST_PAGE_SIZE && page.items.length > 0 && (
        <Pager
          className={styles.pager} label={t('console.runs.range', { from: shown.offset + 1, to: last, total: page.total })}
          atStart={isFetching || Boolean(error) || shown.offset === 0} atEnd={isFetching || Boolean(error) || last >= page.total}
          onPrevious={() => update({ offset: shown.offset - RUN_LIST_PAGE_SIZE })} onNext={() => update({ offset: last })}
        />
      )}
    </div>
  );
}
