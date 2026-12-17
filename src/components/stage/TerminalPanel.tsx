import { clsx } from 'clsx';
import { memo, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { bundledLanguages, type BundledLanguage } from 'shiki/langs';
import type { StageCall, TerminalCommand } from '../../api/types';
import { IconButton } from '../../ui/controls';
import { CloseIcon } from '../../ui/icons';
import { LineText } from '../../ui/code';
import { commandsOf } from './sessions';
import { useHighlightedLines } from '../../ui/highlight';
import styles from './TerminalPanel.module.css';

/*
 * The terminal previews each command on one line. The trajectory holds the full command. The output stays below it,
 * the earlier commands faded behind the step's own. The commands of one session share a tab, as a server left running
 * shares a terminal with the commands that started it.
 */

export interface TerminalPanelProps {
  /** Every terminal call up to the step, the earliest first; the step's own are the last */
  calls: StageCall[];

  /** The calls of the step, drawn as current */
  step: number;
  target?: { call: StageCall; index: number };
  height: number;
  onClose: () => void;
}

/** Whether a line of output reports an error, which a terminal colours. */
const ERROR_LINE = /\b(error|failed|failure|traceback)\b/i;

const Command = memo(function Command({ scene, current }: { scene: TerminalCommand; current: boolean }) {
  const { t } = useTranslation();
  const language = current && scene.language && Object.hasOwn(bundledLanguages, scene.language) ? scene.language as BundledLanguage : undefined;
  const [first, rest] = scene.command.split('\n', 2);
  const tokens = useHighlightedLines(first, language);
  return (
    <div className={styles.command} data-current={current || undefined}>
      <div className={clsx(styles.line, styles.prompt)}>
        <span className="c-faint">$</span>
        <span className={styles.text}><LineText tokens={tokens?.[0]} text={first} />{rest !== undefined && ' …'}</span>
      </div>
      {scene.output && (
        <div className={styles.result}>
          {scene.output.replace(/\n$/, '').split('\n').map((line, index) => (
            <div key={index} className={clsx(styles.line, 't-code')} data-error={ERROR_LINE.test(line) || undefined}>{line || ' '}</div>
          ))}
        </div>
      )}
      <div className={clsx(styles.meta, 't-micro c-faint')}>
        {scene.status && <span>{t(`console.replay.stage.commandStatus.${scene.status}`)}</span>}
        {scene.exitCode !== undefined && <span data-exit={scene.exitCode === 0 ? 'ok' : 'bad'}>{t('console.replay.stage.exitCode', { code: scene.exitCode })}</span>}
        {scene.durationSeconds !== undefined && <span>{t('console.replay.stage.duration', { seconds: scene.durationSeconds })}</span>}
      </div>
    </div>
  );
});

export function TerminalPanel({ calls, step, target, height, onClose }: TerminalPanelProps) {
  const { t } = useTranslation();
  const output = useRef<HTMLDivElement>(null);
  const entries = calls.flatMap(call => commandsOf(call).map((scene, index) => ({
    scene, key: `${call.step} ${call.toolCallId} ${index}`, current: call.step === step,
    selected: call === target?.call && index === target.index,
  })));
  const selected = entries.findIndex(entry => entry.selected);
  const session = (entries[selected] ?? entries.at(-1))?.scene.session;
  const last = entries.at(-1)?.key;
  useLayoutEffect(() => {
    const panel = output.current;
    const start = panel?.children[selected] ?? panel?.querySelector('[data-current]') ?? panel?.lastElementChild;
    if (panel && start) {
      panel.scrollTop += start.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      if (selected >= 0) {
        panel.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [last, selected, target]);
  return (
    <section className={styles.panel} style={{ height }} aria-label={t('console.replay.stage.terminal')}>
      <div className={styles.head}>
        <span className={clsx(styles.tab, 't-mono')} aria-current="true">{session ?? t('console.replay.stage.terminal')}</span>
        <span className={clsx(styles.count, 't-numeric c-faint')}>{entries.length}</span>
        <span className={styles.spacer} />
        <IconButton label={t('console.replay.stage.closeTerminal')} variant="quiet" size="small" onClick={onClose}><CloseIcon /></IconButton>
      </div>
      <div className={styles.output} ref={output}>
        {calls.length === 0 && <p className={clsx(styles.empty, 't-small c-faint')}>{t('console.replay.stage.noTerminal')}</p>}
        {entries.map(entry => <Command key={entry.key} scene={entry.scene} current={entry.current} />)}
      </div>
    </section>
  );
}
