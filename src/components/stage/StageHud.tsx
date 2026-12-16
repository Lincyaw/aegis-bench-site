import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { StepTotal } from '../../api/types';
import { ClockIcon, CostIcon, TestsIcon, TokensIcon } from '../../ui/icons';
import { compactTokens, elapsedClock, statusCounts, testsOf, worstStatus } from './stage';
import styles from './StageHud.module.css';

/*
 * What the run had spent by the step and how its world stood, in one line above the stage: tokens, time and cost with
 * the step's increase beside each, the tests that passed of those that ran, and a dot for each layer that records a
 * status. The words for each the reader gets on hovering its icon.
 */

export interface StageHudProps {
  now: StepTotal | undefined;
  before: StepTotal | undefined;
  layers: { id: string; name: string }[];
}

export function StageHud({ now, before, layers }: StageHudProps) {
  const { t } = useTranslation();
  const tests = testsOf(now, layers.filter(layer => layer.id === 'tests').map(layer => layer.id));
  const counts = statusCounts(now);
  const increase = (after: number | undefined, prior: number | undefined) => (after === undefined || prior === undefined ? undefined : after - prior);
  return (
    <div className={styles.hud} aria-label={t('console.replay.stage.hud.label')}>
      {now?.tokens !== undefined && (
        <span className={styles.stat}>
          <TokensIcon />
          <span className={clsx(styles.value, 't-numeric')}>{compactTokens(now.tokens)}</span>
          {increase(now.tokens, before?.tokens) ? <span className={clsx(styles.delta, 't-micro')}>+{compactTokens(increase(now.tokens, before?.tokens) ?? 0)}</span> : null}
        </span>
      )}
      {now?.elapsedSeconds !== undefined && (
        <span className={styles.stat}>
          <ClockIcon />
          <span className={clsx(styles.value, 't-numeric')}>{elapsedClock(now.elapsedSeconds)}</span>
        </span>
      )}
      {now?.costUsd !== undefined && (
        <span className={styles.stat}>
          <CostIcon />
          <span className={clsx(styles.value, 't-numeric')}>${now.costUsd.toFixed(2)}</span>
        </span>
      )}
      {tests && tests.total > 0 && (
        <span className={styles.stat}>
          <TestsIcon />
          <span className={clsx(styles.value, 't-numeric')}>{tests.passed} / {tests.total}</span>
        </span>
      )}
      {counts.size > 0 && (
        <span className={styles.services}>
          <span className={clsx(styles.value, 't-numeric c-muted')}>{layers.length > 1 ? String(layers.length) : ''}</span>
          {layers.map(layer => (
            <span key={layer.id} className={styles.dot} data-status={worstStatus(now, layer.id)} title={layer.name} />
          ))}
        </span>
      )}
    </div>
  );
}
