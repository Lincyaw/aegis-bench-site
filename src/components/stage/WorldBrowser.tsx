import { clsx } from 'clsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorldNode } from '../../api/types';
import type { ReplayFrame } from '../replay/frame';
import { childrenOf } from '../replay/layout';
import { ChevronIcon } from '../../ui/icons';
import { enclosingFile } from './stage';
import styles from './WorldBrowser.module.css';

/*
 * The editor tree stops at files. Symbols remain addressable in the snapshot and the other replay views.
 */

/** A row of the tree: a node, how far it is indented, and whether it holds children. */
export interface BrowserRow {
  node: WorldNode;
  depth: number;
  expanded?: boolean;
  touched: number;
}

export interface WorldBrowserProps {
  layers: { id: string; name: string }[];
  layer: string;
  nodes: ReadonlyMap<string, WorldNode>;
  frame: ReplayFrame;

  /** The node whose row is chosen, which the reader opened or the camera follows */
  current?: string;
  onLayer: (layer: string) => void;
  onBrowse: (node: string) => void;
}

const MARK_WORDS = { seen: 'seen', read: 'read', write: 'write', untouched: 'untouched' } as const;
type MarkWord = (typeof MARK_WORDS)[keyof typeof MARK_WORDS];

export function WorldBrowser({ layers, layer, nodes, frame, current, onLayer, onBrowse }: WorldBrowserProps) {
  const { t } = useTranslation();
  const [folders, setFolders] = useState(new Map<string, boolean>());
  const rows = useMemo(() => {
    const inLayer = frame.nodes.filter(node => node.layer === layer);
    const children = childrenOf(inLayer);
    const path = new Set<string>();
    for (let id = current && nodes.get(current)?.parent; id; id = nodes.get(id)?.parent) {
      path.add(id);
    }
    const files = new Set<string>();
    for (const [id, kind] of frame.history) {
      const file = kind !== 'seen' && enclosingFile(nodes, id);
      if (file && file.layer === layer) {
        files.add(file.id);
      }
    }
    const counts = new Map<string, number>();
    for (const file of files) {
      for (let id = nodes.get(file)?.parent; id; id = nodes.get(id)?.parent) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    const flat: BrowserRow[] = [];
    const walk = (node: WorldNode, depth: number) => {
      const expanded = node.type === 'dir' ? folders.get(node.id) ?? path.has(node.id) : undefined;
      flat.push({ node, depth, expanded, touched: counts.get(node.id) ?? 0 });
      if (node.type !== 'file' && expanded !== false) {
        for (const child of children.get(node.id) ?? []) {
          walk(child, depth + 1);
        }
      }
    };
    for (const node of inLayer) {
      if (node.parent === undefined || nodes.get(node.parent)?.layer !== layer) {
        walk(node, 0);
      }
    }
    return flat;
  }, [nodes, frame, layer, current, folders]);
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
        {rows.map(({ node, depth, expanded, touched }) => {
          const mark = frame.current.get(node.id) ?? frame.marks.get(node.id);
          const change = frame.changes.get(node.id);
          return (
            <li key={node.id}>
              <button
                type="button" className={styles.row} data-depth={Math.min(depth, 6)} aria-current={node.id === current ? 'true' : undefined}
                ref={node.id === current ? selected : undefined} aria-expanded={expanded} title={node.id}
                onClick={() => expanded === undefined ? onBrowse(node.id) : setFolders(previous => new Map(previous).set(node.id, !expanded))}
              >
                {expanded !== undefined && <ChevronIcon />}
                <span className={clsx(styles.label, 't-mono')}>{node.label}</span>
                {expanded === false && touched > 0 && <span className={clsx(styles.count, 't-numeric c-faint')}>{touched}</span>}
                <span className={clsx(styles.mark, 't-mono')} data-mark={mark} data-past={!frame.current.has(node.id) || undefined} data-change={change} aria-label={mark ? t(`console.replay.stage.legend.mark.${(MARK_WORDS[mark as MarkWord] ?? 'untouched') as MarkWord}`) : undefined} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
