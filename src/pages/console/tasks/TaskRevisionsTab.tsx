import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { taskVersionKey } from '../../../api/constraints';
import { useTaskLineage, useTaskRevisionComparison, useTaskRevisionPatch, useTaskRevisions, useTaskValidationRuns } from '../../../api/consoleClient';
import type { ConsoleTaskDetail, TaskVersionRef } from '../../../api/types';
import { HuggingFaceBoundary } from '../../../components/run/HuggingFace';
import { TaskLineageGraph } from '../../../components/task/TaskLineageGraph';
import { RevisionFileList, TaskRevisionComparisonTable } from '../../../components/task/TaskRevisionComparison';
import { TaskRevisionList } from '../../../components/task/TaskRevisionList';
import { ValidationRow } from '../../../components/task/TaskRuns';
import { searchOf } from '../../../routes/address';
import { consoleRunPath } from '../../../routes/consoleRuns';
import { REVISION_CHANGE_DETAIL, TASK_PAGE_PARAMS, TASK_REVISION_VIEWS, consoleTaskPath, type TaskPageView } from '../../../routes/consoleTasks';
import { HintedHeading, Loading } from '../../../ui/content';
import { SegmentedControl } from '../../../ui/controls';
import { PatchView } from '../../../ui/patch';
import styles from './TaskDetailPage.module.css';

type RevisionsProps = { task: ConsoleTaskDetail; view: TaskPageView };

export function TaskRevisionsTab({ task, view }: RevisionsProps) {
  const { t } = useTranslation();
  const [, setParams] = useSearchParams();
  const display = view.revisionView ?? (view.version ? 'list' : 'lineage');
  const listVersion = view.revisionTask ? undefined : view.version;
  return (
    <section className={styles.section}>
      <div className={styles.toolbar}>
        <SegmentedControl
          label={t('console.task.revisions.viewLabel')}
          choices={TASK_REVISION_VIEWS.map(value => ({ value, label: t(`console.task.revisions.view.${value}`) }))}
          value={display}
          onChange={revisionView => setParams(searchOf(TASK_PAGE_PARAMS, { ...view, revisionView }), { replace: true, preventScrollReset: true })}
        />
      </div>
      <Suspense fallback={<Loading />}>
        {display === 'list' ? <RevisionHistory task={task} version={listVersion} /> : <RevisionLineage task={task} view={view} />}
      </Suspense>
    </section>
  );
}

function RevisionHistory({ task, version }: { task: ConsoleTaskDetail; version?: string }) {
  const { t } = useTranslation();
  const revisions = useTaskRevisions(task.benchmark.id, task.id);
  const marked = revisions.find(revision => revision.version === version)?.version;
  return <>
    {version && !marked && <p className="t-small c-muted">{t('console.task.revisions.noVersion')}</p>}
    <TaskRevisionList revisions={revisions} version={marked} />
    {marked && <Suspense fallback={<Loading />}>
      <VersionValidation benchmarkId={task.benchmark.id} target={{ taskId: task.id, version: marked }} />
    </Suspense>}
  </>;
}

function RevisionLineage({ task, view }: RevisionsProps) {
  const { t } = useTranslation();
  const [, setParams] = useSearchParams();
  const { versions, defaultVersion } = useTaskLineage(task.benchmark.id, task.id);
  const { version: requestedVersion, revisionTask = task.id } = view;
  const requested = versions.find(version => version.taskId === revisionTask && version.version === requestedVersion
    && (revisionTask === task.id || version.task));
  const selected = requested ?? versions.find(version => defaultVersion
    ? taskVersionKey(version) === taskVersionKey(defaultVersion) : version.current);
  return (
    <>
      <TaskLineageGraph
        taskId={task.id} versions={versions} defaultVersion={defaultVersion} selected={selected}
        onSelect={({ taskId, version }) => setParams(searchOf(TASK_PAGE_PARAMS, {
          ...view, version, revisionView: 'lineage', revisionTask: taskId === task.id ? undefined : taskId,
          revisionDetail: undefined, revisionFile: undefined,
        }), { preventScrollReset: true })}
        taskPath={version => consoleTaskPath(task.benchmark.id, version.taskId, {
          tab: 'revisions', revisionView: 'lineage', version: version.version, model: view.model, harness: view.harness,
        })}
      />
      {selected && <Suspense fallback={<Loading />}>
        <VersionValidation benchmarkId={task.benchmark.id} target={selected} />
      </Suspense>}
      {selected?.parent ? (
        <Suspense fallback={<Loading />}>
          <RevisionComparison key={taskVersionKey(selected)} task={task} view={view} target={selected} />
        </Suspense>
      ) : <p className="t-small c-muted">{t(selected ? 'console.task.revisions.noParent' : 'console.task.revisions.noVersion')}</p>}
    </>
  );
}

