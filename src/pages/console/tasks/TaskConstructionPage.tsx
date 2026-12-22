import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useTaskConstruction } from '../../../api/consoleClient';
import { ConstructionDetail, ConstructionDetailTitle } from '../../../components/construction/ConstructionDetails';
import { ConstructionGraph } from '../../../components/construction/ConstructionGraph';
import { ConstructionMatrix, type MatrixSelection } from '../../../components/construction/ConstructionMatrix';
import { ConstructionStages } from '../../../components/construction/ConstructionStages';
import { trafficCode, versionName } from '../../../components/construction/labels';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { searchOf } from '../../../routes/address';
import { benchmarkSectionPath, consoleBenchmarkPath } from '../../../routes/console';
import { consoleRunsPath } from '../../../routes/consoleRuns';
import { CONSTRUCTION_COLUMN_PAGE_SIZE, CONSTRUCTION_PARAMS, CONSTRUCTION_ROW_PAGE_SIZE, consoleTaskPath, parseConstructionView, type ConstructionView } from '../../../routes/consoleTasks';
import { BackButton, ButtonLink, IconButton, SegmentedControl, TextLink } from '../../../ui/controls';
import { CloseIcon, GraphIcon, TableIcon } from '../../../ui/icons';
import { HintedHeading } from '../../../ui/content';
import { DetailSplit, DropdownDetail } from '../../../ui/split';
import { TaskConstructionArchive } from './TaskConstructionArchive';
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
  if ((construction && 'commits' in construction) || (!construction && benchmark.constructionMonitor)) {
    return <TaskConstructionArchive task={task} construction={construction} />;
  }
  const view = parseConstructionView(params);
  const rows = { offset: view.rowOffset ?? pageStartOf(construction?.versions, view.version, CONSTRUCTION_ROW_PAGE_SIZE), size: CONSTRUCTION_ROW_PAGE_SIZE };
  const columns = { offset: view.columnOffset ?? pageStartOf(construction?.trafficClasses, view.traffic, CONSTRUCTION_COLUMN_PAGE_SIZE), size: CONSTRUCTION_COLUMN_PAGE_SIZE };
  const pages = { rowOffset: rows.offset, columnOffset: columns.offset };
  const show = (next: ConstructionView) => setParams(searchOf(CONSTRUCTION_PARAMS, next), { preventScrollReset: true });
  const lastCell = view.version && view.traffic
    ? { returnVersion: view.version, returnTraffic: view.traffic }
    : { returnVersion: view.returnVersion, returnTraffic: view.returnTraffic };
  function select({ version, traffic }: MatrixSelection) {
    const close = version === view.version && traffic === view.traffic;
    show({
      ...(view.display !== 'graph' && pages), display: view.display, expand: view.expand,
      ...(close || !version || !traffic ? lastCell : {}),
      ...(!close && { version, traffic }),
    });
  }
  const original = view.display === 'graph' ? lastCell : { returnVersion: view.returnVersion, returnTraffic: view.returnTraffic };
  const title = construction && <ConstructionDetailTitle record={construction} selection={view} />;
  const detail = construction && (view.version !== undefined || view.traffic !== undefined) ? <ConstructionDetail record={construction} selection={view} /> : undefined;
  const closeDetail = () => select({ version: view.version, traffic: view.traffic });
  const dropdown = detail && (
    <>
      <div className={styles.detailTitle}><span className="t-label">{title}</span><IconButton label={t('ui.closeDetail')} onClick={closeDetail}><CloseIcon /></IconButton></div>
      {detail}
    </>
  );
  // Until the versions are checked against the traffic, only the graph of the commits has anything to show.
  const checked = (construction?.versions.length ?? 0) > 0;
  const blocks = construction?.groups.filter(group => group.kind === 'block').length ?? 0;
  const commits = construction?.groups.reduce((sum, group) => sum + group.commits.length, 0) ?? 0;
  const versionIssue = construction?.versions.find(version => !version.qualified);
  const trafficIssue = construction?.trafficClasses.find(item => !item.qualified);
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmarkId) }, { label: t('console.construction.title'), to: benchmarkSectionPath(benchmarkId, 'construction') }, { label: task.id, to: consoleTaskPath(benchmarkId, taskId) }]}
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
              <HintedHeading rank="h2" className="t-heading" title={t('console.construction.matrix')} about={t(view.display === 'graph' ? 'console.construction.graphHint' : 'console.construction.matrixHint')} />
              <SegmentedControl
                label={t('console.construction.display')} value={view.display ?? 'matrix'}
                choices={[
                  { value: 'matrix', label: t('console.construction.displayMatrix'), icon: <TableIcon /> },
                  { value: 'graph', label: t('console.construction.displayGraph'), icon: <GraphIcon /> },
                ]}
                onChange={display => show({ ...view, display: display === 'matrix' ? undefined : display })}
              />
            </header>
            {checked && (
              <div className={styles.tally}>
                <span className="t-small c-muted">{t('console.construction.assessedVersions', { qualified: tally.versionsQualified, total: construction.versions.length })}</span>
                <span className="t-small c-muted">{t('console.construction.assessedTraffic', { qualified: tally.classesQualified, total: construction.trafficClasses.length })}</span>
                {original.returnVersion && original.returnTraffic ? (
                  <BackButton onClick={() => show({ version: original.returnVersion, traffic: original.returnTraffic, expand: view.expand })}>{t('console.construction.returnToCell')}</BackButton>
                ) : (
                  <>
                    {versionIssue && (
                      <TextLink className="t-small" onClick={() => show({
                        version: versionIssue.id, traffic: versionIssue.block ? construction.trafficClasses.find(item => item.block === versionIssue.block)?.id : undefined,
                      })}>{t('console.construction.why', { name: t('console.construction.versionLabel', { name: versionName(t, construction, versionIssue) }) })}</TextLink>
                    )}
                    {trafficIssue && (
                      <TextLink className="t-small" onClick={() => show({
                        traffic: trafficIssue.id, version: trafficIssue.block ? construction.versions.find(item => item.block === trafficIssue.block)?.id : undefined,
                      })}>{t('console.construction.why', { name: t('console.construction.trafficLabel', { name: trafficCode(t, trafficIssue) }) })}</TextLink>
                    )}
                  </>
                )}
              </div>
            )}
            <DetailSplit
              title={title}
              detail={detail}
              onClose={closeDetail}
              list={view.display === 'graph' ? (
                <>
                  <ConstructionGraph
                    record={construction} selection={view}
                    onSelect={select}
                    onExpand={group => show({ ...view, expand: view.expand === group ? undefined : group })}
                  />
                  <DropdownDetail open={detail !== undefined}>{dropdown}</DropdownDetail>
                </>
              ) : !checked ? <p className="t-small c-muted">{t('console.construction.unchecked')}</p> : (
                <ConstructionMatrix
                  record={construction} selection={view} rows={rows} columns={columns} detail={dropdown}
                  onRows={offset => show({ ...view, rowOffset: offset })} onColumns={offset => show({ ...view, columnOffset: offset })}
                  onLocate={() => show({ ...view, rowOffset: undefined, columnOffset: undefined })}
                  onSelect={select}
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
