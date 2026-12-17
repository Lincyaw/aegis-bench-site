import { clsx } from 'clsx';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorldNode } from '../../api/types';
import type { ChangeMark, ReplayFrame } from '../replay/frame';
import styles from './WorldBrowser.module.css';

/*
 * The stage's left column: one layer of the world at the step, whole, as a reader browses it: every directory opens,
 * every file shows, and each node keeps the mark the step gives it. A directory the run touched counts what it touched
 * inside it.
 */

/** A row of the tree: a node, how far it is indented, and whether it holds children. */
export interface BrowserRow {
  node: WorldNode;
  depth: number;
  children: number;

  /** How many nodes inside it, itself included, the run read or wrote by the step */
  touched: number;
}

export interface WorldBrowserProps {
  layers: { id: string; name: string }[];
  layer: string;
  rows: BrowserRow[];
  frame: ReplayFrame;

  /** The node whose row is chosen, which the reader opened or the camera follows */
  current?: string;
  onLayer: (layer: string) => void;
  onBrowse: (node: string) => void;
}

const MARK_WORDS = { seen: 'seen', read: 'read', write: 'write', untouched: 'untouched' } as const;
type MarkWord = (typeof MARK_WORDS)[keyof typeof MARK_WORDS];

/** The mark a node carries: the step's change first, else the strongest way the run touched it. */
function markOf(frame: ReplayFrame, id: string): { mark?: string; change?: ChangeMark } {
  return { mark: frame.marks.get(id), change: frame.changes.get(id) };
}

export function WorldBrowser({ layers, layer, rows, frame, current, onLayer, onBrowse }: WorldBrowserProps) {
  const { t } = useTranslation();
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest' });
  }, [current, layer]);
  return (
    <div className={styles.browser}>
      <div className={styles.layers} role="group" aria-label={t('console.replay.stage.layers')}>
        {layers.map(candidate => (
          <button
            key={candidate.id} type="button" className={styles.layer} aria-pressed={candidate.id === layer} onClick={() => onLayer(candidate.id)}
          >
            {candidate.name}
          </button>
        ))}
      </div>
      <ul className={styles.rows}>
        {rows.map(({ node, depth, children, touched }) => {
          const { mark, change } = markOf(frame, node.id);
          return (
            <li key={node.id}>
              <button
                type="button" className={styles.row} data-depth={Math.min(depth, 6)} aria-current={node.id === current ? 'true' : undefined}
                ref={node.id === current ? selected : undefined} onClick={() => onBrowse(node.id)} title={node.id}
              >
                <span className={clsx(styles.mark, 't-mono')} data-mark={mark} data-change={change} aria-label={mark ? t(`console.replay.stage.legend.mark.${(MARK_WORDS[mark as MarkWord] ?? 'untouched') as MarkWord}`) : undefined} />
                <span className={clsx(styles.label, 't-mono')}>{node.label}</span>
                {children > 0 && touched > 0 && <span className={clsx(styles.count, 't-numeric c-faint')}>{touched}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
