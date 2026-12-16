import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { StageCall, TouchKind } from '../../api/types';
import { textOf } from '../trajectory/steps';
import styles from './StageCaption.module.css';

/*
 * The line under the stage: what the step's calls were for, in the calls' own words where they say so, and the step's
 * message when they do not, then the tools they called. The step's own calls lead; a step that calls several names
 * them all.
 */

export interface StageCaptionProps {
  step: number;
  calls: StageCall[];

  /** The message the agent wrote for the step, shown when no call says what it was for */
  message: string;
  kinds: (TouchKind | undefined)[];
}

export function StageCaption({ step, calls, message, kinds }: StageCaptionProps) {
  const { t } = useTranslation();
  const intent = calls.find(call => call.intent)?.intent ?? textOf(message).split('\n')[0];
  return (
    <div className={styles.caption}>
      <span className={clsx(styles.step, 't-numeric c-faint')}>{step}</span>
      {calls.length > 0 && <span className={styles.kind} data-kind={kinds.find(kind => kind !== undefined)} aria-hidden="true" />}
      <span className={clsx(styles.intent, 't-small')}>{intent || t('console.replay.stage.untitled')}</span>
      <span className={styles.tools}>
        {calls.map(call => <span key={call.toolCallId} className={clsx(styles.tool, 't-mono c-faint')}>{call.toolCallId}</span>)}
      </span>
    </div>
  );
}
