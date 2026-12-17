import { clsx } from 'clsx';
import { memo, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { bundledLanguages, type BundledLanguage } from 'shiki/langs';
import type { StageCall, TerminalScene } from '../../api/types';
import { IconButton } from '../../ui/controls';
import { CloseIcon } from '../../ui/icons';
import { LineText } from '../../ui/code';
import { sessionsOf } from './sessions';
import { linesOf, useHighlightedLines } from '../../ui/highlight';
import styles from './TerminalPanel.module.css';

/*
 * The commands a run ran in a shell, printed as the shell printed them: each command whole, its output under it, and
 * the earlier commands faded behind the step's own. The commands of one session share a tab, as a server left running
 * shares a terminal with the commands that started it.
 */

export interface TerminalPanelProps {
  /** Every terminal call up to the step, the earliest first; the step's own are the last */
  calls: StageCall[];

  /** The calls of the step, drawn as current */
  current: ReadonlySet<string>;
  height: number;
  onClose: () => void;
}

function terminalOf(call: StageCall): TerminalScene {
  if (call.scene.type !== 'terminal') {
    throw new Error(`call ${call.toolCallId} is not a terminal call`);
  }
  return call.scene;
}

/** Whether a line of output reports an error, which a terminal colours. */
const ERROR_LINE = /\b(error|failed|failure|traceback)\b/i;

const Command = memo(function Command({ call, current }: { call: StageCall; current: boolean }) {
  const { t } = useTranslation();
  const scene = terminalOf(call);
  const language = current && scene.language && Object.hasOwn(bundledLanguages, scene.language) ? scene.language as BundledLanguage : undefined;
  const tokens = useHighlightedLines(scene.command, language);
  return (
    <div className={styles.command} data-current={current || undefined}>
      <div className={clsx(styles.line, styles.prompt)}>
        <span className="c-faint">$</span>
        <span className={styles.text}>{linesOf(scene.command).map((line, index) => (
          <span key={index}>{index > 0 && '\n'}<LineText tokens={tokens?.[index]} text={line} /></span>
        ))}</span>
      </div>
      {scene.output.replace(/\n$/, '').split('\n').map((line, index) => (
        <div key={index} className={clsx(styles.line, 't-code')} data-error={ERROR_LINE.test(line) || undefined}>{line || ' '}</div>
      ))}
      <div className={clsx(styles.meta, 't-micro c-faint')}>
        {scene.exitCode !== undefined && <span data-exit={scene.exitCode === 0 ? 'ok' : 'bad'}>{t('console.replay.stage.exitCode', { code: scene.exitCode })}</span>}
        {scene.durationSeconds !== undefined && <span>{t('console.replay.stage.duration', { seconds: scene.durationSeconds })}</span>}
      </div>
    </div>
  );
});

export function TerminalPanel({ calls, current, height, onClose }: TerminalPanelProps) {
  const { t } = useTranslation();
  const output = useRef<HTMLDivElement>(null);
  const session = sessionsOf(calls).at(-1);
  useEffect(() => {
    if (output.current) {
      output.current.scrollTop = output.current.scrollHeight;
    }
  }, [calls.length]);
  return (
    <section className={styles.panel} style={{ height }} aria-label={t('console.replay.stage.terminal')}>
      <div className={styles.head}>
        <span className={clsx(styles.tab, 't-mono')} aria-current="true">{session ?? t('console.replay.stage.terminal')}</span>
        <span className={clsx(styles.count, 't-numeric c-faint')}>{calls.length}</span>
        <span className={styles.spacer} />
        <IconButton label={t('console.replay.stage.closeTerminal')} variant="quiet" size="small" onClick={onClose}><CloseIcon /></IconButton>
      </div>
      <div className={styles.output} ref={output}>
        {calls.length === 0 && <p className={clsx(styles.empty, 't-small c-faint')}>{t('console.replay.stage.noTerminal')}</p>}
        {calls.map(call => <Command key={`${call.step} ${call.toolCallId}`} call={call} current={current.has(call.toolCallId)} />)}
      </div>
    </section>
  );
}
