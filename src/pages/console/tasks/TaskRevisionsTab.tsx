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
  const revisions = useTaskRevisions(task.benchmark.id, task.id);
  if (version && !revisions.some(revision => revision.version === version)) {
    throw new Error(`${task.id} has no version ${version}`);
  }
  return <TaskRevisionList revisions={revisions} version={version} />;
}

function RevisionLineage({ task, view }: RevisionsProps) {
  const { t } = useTranslation();
  const [, setParams] = useSearchParams();
  const { versions } = useTaskLineage(task.benchmark.id, task.id);
  const selected = versions.find(version => view.version
    ? version.taskId === (view.revisionTask ?? task.id) && version.version === view.version
    : version.current);
  return (
    <>
      <TaskLineageGraph
        taskId={task.id} versions={versions} selected={selected}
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
  const { patch } = useTaskRevisionPatch(benchmarkId, target);
  return <PatchView text={patch} />;
}
