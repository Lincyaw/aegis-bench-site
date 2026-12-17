import { useTranslation } from 'react-i18next';
import { FileIcon, RawIcon, TerminalIcon } from '../../ui/icons';
import type { TouchKind, WorldNode } from '../../api/types';
import styles from './StageTabs.module.css';

/*
 * The stage's tabs: one for each call of the step that shows a scene of its own, in the order the mapper lists them,
 * and at the end whether the step shows as recorded. A call the terminal prints keeps no tab. A tab carries the way
 * the call touched its node, if it touched one.
 */

export interface StageTabsProps {
  tabs: { key: string; label: string; title: string; kind?: TouchKind }[];
  browsed?: WorldNode;
  current: number;
  onSelect: (index: number) => void;

  /** Whether the step shows as the trajectory records it */
  raw: boolean;
  onRaw: (raw: boolean) => void;

  /** Whether the terminal below takes the stage's room */
  terminal: boolean;
  onTerminal: () => void;
}

export function StageTabs({ tabs, browsed, current, onSelect, raw, onRaw, terminal, onTerminal }: StageTabsProps) {
  const { t } = useTranslation();
  return (
    <div className={styles.tabs}>
      <div className={styles.list} role="tablist" aria-label={t('console.replay.stage.scene')}>
        {browsed && (
          <button type="button" role="tab" className={styles.tab} data-browse="" aria-selected={!raw} onClick={() => onRaw(false)} title={browsed.id}>
            <span className={styles.label}>{browsed.label}</span>
          </button>
        )}
        {tabs.map((tab, index) => (
          <button
            key={tab.key} type="button" role="tab" className={styles.tab} aria-selected={!raw && !browsed && index === current}
            onClick={() => onSelect(index)} title={tab.title}
          >
            <span className={styles.label}>{tab.label}</span>
            <span className={styles.touch} data-kind={tab.kind} aria-hidden="true" />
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
