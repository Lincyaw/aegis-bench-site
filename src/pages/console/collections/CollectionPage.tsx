import { clsx } from 'clsx';
import { Suspense, useDeferredValue, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useCollectionMatrix, useCollectionModels, useCollections, useConsoleBenchmark } from '../../../api/consoleClient';
import { consoleTaskOrderValues } from '../../../api/schema';
import type { ConsoleBenchmark, MatrixRow, ModelRef, TaskOrder } from '../../../api/types';
import { CostFrontierChart, FailureChart, RankingChart } from '../../../components/collection/CollectionCharts';
import { VendorBadge } from '../../../components/model/ModelBadge';
import { FailureLegend } from '../../../components/result/FailureBar';
import { ResultTable } from '../../../components/result/ResultTable';
import { formatRate, NO_VALUE } from '../../../components/result/presentation';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { LocaleLink } from '../../../i18n/LocaleRouting';
import { consoleBenchmarkPath } from '../../../routes/console';
import { searchOf } from '../../../routes/address';
import {
  COLLECTION_CHARTS, COLLECTION_PARAMS, COLLECTION_TABS, MATRIX_PAGE_SIZE, collectionPath, collectionsPath, parseCollectionView, type CollectionView,
} from '../../../routes/consoleCollections';
import { consoleModelPath } from '../../../routes/consoleModels';
import { consoleTaskPath } from '../../../routes/consoleTasks';
import { Loading, Tag } from '../../../ui/content';
import { SegmentedControl, Select } from '../../../ui/controls';
import { InfoHint } from '../../../ui/hint';
import { Pager, Tab, TabRow } from '../../../ui/navigation';
import table from '../../../ui/table.module.css';
import { MatrixCellDetail, type MatrixSelection } from './MatrixCellDetail';
import styles from './CollectionPages.module.css';

/** One collection: its tasks against every model, every model's result on them, and charts that compare the models. */
export function CollectionPage() {
  const { t } = useTranslation();
  const { benchmarkId = '', tag = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const collection = useCollections(benchmark.id).find(candidate => candidate.tag === tag);
  if (!collection) {
    throw new Error(`no collection ${tag} in ${benchmark.name}`);
  }
  const view = parseCollectionView(params);
  const onView = (next: Partial<CollectionView>) => setParams(searchOf(COLLECTION_PARAMS, { ...view, ...next }), { replace: true, preventScrollReset: true });
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.collections.title'), to: collectionsPath(benchmark.id) }, { label: tag }]}
        title={tag} lead={t('console.collection.lead', { count: collection.taskCount, tag })}
      />
      <TabRow current={view.tab} className={styles.tabs} aria-label={t('console.collection.tabList')}>
        {COLLECTION_TABS.map(tab => (
          <Tab key={tab} id={tab} current={view.tab} to={collectionPath(benchmark.id, tag, { ...view, tab })}>{t(`console.collection.tabs.${tab}`)}</Tab>
        ))}
      </TabRow>
      <Suspense fallback={<Loading />}>
        {view.tab === 'matrix' && <CollectionMatrix benchmark={benchmark} tag={tag} view={view} onView={onView} />}
        {view.tab === 'models' && <CollectionModels benchmark={benchmark} tag={tag} />}
        {view.tab === 'analysis' && <CollectionAnalysis benchmark={benchmark} tag={tag} view={view} onView={onView} />}
      </Suspense>
    </div>
  );
}

/** The collection's tasks against every model; each cell opens that model's runs on the task. */
export function CollectionMatrix({ benchmark, tag, view, onView }: { benchmark: ConsoleBenchmark; tag: string; view: CollectionView; onView: (next: Partial<CollectionView>) => void }) {
  const { t } = useTranslation();
  // The page in view stays until the next one arrives.
  const shown = useDeferredValue(view);
  const page = useCollectionMatrix(benchmark.id, tag, shown.order, shown.offset, MATRIX_PAGE_SIZE);
  const [selection, setSelection] = useState<MatrixSelection>();
  const columns = { '--columns': `var(--task-width) repeat(${page.models.length}, minmax(6rem, 1fr))` } as CSSProperties;
  const last = shown.offset + page.items.length;
  const updating = view.offset !== shown.offset || view.order !== shown.order;
  return (
    <div className={styles.section}>
      <div className={styles.switch}>
        <Select
          label={t('console.tasks.orderFilter')} value={view.order} onChange={order => onView({ order: order as TaskOrder, offset: 0 })}
          choices={consoleTaskOrderValues.map(order => ({ value: order, label: t(`console.collection.order.${order}`) }))}
        />
        <InfoHint label={t('ui.about', { subject: t('console.collection.tabs.matrix') })}>{t('console.collection.matrixNote')}</InfoHint>
      </div>
      <div className={clsx(styles.switch, 't-small c-muted')}>
        <span>{t('console.collection.legend')}</span>
        <span className={styles.scale}>0%<span />100%</span>
        {updating && <span role="status">{t('console.model.updating')}</span>}
      </div>
      <div className={styles.matrixScroll} aria-busy={updating}>
        <div className={clsx(table.table, styles.matrix)} style={columns} role="table" aria-label={t('console.collection.tabs.matrix')}>
          <div className={clsx(table.row, table.head)} role="row">
            <span role="columnheader" className="t-micro c-muted">{t('console.collection.column.task')} · {t('console.models.column.passRate')}</span>
            {page.models.map(model => (
              <span key={model.id} role="columnheader" className={styles.matrixHead}>
                <span className="t-small">{model.name}</span>
                <span className="t-micro c-muted"><VendorBadge model={model} />{model.vendor.name}</span>
              </span>
            ))}
          </div>
          {page.items.map(row => <MatrixTaskRow key={row.task.id} benchmarkId={benchmark.id} row={row} models={page.models} onSelect={setSelection} />)}
        </div>
      </div>
      {selection && <MatrixCellDetail benchmarkId={benchmark.id} tag={tag} selection={selection} onClose={() => setSelection(undefined)} />}
      {page.total > MATRIX_PAGE_SIZE && (
        <Pager
          className={styles.pager} label={t('console.collection.range', { from: shown.offset + 1, to: last, total: page.total })} atStart={updating || shown.offset === 0} atEnd={updating || last >= page.total}
          onPrevious={() => onView({ offset: shown.offset - MATRIX_PAGE_SIZE })} onNext={() => onView({ offset: last })}
        />
      )}
    </div>
  );
}

