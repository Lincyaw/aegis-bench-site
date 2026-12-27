import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { combinationKey } from '../../api/constraints';
import { runOutcomeValues } from '../../api/schema';
import type { Combination, RunRef, TaskPage, TaskSummary } from '../../api/types';
import { MoreButton, SmallPill } from '../../ui/controls';
import { Hint, InfoHint } from '../../ui/hint';
import { CombinationLabel } from '../model/ModelBadge';
import { formatRate } from '../result/presentation';
import { OutcomeDot, OutcomeText } from './Outcome';
import styles from './RunRecords.module.css';

/** An inline key keeps the controls and the selected attempt visible on first visit. */
export function AttemptKey() {
  const { t } = useTranslation();
  return (
    <span className={clsx(styles.key, 't-small')}>
      {runOutcomeValues.map(outcome => <OutcomeText key={outcome} outcome={outcome}>{t(`runs.outcome.${outcome}`)}</OutcomeText>)}
    </span>
  );
}

/** A pane of the run records browser: its head, then its list, which scrolls on its own, and the button that loads more of it. */
export function Pane({ label, busy, className, children }: { label?: string; busy?: boolean; className?: string; children: ReactNode }) {
  return <div className={clsx(styles.column, className)} role={label ? 'region' : undefined} aria-label={label} aria-busy={busy}>{children}</div>;
}

export function PaneHead({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx(styles.columnHead, className)}>{children}</div>;
}

export function PaneList({ children }: { children: ReactNode }) {
  return <ol className={styles.scroll}>{children}</ol>;
}

export function PaneEmpty({ children }: { children: ReactNode }) {
  return <li className={clsx(styles.empty, 't-small c-faint')}>{children}</li>;
}

export function PaneMore({ label, loading, onClick }: { label: string; loading: boolean; onClick: () => void }) {
  return <MoreButton className={styles.more} label={label} loading={loading} onClick={onClick} />;
}

/** A pass rate as the run records write it, or that no run counts when there is none. */
export function PassRateText({ rate }: { rate: number | undefined }) {
  const { t } = useTranslation();
  return rate === undefined ? t('runs.noCountedRun') : t('runs.passRate', { rate: formatRate(rate) });
}

/** The measured denominator belongs to the task or combination, regardless of the outcome filter. */
export function AttemptCounts({ tally, matched }: { tally: TaskSummary['tally']; matched?: number }) {
  const { t } = useTranslation();
  return (
    <span className={clsx(styles.tally, 't-micro c-muted')}>
      {matched !== undefined && <span>{t('runs.matched', { count: matched })}</span>}
      <span>{t('runs.tally', { ...tally, count: tally.runs })}</span>
      {tally.counted < tally.runs && <InfoHint label={t('runs.countingRule')}>{t('runs.excluded', { count: tally.runs - tally.counted })}</InfoHint>}
    </span>
  );
}

export function TaskColumn({ tasks, total, busy, currentTask, onTask, loadingMore, failed, onMore }: {
  tasks: TaskPage; total: number; busy: boolean; currentTask: string | undefined; onTask: (task: string) => void;
  loadingMore: boolean; failed: boolean; onMore: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pane label={t('runs.tasks')} busy={busy}>
      <PaneHead>
        <span className="t-label">{t('runs.tasks')}</span>
        <span role="status" className="t-micro c-muted">{busy ? t('runs.updating') : t('runs.matchingTasks', { matches: tasks.total, total })}</span>
      </PaneHead>
      <PaneList>
        {tasks.items.map(task => (
          <li key={task.id}>
            <button type="button" className={styles.task} onClick={() => onTask(task.id)} aria-current={task.id === currentTask ? 'true' : undefined}>
              <span className={styles.taskTop}><span className="t-mono c-faint">{task.id}</span><span className="t-micro c-faint"><PassRateText rate={task.passRate} /></span></span>
              <span className="t-small">{task.title}</span>
            </button>
          </li>
        ))}
        {tasks.items.length === 0 && <PaneEmpty>{t('runs.noTasks')}</PaneEmpty>}
      </PaneList>
      {tasks.items.length < tasks.total && (
        <PaneMore label={failed ? t('runs.retryPage') : t('runs.loadMore', { shown: tasks.items.length, total: tasks.total })} loading={loadingMore} onClick={onMore} />
      )}
    </Pane>
  );
}

/** The current run in a list, or the attempts chosen for a comparison. */
export function RunChips({ runs, runId, selection, labelOf, onRun }: {
  runs: RunRef[]; runId?: string; selection?: { ids: string[]; limit: number }; labelOf: (run: RunRef) => string; onRun: (run: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <span className={styles.chips}>
      {runs.map(run => {
        const label = [labelOf(run), t(`runs.outcome.${run.outcome}`), t(run.counted ? 'runs.included' : 'runs.omitted')].join(' · ');
        const chosen = selection?.ids.includes(run.id);
        const button = (
          <SmallPill
            key={run.id} className={styles.chip} onClick={() => onRun(run.id)} aria-label={label}
            current={run.id === runId} pressed={chosen} disabled={selection && !chosen && selection.ids.length >= selection.limit}
          >
            <OutcomeDot outcome={run.outcome} />{run.attempt}
          </SmallPill>
        );
        return selection ? button : <Hint key={run.id} content={label}>{button}</Hint>;
      })}
    </span>
  );
}

export function CombinationColumn({ combinations, current, onCombination }: { combinations: Combination[]; current: string | undefined; onCombination: (combination: string) => void }) {
  const { t } = useTranslation();
  return (
    <Pane label={t('runs.combinations')}>
      <PaneHead><span className="t-label">{t('runs.combinations')}</span><span className="t-micro c-faint">{combinations.length}</span></PaneHead>
      <PaneList>
        {combinations.map(({ model, harness }) => {
          const key = combinationKey(model.id, harness.id);
          return (
            <li key={key}>
              <button type="button" className={clsx(styles.task, styles.entrant)} onClick={() => onCombination(key)} aria-current={key === current ? 'true' : undefined}>
                <CombinationLabel model={model} harness={harness} />
              </button>
            </li>
          );
        })}
      </PaneList>
    </Pane>
  );
}
