import { useTranslation } from 'react-i18next';
import type { StageCall } from '../../api/types';
import { FileIcon, RawIcon, TerminalIcon } from '../../ui/icons';
import type { TouchKind } from '../../api/types';
import { tabName } from './tabName';
import styles from './StageTabs.module.css';

/*
 * The stage's tabs: one for each call of the step that shows a scene of its own, in the order the mapper lists them,
 * and at the end whether the step shows as recorded. A call the terminal prints keeps no tab. A tab carries the way
 * the call touched its node, if it touched one.
 */

export interface StageTabsProps {
  calls: StageCall[];
  kinds: (TouchKind | undefined)[];
  current: number;
  onSelect: (index: number) => void;

  /** Whether the step shows as the trajectory records it */
  raw: boolean;
  onRaw: (raw: boolean) => void;

  /** Whether the terminal below takes the stage's room */
  terminal: boolean;
  onTerminal: () => void;
}

export function StageTabs({ calls, kinds, current, onSelect, raw, onRaw, terminal, onTerminal }: StageTabsProps) {
  const { t } = useTranslation();
  return (
    <div className={styles.tabs}>
      <div className={styles.list} role="tablist" aria-label={t('console.replay.stage.scene')}>
        {calls.map((call, index) => (
          <button
            key={`${call.step} ${call.toolCallId}`} type="button" role="tab" className={styles.tab} aria-selected={!raw && index === current}
            onClick={() => { onRaw(false); onSelect(index); }} title={call.intent ?? tabName(call, t)}
          >
            <span className={styles.label}>{tabName(call, t)}</span>
            <span className={styles.touch} data-kind={kinds[index]} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className={styles.mode} role="group" aria-label={t('console.replay.stage.rawLabel')}>
        <button type="button" className={styles.modeButton} aria-pressed={!raw} onClick={() => onRaw(false)} title={t('console.replay.stage.viewLabel')} aria-label={t('console.replay.stage.viewLabel')}>
          <FileIcon />
        </button>
        <button type="button" className={styles.modeButton} aria-pressed={raw} onClick={() => onRaw(true)} title={t('console.replay.stage.raw')} aria-label={t('console.replay.stage.raw')}>
          <RawIcon />
        </button>
        <button type="button" className={styles.modeButton} aria-pressed={terminal} onClick={onTerminal} title={t('console.replay.stage.terminal')} aria-label={t('console.replay.stage.terminal')}>
          <TerminalIcon />
        </button>
      </div>
    </div>
  );
}
