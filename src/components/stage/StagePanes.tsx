import type { ReactNode } from 'react';
import { clsx } from 'clsx';
import styles from './StagePanes.module.css';

/*
 * The stage's panes: one call's scene when a step makes one, and a split when it makes several, as a terminal
 * multiplexer splits: two calls side by side, three with the right half split again. Each pane leads with what the call
 * was for.
 */

export interface StagePane {
  key: string;
  intent: string;
  toolCallId: string;
  kind?: 'seen' | 'read' | 'write';
  scene: ReactNode;
}

export function StagePanes({ panes, current }: { panes: StagePane[]; current: number }) {
  if (panes.length === 0) {
    return null;
  }
  // A pane the reader picked takes the whole stage; a step of several splits them until then.
  const picked = panes[Math.min(current, panes.length - 1)];
  if (panes.length === 1) {
    return <div className={styles.pane} data-split="1">{picked.scene}</div>;
  }
  const [first, ...rest] = panes;
  const [head, ...tail] = rest;
  return (
    <div className={styles.split} data-split={rest.length > 1 ? '3' : '2'}>
      <div className={styles.pane} data-first="">{first.scene}</div>
      <div className={styles.column}>
        <div className={styles.pane}>
          <PaneHead pane={head} current={current} />
          {head.scene}
        </div>
        {tail.length > 0 && (
          <div className={styles.pane}>
            <PaneHead pane={tail[0]} current={current} />
            {tail[0].scene}
          </div>
        )}
      </div>
    </div>
  );
}

/** What a second or third pane leads with: what the call was for, and the call's id, which the first pane's caption carries. */
function PaneHead({ pane }: { pane: StagePane; current: number }) {
  return (
    <header className={styles.head}>
      <span className={styles.kind} data-kind={pane.kind} aria-hidden="true" />
      <span className={clsx(styles.intent, 't-small')}>{pane.intent}</span>
      <span className={clsx(styles.call, 't-mono c-faint')}>{pane.toolCallId}</span>
    </header>
  );
}
