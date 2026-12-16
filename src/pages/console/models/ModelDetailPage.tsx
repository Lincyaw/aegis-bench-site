import { useDeferredValue } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useConsoleModel, useModelTaskPage } from '../../../api/consoleClient';
import type { ModelTaskQuery } from '../../../api/types';
import { VendorBadge } from '../../../components/model/ModelBadge';
import { HarnessTable, ModelTaskTable } from '../../../components/model/ModelResults';
import { FailureLegend } from '../../../components/result/FailureBar';
import { NO_VALUE, formatRate } from '../../../components/result/presentation';
import { OUTCOME_LEGEND_KEY, OutcomeLegend } from '../../../components/run/OutcomeLegend';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { TaskFilters } from '../../../components/task/TaskTable';
import { useLocale } from '../../../i18n/localeContext';
import { groupedNumber } from '../../../i18n/locales';
import { EVERY_CHOICE, searchOf } from '../../../routes/address';
import { consoleBenchmarkPath } from '../../../routes/console';
import { MODEL_TASK_PAGE_SIZE, MODEL_TASK_PARAMS, consoleModelPath, consoleModelsPath, parseModelTaskQuery } from '../../../routes/consoleModels';
import { consoleRunsPath } from '../../../routes/consoleRuns';
import { publicModelCounterpartOf } from '../../../routes/publicCounterpart';
import { HintedHeading, StatTile, StatTiles } from '../../../ui/content';
import { ScopeChip, SegmentedControl, SmallPill, TextLink } from '../../../ui/controls';
import { Pager } from '../../../ui/navigation';
import { useNamePublicCounterpart } from '../publicSiteLink';
import styles from './ModelPages.module.css';

/**
 * A model on a benchmark, on every task or on one collection's: over all its harnesses or narrowed to one, each
 * harness's result, and its runs task by task.
 */
