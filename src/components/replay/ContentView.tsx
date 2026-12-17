import { clsx } from 'clsx';
import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { BundledLanguage } from 'shiki/langs';
import { LineText } from '../../ui/code';
import code from '../../ui/code.module.css';
import { useHighlightedLines } from '../../ui/highlight';
import { MinusIcon, PlusIcon } from '../../ui/icons';
import type { ContentRow } from './panel';
import styles from './ContentView.module.css';

/**
 * A file's lines with their numbers: lines the agent saw marked, an edit's removed and added lines marked as such,
 * left-out lines a gap. The text is coloured by its language, from the whole file so a line reads as it does in place;
 * a removed line shows as it was, its own text looked up in the file it came from.
 */
export function ContentView({ rows, language, before, after, focusRead, history, step }: {
  rows: ContentRow[];
  focusRead?: boolean;
  history?: ReadonlyMap<number, { read?: number; write?: number }>;
  step?: number;

  /** The language of the file's text, when one is known */
  language: BundledLanguage | undefined;

  /** The texts the rows were taken from, numbered as the rows are; a row's text is coloured by its own source */
  before: { text: string; first: number };
  after: { text: string; first: number };
}) {
  const [tokensBefore, tokensAfter] = [useHighlightedLines(before.text, language), useHighlightedLines(after.text, language)];
  const list = useRef<HTMLOListElement>(null);
  const { t } = useTranslation();
  const marker = (number: number, current: boolean) => {
    const prior = history?.get(number);
    const read = prior?.read;
    const write = prior?.write;
    const label = (kind: 'read' | 'write', at: number) => t(`console.replay.stage.history.${kind}`, { step: at });
    const kind = !current && (write ?? -1) > (read ?? -1) ? 'write' : 'read';
    const at = current ? step : prior?.[kind];
    const title = [current && step !== undefined && label('read', step), read !== undefined && label('read', read),
      write !== undefined && label('write', write)].filter(Boolean).join(' · ');
    return <span className={styles.history} data-kind={kind} data-now={at === step || undefined} title={title}>{at !== undefined && label(kind, at)}</span>;
  };
  useLayoutEffect(() => {
    const box = list.current;
    const line = box?.querySelector('li[data-seen]');
    if (focusRead && box && line) {
      box.scrollTop += line.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 4;
    }
  }, [focusRead]);
  return (
    <ol ref={list} className={clsx(styles.content, code.syntax)} data-history={history ? '' : undefined}>
      {rows.map((row, index) => (row.kind === 'gap'
        ? <li key={`gap ${index}`} className={styles.gap} aria-hidden="true" />
        : (
          <li key={`${row.change} ${row.number} ${index}`} className={styles.row} data-change={row.change} data-seen={row.seen ? '' : undefined}>
            <span className="t-mono c-faint">{row.number}</span>
            {history && (row.change === 'remove' ? <span /> : marker(row.number, row.seen))}
            <span className={clsx(styles.sign, 'c-faint')}>{{ add: <PlusIcon />, remove: <MinusIcon />, same: null }[row.change]}</span>
            <code className={styles.text}>
              <LineText tokens={(row.change === 'remove' ? tokensBefore : tokensAfter)?.[row.number - (row.change === 'remove' ? before.first : after.first)]} text={row.text} />
            </code>
          </li>
        )))}
    </ol>
  );
}
