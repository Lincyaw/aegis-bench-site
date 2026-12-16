import { useDeferredValue } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useConsoleRunPage } from '../../../api/consoleClient';
import type { ConsoleRunQuery } from '../../../api/types';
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
  // The page in view stays until the next one arrives.
  const search = useDeferredValue(params.toString());
  const shown = parseRunQuery(new URLSearchParams(search));
  const page = useConsoleRunPage(benchmark.id, shown, RUN_LIST_PAGE_SIZE);
  const updating = search !== params.toString();
  const update = (next: Partial<ConsoleRunQuery>) => setParams(searchOf(RUN_QUERY_PARAMS, { ...query, offset: 0, ...next }), { replace: true, preventScrollReset: true });
  const last = shown.offset + page.items.length;
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.runs.title') }]} title={t('console.runs.title')} about={t('console.runs.about')}
        lead={updating ? t('console.runs.updating') : isFilteredRunQuery(shown) ? t('console.runs.leadFiltered', { count: page.total, total: benchmark.runCount }) : t('console.runs.lead', { count: benchmark.runCount })}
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
      <div aria-busy={updating}>
        {page.items.length ? <RunTable benchmarkId={benchmark.id} rows={page.items} list={search} /> : (
          <div role="status" className="t-small c-muted">
            <p>{t(page.total ? 'console.changelog.outside' : 'console.runs.empty')}</p>
            {page.total > 0 && <SmallPill onClick={() => update({ offset: 0 })}>{t('console.changelog.first')}</SmallPill>}
          </div>
        )}
      </div>
      {page.total > RUN_LIST_PAGE_SIZE && page.items.length > 0 && (
        <Pager
          className={styles.pager} label={t('console.runs.range', { from: shown.offset + 1, to: last, total: page.total })}
          atStart={updating || shown.offset === 0} atEnd={updating || last >= page.total}
          onPrevious={() => update({ offset: shown.offset - RUN_LIST_PAGE_SIZE })} onNext={() => update({ offset: last })}
        />
      )}
    </div>
  );
}
