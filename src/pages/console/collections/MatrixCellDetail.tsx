import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { useTaskResults } from '../../../api/consoleClient';
import type { MatrixCell, ModelRef, TaskRef } from '../../../api/types';
import { OutcomeDot } from '../../../components/run/Outcome';
import { consoleModelPath } from '../../../routes/consoleModels';
import { consoleRunPath } from '../../../routes/consoleRuns';
import { Loading } from '../../../ui/content';
import { TextLink } from '../../../ui/controls';
import { Dialog } from '../../../ui/dialog';
import styles from './CollectionPages.module.css';

export interface MatrixSelection {
  task: TaskRef;
  model: ModelRef;
  cell: MatrixCell;
}

/** Fetch only the chosen intersection, keeping the matrix, its order and its scroll position mounted. */
export function MatrixCellDetail({ benchmarkId, tag, selection, onClose }: {
  benchmarkId: string; tag: string; selection: MatrixSelection; onClose: () => void;
}) {
  const { t } = useTranslation();
  const { model, task, cell } = selection;
  return (
    <Dialog title={`${model.name} · ${task.title}`} onClose={onClose}>
      <p className="t-small c-muted">{model.vendor.name} · {tag} · {task.id}</p>
      {cell.runs ? (
        <Suspense fallback={<Loading />}>
          <IntersectionRuns benchmarkId={benchmarkId} task={task.id} model={model.id} />
        </Suspense>
      ) : <p className="t-small">{t('console.collection.noRuns')}</p>}
      <TextLink className="t-small" to={consoleModelPath(benchmarkId, model.id, { tag, task: task.id })}>{t('console.collection.model')}</TextLink>
    </Dialog>
  );
}

function IntersectionRuns({ benchmarkId, task, model }: { benchmarkId: string; task: string; model: string }) {
  const { t } = useTranslation();
  const { entrants } = useTaskResults(benchmarkId, task, { model });
  return entrants.map(({ harness, result, runs }) => (
    <section key={harness.id} className={styles.attempts}>
      <h3 className="t-label">{harness.name} · {t('console.model.passed', { passed: result.passed, counted: runs.filter(run => run.counted).length })}</h3>
      {runs.map(run => (
        <div key={run.id} className="t-small">
          <OutcomeDot outcome={run.outcome} />
          <TextLink to={consoleRunPath(benchmarkId, run.id)}>{t('console.task.runs.runOf', { attempt: run.attempt, outcome: t(`runs.outcome.${run.outcome}`) })}</TextLink>
          {!run.counted && <span className="t-micro c-muted">{t(run.outcome === 'executionFailed' ? 'console.collection.reason' : 'console.collection.unknown')}</span>}
        </div>
      ))}
    </section>
  ));
}
