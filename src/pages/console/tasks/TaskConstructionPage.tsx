import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useTaskConstruction } from '../../../api/consoleClient';
import { ConstructionDetail, ConstructionDetailTitle } from '../../../components/construction/ConstructionDetails';
import { ConstructionGraph } from '../../../components/construction/ConstructionGraph';
import { ConstructionMatrix } from '../../../components/construction/ConstructionMatrix';
import { ConstructionStages } from '../../../components/construction/ConstructionStages';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { VerdictMark } from '../../../components/traffic/TrafficMarks';
import { searchOf } from '../../../routes/address';
import { consoleRunsPath } from '../../../routes/consoleRuns';
import { CONSTRUCTION_COLUMN_PAGE_SIZE, CONSTRUCTION_PARAMS, CONSTRUCTION_ROW_PAGE_SIZE, consoleTaskPath, consoleTasksPath, parseConstructionView, type ConstructionView } from '../../../routes/consoleTasks';
import { ButtonLink, SegmentedControl } from '../../../ui/controls';
import { GraphIcon, TableIcon } from '../../../ui/icons';
import { HintedHeading } from '../../../ui/content';
import { DetailSplit, DropdownDetail } from '../../../ui/split';
import styles from './TaskConstructionPage.module.css';

/**
 * How a task was built, for checking it: the steps of building it, and the matrix of its versions against its traffic
 * classes, whose rows, columns and cells open beside it. Agent runs are not part of it; a link leads to the task's runs.
 */
export function TaskConstructionPage() {
  const { t } = useTranslation();
  const { benchmarkId = '', taskId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const { task, construction, tally } = useTaskConstruction(benchmarkId, taskId);
  const view = parseConstructionView(params);
  const rows = { offset: view.rowOffset ?? pageStartOf(construction?.versions, view.version, CONSTRUCTION_ROW_PAGE_SIZE), size: CONSTRUCTION_ROW_PAGE_SIZE };
  const columns = { offset: view.columnOffset ?? pageStartOf(construction?.trafficClasses, view.traffic, CONSTRUCTION_COLUMN_PAGE_SIZE), size: CONSTRUCTION_COLUMN_PAGE_SIZE };
  const pages = { rowOffset: rows.offset || undefined, columnOffset: columns.offset || undefined };
  const show = (next: ConstructionView) => setParams(searchOf(CONSTRUCTION_PARAMS, { ...pages, ...next }), { preventScrollReset: true });
  const title = construction && <ConstructionDetailTitle record={construction} selection={view} />;
  const detail = construction && (view.version !== undefined || view.traffic !== undefined) ? <ConstructionDetail record={construction} selection={view} /> : undefined;
  // Until the versions are checked against the traffic, only the graph of the commits has anything to show.
  const checked = (construction?.versions.length ?? 0) > 0;
  const blocks = construction?.groups.filter(group => group.kind === 'block').length ?? 0;
  const commits = construction?.groups.reduce((sum, group) => sum + group.commits.length, 0) ?? 0;
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleTasksPath(benchmarkId) }, { label: task.id, to: consoleTaskPath(benchmarkId, taskId) }, { label: t('console.construction.title') }]}
        title={task.title}
        lead={construction && [
          t('console.construction.blocks', { count: blocks }),
          t('console.construction.defects', { count: construction.defects }),
          t('console.construction.commits', { count: commits }),
        ].join(' · ')}
        actions={<ButtonLink variant="quiet" size="medium" to={consoleRunsPath(benchmarkId, { task: taskId })}>{t('console.construction.viewRuns')}</ButtonLink>}
      />
      {construction && tally ? (
        <>
          <ConstructionStages progress={construction.progress} />
          <section className={styles.section}>
            <header className={styles.sectionHead}>
              <HintedHeading rank="h2" className="t-heading" title={t('console.construction.matrix')} about={t('console.construction.matrixHint')} />
              <SegmentedControl
                label={t('console.construction.display')} value={view.display ?? 'matrix'}
                choices={[
                  { value: 'matrix', label: t('console.construction.displayMatrix'), icon: <TableIcon /> },
                  { value: 'graph', label: t('console.construction.displayGraph'), icon: <GraphIcon /> },
                ]}
                onChange={display => show({ ...view, display: display === 'matrix' ? undefined : display })}
              />
              {checked && (
                <span className={styles.tally}>
                  <VerdictMark qualified label={t('console.construction.qualified')} /><span className="t-numeric">{tally.qualified}</span>
                  <VerdictMark qualified={false} label={t('console.construction.unqualified')} /><span className="t-numeric">{tally.unqualified}</span>
                </span>
              )}
            </header>
            <DetailSplit
              title={title}
              detail={detail}
              onClose={() => show({ display: view.display, expand: view.expand })}
              list={view.display === 'graph' ? (
                <>
                  <ConstructionGraph
                    record={construction} selection={view}
                    onSelect={selection => show(selection.version === view.version && view.traffic === undefined ? { display: view.display, expand: view.expand } : { ...selection, display: view.display, expand: view.expand })}
                    onExpand={group => show({ ...view, expand: view.expand === group ? undefined : group })}
                  />
                  <DropdownDetail open={detail !== undefined}><p className="t-label">{title}</p>{detail}</DropdownDetail>
                </>
              ) : !checked ? <p className="t-small c-muted">{t('console.construction.unchecked')}</p> : (
                <ConstructionMatrix
                  record={construction} selection={view} rows={rows} columns={columns} detail={detail && <><p className="t-label">{title}</p>{detail}</>}
                  onRows={offset => show({ ...view, rowOffset: offset || undefined })} onColumns={offset => show({ ...view, columnOffset: offset || undefined })}
                  onSelect={selection => show(selection.version === view.version && selection.traffic === view.traffic ? { display: view.display, expand: view.expand } : { ...selection, display: view.display, expand: view.expand })}
                  onExpand={group => show({ ...view, expand: view.expand === group ? undefined : group })}
                />
              )}
            />
          </section>
        </>
      ) : <p className="t-small c-muted">{t('console.construction.empty')}</p>}
    </div>
  );
}

/** Where the page that holds an item starts, so that a link to a row or a column off the first page shows it. */
function pageStartOf(items: { id: string }[] | undefined, id: string | undefined, pageSize: number): number {
  const index = items?.findIndex(item => item.id === id) ?? -1;
  return index < 0 ? 0 : index - (index % pageSize);
}