function VersionValidation({ benchmarkId, target }: { benchmarkId: string; target: TaskVersionRef }) {
  const { t } = useTranslation();
  const validations = useTaskValidationRuns(benchmarkId, target);
  return <section className={styles.section}>
    <HintedHeading rank="h2" className="t-heading" title={t('console.task.runs.validations')} about={t('console.task.runs.validationsNote')} />
    {validations.length > 0
      ? <ul className={styles.validations}>{validations.map(run => <ValidationRow key={run.agent} run={run} />)}</ul>
      : <p className="t-small c-muted">{t('console.task.revisions.noValidations')}</p>}
  </section>;
}

function RevisionComparison({ task, view, target }: RevisionsProps & { target: TaskVersionRef }) {
  const [, setParams] = useSearchParams();
  const benchmarkId = task.benchmark.id;
  const comparison = useTaskRevisionComparison(benchmarkId, target, view);
  const path = comparison.fileChanges?.find(file => file.path === view.revisionFile && file.contentChanged)?.path;
  const patch = (comparison.fileChanges === undefined || path !== undefined) && (
    <HuggingFaceBoundary resetKey={`${taskVersionKey(target)}:${path ?? ''}`}>
      <Suspense fallback={<Loading />}><RevisionPatch benchmarkId={benchmarkId} target={target} path={path} /></Suspense>
    </HuggingFaceBoundary>
  );
  return (
    <TaskRevisionComparisonTable
      comparison={comparison} openEntrant={view.revisionDetail} changeOpen={view.revisionDetail === REVISION_CHANGE_DETAIL}
      onOpenEntrant={revisionDetail => setParams(searchOf(TASK_PAGE_PARAMS, { ...view, revisionDetail }), { replace: true, preventScrollReset: true })}
      onToggleChange={() => setParams(searchOf(TASK_PAGE_PARAMS, {
        ...view, revisionDetail: view.revisionDetail === REVISION_CHANGE_DETAIL ? undefined : REVISION_CHANGE_DETAIL,
      }), { replace: true, preventScrollReset: true })}
      runPath={runId => consoleRunPath(benchmarkId, runId)}
      patch={comparison.fileChanges ? <RevisionFileList files={comparison.fileChanges} open={path} patch={patch}
        onOpen={revisionFile => setParams(searchOf(TASK_PAGE_PARAMS, { ...view, revisionFile }), { replace: true, preventScrollReset: true })}
      /> : patch}
    />
  );
}

function RevisionPatch({ benchmarkId, target, path }: { benchmarkId: string; target: TaskVersionRef; path?: string }) {
  const { t } = useTranslation();
  const { patch, omittedFiles } = useTaskRevisionPatch(benchmarkId, target, path);
  return <>
    {patch && <PatchView text={patch} />}
    {omittedFiles && omittedFiles.length > 0 && (
      <section>
        <h3 className="t-label">{t('console.task.revisions.omittedFiles')}</h3>
        <ul>{omittedFiles.map(path => <li key={path} className="t-mono">{path}</li>)}</ul>
      </section>
    )}
  </>;
}
