import { useTranslation } from 'react-i18next';
import { consoleConstructionPhaseValues } from '../../api/schema';
import type { ConstructionEntry, ConstructionLiveRun } from '../../api/types';
import { CheckIcon, PauseIcon } from '../../ui/icons';
import styles from './ConstructionRunPhases.module.css';

/** The overview and the run reader use the same state, words and shape for each phase. */
export function ConstructionPhaseMark({ run, phase }: {
  run: Pick<ConstructionEntry, 'phase' | 'state' | 'outcome'>; phase: NonNullable<ConstructionEntry['phase']>;
}) {
  const { t } = useTranslation();
  const current = run.phase === undefined ? -1 : consoleConstructionPhaseValues.indexOf(run.phase);
  const index = consoleConstructionPhaseValues.indexOf(phase);
  const currentState = run.state === 'waiting' ? 'waiting' : run.state === 'running' ? 'active' : run.state === 'ended' ? 'stopped' : 'unknown';
  const state = run.outcome === 'accepted' || index < current ? 'completed'
    : index === current ? currentState : current < 0 ? 'unknown' : 'pending';
  return <span className={styles.state} data-phase-state={state}>
    <span className={styles.mark} aria-hidden="true">
      {state === 'completed' ? <CheckIcon /> : state === 'waiting' ? <PauseIcon /> : <span />}
    </span>
    {t(`console.construction.monitor.phaseState.${state}`)}
  </span>;
}

export function ConstructionRunContext({ task, run, round }: { task: string; run: ConstructionLiveRun; round?: number }) {
  const { t } = useTranslation();
  return <div className={styles.context}>
    <strong className="t-label">{round === undefined ? `${task} · ${run.id}`
      : t('console.construction.board.logsFor', { task, round: round + 1, run: run.id })}</strong>
    <span className="t-small c-muted">{[
      round !== run.round && t('console.construction.board.currentRound', { round: run.round + 1 }),
      run.phase && t(`console.construction.monitor.phase.${run.phase}`),
      t(`console.construction.live.state.${run.state}`),
    ].filter(Boolean).join(' · ')}</span>
  </div>;
}

export function ConstructionRunPhases({ run }: { run: ConstructionLiveRun }) {
  const { t } = useTranslation();
  return <ol className={styles.phases} aria-label={t('console.construction.monitor.phases')}>
    {consoleConstructionPhaseValues.map(phase => (
      <li key={phase} aria-current={run.phase === phase && run.state !== 'ended' ? 'step' : undefined}>
        {t(`console.construction.monitor.phase.${phase}`)}
        <ConstructionPhaseMark run={run} phase={phase} />
      </li>
    ))}
  </ol>;
}
