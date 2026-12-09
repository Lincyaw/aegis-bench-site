import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { taskVersionKey } from '../../../api/constraints';
import { useTaskLineage, useTaskRevisionComparison, useTaskRevisionPatch, useTaskRevisions } from '../../../api/consoleClient';
import type { ConsoleTaskDetail, TaskVersionRef } from '../../../api/types';
import { HuggingFaceBoundary } from '../../../components/run/HuggingFace';
import { TaskLineageGraph } from '../../../components/task/TaskLineageGraph';
import { TaskRevisionComparisonTable } from '../../../components/task/TaskRevisionComparison';
import { TaskRevisionList } from '../../../components/task/TaskRevisionList';
import { searchOf } from '../../../routes/address';
import { consoleRunPath } from '../../../routes/consoleRuns';
import { REVISION_CHANGE_DETAIL, TASK_PAGE_PARAMS, TASK_REVISION_VIEWS, consoleTaskPath, type TaskPageView } from '../../../routes/consoleTasks';
import { Loading } from '../../../ui/content';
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
          ...view, version, revisionView: 'lineage', revisionTask: taskId === task.id ? undefined : taskId, revisionDetail: undefined,
        }), { preventScrollReset: true })}
        taskPath={version => consoleTaskPath(task.benchmark.id, version.taskId, {
          tab: 'revisions', revisionView: 'lineage', version: version.version, model: view.model, harness: view.harness,
        })}
      />
      {selected?.parent ? (
        <Suspense fallback={<Loading />}>
          <RevisionComparison key={taskVersionKey(selected)} task={task} view={view} target={selected} />
        </Suspense>
      ) : <p className="t-small c-muted">{t(selected ? 'console.task.revisions.noParent' : 'console.task.revisions.noVersion')}</p>}
    </>
  );
}

function RevisionComparison({ task, view, target }: RevisionsProps & { target: TaskVersionRef }) {
  const [, setParams] = useSearchParams();
  const benchmarkId = task.benchmark.id;
  const comparison = useTaskRevisionComparison(benchmarkId, target, view);
  return (
    <TaskRevisionComparisonTable
      comparison={comparison} openEntrant={view.revisionDetail} changeOpen={view.revisionDetail === REVISION_CHANGE_DETAIL}
      onOpenEntrant={revisionDetail => setParams(searchOf(TASK_PAGE_PARAMS, { ...view, revisionDetail }), { replace: true, preventScrollReset: true })}
      onToggleChange={() => setParams(searchOf(TASK_PAGE_PARAMS, {
        ...view, revisionDetail: view.revisionDetail === REVISION_CHANGE_DETAIL ? undefined : REVISION_CHANGE_DETAIL,
      }), { replace: true, preventScrollReset: true })}
      runPath={runId => consoleRunPath(benchmarkId, runId)}
      patch={<HuggingFaceBoundary resetKey={taskVersionKey(target)}><Suspense fallback={<Loading />}><RevisionPatch benchmarkId={benchmarkId} target={target} /></Suspense></HuggingFaceBoundary>}
    />
  );
}

function RevisionPatch({ benchmarkId, target }: { benchmarkId: string; target: TaskVersionRef }) {
  const { t } = useTranslation();
  const { patch, omittedFiles } = useTaskRevisionPatch(benchmarkId, target);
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
