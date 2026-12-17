import { useTranslation } from 'react-i18next';
import { Select } from '../../ui/controls';
import { StepListIcon, TerminalIcon } from '../../ui/icons';
import type { TouchKind, WorldNode } from '../../api/types';
import styles from './StageTabs.module.css';

/*
 * The stage's tabs select editor scenes. Independent controls toggle the trajectory and the terminal.
 */

export interface StageTabsProps {
  tabs: { key: string; label: string; title: string; kind?: TouchKind }[];
  paths: WorldNode[];
  onBrowse: (node: string) => void;
  browsed?: WorldNode;
  current: number;
  onSelect: (index: number) => void;

  trajectory: boolean;
  onTrajectory: () => void;

  /** Whether the terminal below takes the stage's room */
  terminal: boolean;
  onTerminal: () => void;
}

export function StageTabs({ tabs, paths, onBrowse, browsed, current, onSelect, trajectory, onTrajectory, terminal, onTerminal }: StageTabsProps) {
  const { t } = useTranslation();
  const pathLabel = t('console.replay.stage.history.paths', { count: paths.length });
  return (
    <div className={styles.tabs}>
      <div className={styles.list} role="tablist" aria-label={t('console.replay.stage.scene')}>
        {browsed && (
          <button type="button" role="tab" className={styles.tab} data-browse="" aria-selected="true" title={browsed.id}>
            <span className={styles.label}>{browsed.label}</span>
          </button>
        )}
        {tabs.map((tab, index) => (
          <button
            key={tab.key} type="button" role="tab" className={styles.tab} aria-selected={!browsed && index === current}
            onClick={() => onSelect(index)} title={tab.title}
          >
            <span className={styles.label}>{tab.label}</span>
            <span className={styles.touch} data-kind={tab.kind} aria-hidden="true" />
          </button>
        ))}
      </div>
      {paths.length > 0 && (
        <Select label={pathLabel} value="" placeholder={pathLabel} variant="quiet" onChange={onBrowse}
          choices={paths.map(file => ({ value: file.id, label: file.id.replace(/^file:/, '') }))} />
      )}
      <div className={styles.mode} role="group" aria-label={t('console.replay.stage.rawLabel')}>
        <button type="button" className={styles.modeButton} aria-pressed={trajectory} onClick={onTrajectory} title={t('console.replay.stage.side.trajectory')} aria-label={t('console.replay.stage.side.trajectory')}>
          <StepListIcon />
        </button>
        <button type="button" className={styles.modeButton} aria-pressed={terminal} onClick={onTerminal} title={t('console.replay.stage.terminal')} aria-label={t('console.replay.stage.terminal')}>
          <TerminalIcon />
        </button>
      </div>
    </div>
  );
}
