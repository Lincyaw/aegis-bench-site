import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { ToolIcon } from '../../ui/icons';
import type { ReactNode } from 'react';
import styles from './AgentBadge.module.css';

/*
 * The badge at the stage's foot: whose work the replay shows, how many tool calls it had made by the step, and what
 * the step did, in its colour. Clicking it opens the side panel.
 */

export interface AgentBadgeProps {
  /** The vendor's mark, which the model's badge draws */
  mark: ReactNode;
  toolCalls: number;

  /** How the step touched what it touched, in the replay's read or write colour */
  kind?: 'seen' | 'read' | 'write';
  onOpen: () => void;
}

export function AgentBadge({ mark, toolCalls, kind, onOpen }: AgentBadgeProps) {
  const { t } = useTranslation();
  return (
    <button type="button" className={styles.badge} onClick={onOpen} aria-label={t('console.replay.stage.side.open')}>
      {mark}
      <ToolIcon />
      <span className={clsx(styles.count, 't-numeric')}>{toolCalls}</span>
      {kind && <span className={styles.kind} data-kind={kind} aria-hidden="true" />}
    </button>
  );
}