export function ModelDetailPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { benchmarkId = '', modelId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const query = parseModelTaskQuery(params);
  // The results in view stay until the next ones arrive.
  const search = useDeferredValue(params.toString());
  const shown = parseModelTaskQuery(new URLSearchParams(search));
  const updating = search !== params.toString();
  const detail = useConsoleModel(benchmark.id, modelId, shown);
  useNamePublicCounterpart(publicModelCounterpartOf(detail));
  const page = useModelTaskPage(benchmark.id, modelId, shown, MODEL_TASK_PAGE_SIZE);
  const update = (next: Partial<ModelTaskQuery>) => setParams(searchOf(MODEL_TASK_PARAMS, { ...query, offset: 0, ...next }), { replace: true, preventScrollReset: true });
  const shownResult = page.totals;
  const last = shown.offset + page.items.length;
  const pending = consoleRunsPath(benchmark.id, { model: modelId, harness: shown.harness, task: shown.task, tag: shown.tag, countedOnly: true, outcome: 'failed', review: 'unreviewed' });
  const scope = [shown.tag, shown.task].filter(Boolean).join(' · ');
  const filter = [
    scope, detail.byHarness.find(entry => entry.harness.id === shown.harness)?.harness.name ?? t('console.model.allHarnesses'),
    shown.q, shown.spread && t(`console.tasks.spread.${shown.spread}`),
  ].filter(Boolean).join(' · ');
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.models.title'), to: consoleModelsPath(benchmark.id) }, { label: detail.model.name }]}
        title={detail.model.name} lead={t('console.model.lead', { vendor: detail.model.vendor.name, count: detail.byHarness.length })}
      />
      <div className={styles.scope}>
        <VendorBadge model={detail.model} />
        <SegmentedControl
          label={t('console.model.harnessLabel')} value={query.harness ?? EVERY_CHOICE} onChange={harness => update({ harness: harness === EVERY_CHOICE ? undefined : harness })}
          choices={[{ value: EVERY_CHOICE, label: t('console.model.allHarnesses') }, ...detail.byHarness.map(({ harness }) => ({ value: harness.id, label: harness.name }))]}
        />
        {query.tag && <ScopeChip name={t('console.scope.collection', { tag: query.tag })} to={consoleModelPath(benchmark.id, detail.model.id, { ...query, tag: undefined, offset: 0 })} />}
        {query.task && <ScopeChip name={t('console.scope.task', { task: query.task })} to={consoleModelPath(benchmark.id, detail.model.id, { ...query, task: undefined, offset: 0 })} />}
        {(query.task || query.tag || query.harness || query.q || query.spread) && <TextLink className="t-small" to={consoleModelPath(benchmark.id, detail.model.id)}>{t('console.model.clear')}</TextLink>}
      </div>
      <p className="t-small c-muted" role="status">{updating ? t('console.model.updating') : t('console.model.scope', { filter, total: page.total })}</p>
      <StatTiles>
        <StatTile label={t(shown.task ? 'console.model.stats.taskRate' : 'console.model.stats.passRate')} value={shownResult.passRate === undefined ? NO_VALUE : formatRate(shownResult.passRate)}
          note={t('console.model.passed', { passed: shownResult.passed, counted: shownResult.passed + shownResult.failed })} />
        <StatTile label={t('console.overview.column.everyTime')} value={t('console.overview.tasksOf', { solved: shownResult.solvedEveryTime, total: shownResult.tasks })}
          about={t('console.overview.rulesNote')} note={t('console.model.once', { solved: shownResult.solvedOnce, total: shownResult.tasks })} />
        <StatTile label={t('console.model.stats.failed')} value={groupedNumber(locale, shownResult.failed)}
          note={t('console.model.stats.checked', { reviewed: shownResult.failed - shownResult.unreviewed })} />
        <StatTile label={t('console.failureClass.unreviewed')} value={groupedNumber(locale, shownResult.unreviewed)}
          note={shownResult.unreviewed > 0 && (shown.task || (!shown.q && !shown.spread)) && <TextLink to={pending}>{t('console.model.stats.review')}</TextLink>} />
      </StatTiles>
      <section className={styles.section}>
        <HintedHeading rank="h2" className="t-heading" title={`${t('console.model.byHarness')} · ${scope || t('console.model.allTasks')}`} about={t('console.model.comparison')} />
        <HarnessTable benchmarkId={benchmark.id} modelId={detail.model.id} query={shown} results={detail.byHarness} />
      </section>
      <section className={styles.section}>
        <HintedHeading rank="h2" className="t-heading" title={t('console.model.tasks')} about={t('console.model.tasksNote')} />
        <div className={styles.toolbar}>
          <TaskFilters query={query} onChange={update} />
          <OutcomeLegend storageKey={OUTCOME_LEGEND_KEY} />
        </div>
        {page.items.length === 0 ? (
          <div className="t-small c-muted">
            <p>{t(page.total ? 'console.changelog.outside' : 'console.tasks.empty')}</p>
            <SmallPill onClick={() => update(page.total ? { offset: 0 } : MODEL_TASK_PARAMS)}>{t(page.total ? 'console.changelog.first' : 'console.changelog.reset')}</SmallPill>
          </div>
        ) : <ModelTaskTable benchmarkId={benchmark.id} modelId={detail.model.id} harness={shown.harness} rows={page.items} />}
        <footer className={styles.footer}>
          <FailureLegend />
          {page.total > MODEL_TASK_PAGE_SIZE && page.items.length > 0 && (
            <Pager
              label={t('console.model.range', { from: shown.offset + 1, to: last, total: page.total })} atStart={updating || shown.offset === 0} atEnd={updating || last >= page.total}
              onPrevious={() => update({ offset: shown.offset - MODEL_TASK_PAGE_SIZE })} onNext={() => update({ offset: last })}
            />
          )}
        </footer>
      </section>
    </div>
  );
}