function MatrixTaskRow({ benchmarkId, row, models, onSelect }: {
  benchmarkId: string; row: MatrixRow; models: ModelRef[]; onSelect: (selection: MatrixSelection) => void;
}) {
  const { t } = useTranslation();
  const passed = row.cells.reduce((sum, cell) => sum + cell.passed, 0);
  const counted = row.cells.reduce((sum, cell) => sum + cell.counted, 0);
  return (
    <div className={table.row} role="row">
      <span role="rowheader" className={styles.task}>
        <LocaleLink to={consoleTaskPath(benchmarkId, row.task.id)} className="t-small">{row.task.title}</LocaleLink>
        <span className="t-mono c-faint">{row.task.id}</span>
        <span className="t-micro">{counted ? `${formatRate(passed / counted)} · ${passed} / ${counted}` : NO_VALUE}</span>
      </span>
      {row.cells.map((cell, index) => {
        const model = models[index];
        const status = cell.counted ? undefined : t(cell.runs ? 'console.collection.excluded' : 'console.collection.noRuns');
        const label = status ? `${model.name} · ${row.task.title} · ${status}` : t('console.collection.cell', { model: model.name, task: row.task.title, passed: cell.passed, counted: cell.counted });
        return (
          <span key={model.id} role="cell">
            <button type="button" className={clsx(styles.cell, 't-micro')} title={label} aria-label={label} aria-haspopup="dialog" data-empty={Boolean(status)}
              style={{ '--share': cell.passRate } as CSSProperties} onClick={() => onSelect({ model, task: row.task, cell })}>
              {status ?? `${cell.passed} / ${cell.counted}`}
            </button>
          </span>
        );
      })}
    </div>
  );
}

/** Every model's result on the collection's tasks; a row opens the model on them. */
export function CollectionModels({ benchmark, tag }: { benchmark: ConsoleBenchmark; tag: string }) {
  const { t } = useTranslation();
  const models = useCollectionModels(benchmark.id, tag);
  return (
    <div className={styles.section}>
      <ResultTable
        label={t('console.collection.tabs.models')} heads={[t('console.models.column.model')]} lead="minmax(14rem, 1.6fr)"
        rows={models.map(({ model, result, onCostFrontier }) => ({
          id: model.id, result,
          scope: { name: `${tag} · ${model.name}`, benchmarkId: benchmark.id, query: { tag, model: model.id } },
          cells: [
            <span key="model" role="cell" className={styles.model}>
              <VendorBadge model={model} />
              <LocaleLink className={clsx(table.primary, 't-label')} to={consoleModelPath(benchmark.id, model.id, { tag })}>{model.name}</LocaleLink>
              {onCostFrontier && <Tag dashed>{t('console.collection.frontier')}</Tag>}
            </span>,
          ],
        }))}
      />
      <FailureLegend />
    </div>
  );
}

/** Charts that compare the models on the collection: their pass rates, their cost against pass rate, and why they fail. */
export function CollectionAnalysis({ benchmark, tag, view, onView }: { benchmark: ConsoleBenchmark; tag: string; view: CollectionView; onView: (next: Partial<CollectionView>) => void }) {
  const { t } = useTranslation();
  const models = useCollectionModels(benchmark.id, tag);
  const notes = { ranking: t('console.collection.rankingNote'), cost: t('console.collection.costNote'), failures: t('console.collection.failuresNote') };
  return (
    <div className={styles.section}>
      <div className={styles.switch}>
        <SegmentedControl
          label={t('console.collection.chartLabel')} value={view.chart} onChange={chart => onView({ chart })}
          choices={COLLECTION_CHARTS.map(chart => ({ value: chart, label: t(`console.collection.charts.${chart}`) }))}
        />
        <InfoHint label={t('ui.about', { subject: t(`console.collection.charts.${view.chart}`) })}>
          <p>{notes[view.chart]}</p><p>{t('console.collection.tableNote')}</p>
        </InfoHint>
      </div>
      <figure className={styles.figure}>
        {view.chart === 'ranking' && <RankingChart models={models} />}
        {view.chart === 'cost' && <CostFrontierChart models={models} />}
        {view.chart === 'failures' && <FailureChart models={models} benchmarkId={benchmark.id} tag={tag} />}
      </figure>
    </div>
  );
}
