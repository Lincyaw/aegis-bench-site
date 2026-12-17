import { clsx } from 'clsx';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import type { PlanScene, TrajectoryStep } from '../../api/types';
import { IconButton } from '../../ui/controls';
import { NodeId } from '../../ui/name';
import { CloseIcon, FileIcon, PlanIcon, StepListIcon } from '../../ui/icons';
import { AtifFields } from '../trajectory/AtifStep';
import { textOf } from '../trajectory/steps';
import type { StageSideTab } from '../../routes/consoleReplay';
import styles from './SidePanel.module.css';

/*
 * The stage's side panel: the trajectory, the plan the agent kept, and the node the stage shows, each a tab that
 * opens and closes as an editor's do. A step's row names its calls or previews its message. The current step opens
 * to every field as recorded.
 */

export interface SidePanelProps {
  tab: StageSideTab;
  steps: TrajectoryStep[];
  current: number;

  plan: PlanScene | undefined;

  /** The node the stage shows, which the node tab names */
  node: string | undefined;
  open: StageSideTab[];
  onTab: (tab: StageSideTab) => void;
  onClose: (tab: StageSideTab) => void;
  onStep: (step: number) => void;
}

const TAB_ICONS: Record<StageSideTab, ReactNode> = {
  trajectory: <StepListIcon />,
  plan: <PlanIcon />,
  node: <FileIcon />,
};

function StepRow({ step, current, onStep }: { step: TrajectoryStep; current: boolean; onStep: (step: number) => void }) {
  const text = step.tool_calls?.map(call => call.function_name).join(', ') || textOf(step.message).trim().split('\n')[0] || step.source;
  return (
    <li className={styles.step} data-current={current || undefined}>
      <button type="button" className={styles.row} aria-current={current ? 'step' : undefined} onClick={() => onStep(step.step_id)}>
        <span className={clsx(styles.stepId, 't-mono c-faint')}>{step.step_id}</span>
        <span className={clsx(styles.intent, 't-small')} data-message={step.tool_calls?.length ? undefined : ''}>{text}</span>
      </button>
      {current && (
        <div className={styles.detail}>
          <AtifFields record={step} />
        </div>
      )}
    </li>
  );
}

export function SidePanel({ tab, steps, current, plan, node, open, onTab, onClose, onStep }: SidePanelProps) {
  const { t } = useTranslation();
  const rows = useRef<HTMLOListElement>(null);
  useEffect(() => {
    rows.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest' });
  }, [current, tab]);
  return (
    <aside className={styles.panel} aria-label={t('console.replay.stage.side.open')}>
      <div className={styles.tabs} role="tablist">
        {open.map(entry => (
          <span key={entry} className={styles.tab} data-current={entry === tab || undefined}>
            <button type="button" role="tab" aria-selected={entry === tab} className={styles.tabName} onClick={() => onTab(entry)}>
              <span className={styles.icon}>{TAB_ICONS[entry]}</span>
              {t(`console.replay.stage.side.${entry}`)}
            </button>
            <IconButton label={t('console.replay.stage.side.close', { tab: t(`console.replay.stage.side.${entry}`) })} variant="quiet" size="small" onClick={() => onClose(entry)}>
              <CloseIcon />
            </IconButton>
          </span>
        ))}
      </div>
      {tab === 'trajectory' && (
        <ol ref={rows} className={styles.rows}>
          {steps.map(step => <StepRow key={step.step_id} step={step} current={step.step_id === current} onStep={onStep} />)}
        </ol>
      )}
      {tab === 'plan' && (
        <div className={styles.pane}>
          {plan === undefined ? <p className={clsx(styles.empty, 't-small c-faint')}>{t('console.replay.stage.untitled')}</p> : (
            <ol className={styles.plan}>
              {plan.items.map(item => (
                <li key={item.text} className={styles.planItem} data-status={item.status}>
                  <span className={styles.status} data-status={item.status} aria-hidden="true" />
                  <span className="t-small">{item.text}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {tab === 'node' && (
        <div className={styles.pane}>
          {node === undefined ? <p className={clsx(styles.empty, 't-small c-faint')}>{t('console.replay.stage.side.empty')}</p> : <NodeId id={node} />}
        </div>
      )}
    </aside>
  );
}
