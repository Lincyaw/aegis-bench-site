import { clsx } from 'clsx';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FileScene, FilesScene, Footprint, LineRange, WorldNode } from '../../api/types';
import { languageOf } from '../../ui/highlight';
import { CodeView } from '../../ui/code';
import { NodeId } from '../../ui/name';
import { AtifFields } from '../trajectory/AtifStep';
import { contentRows, diffRows, editAt, firstLineOf, readRanges } from '../replay/panel';
import { ContentView } from '../replay/ContentView';
import type { SceneProps } from './scene';
import { lineHistory } from './lineHistory';
import styles from './FileScenes.module.css';

/*
 * A file as the stage shows it: its text with the lines the agent saw marked and the change the step made as a diff,
 * or several files one after another, each with the part of it the call returned. A file the run never read opens whole
 * and darker, so a reader can see what the agent left unread.
 */

/** Manual browsing always shows the full text at this step, even for a node the agent edited. */
export function BrowsedNode({ node, nodes, ranges, whole, footprint, step }: {
  node: WorldNode; nodes: WorldNode[]; ranges: LineRange[]; whole: boolean; footprint: Footprint; step: number;
}) {
  const history = useMemo(() => lineHistory(footprint, node.id, step), [footprint, node.id, step]);
  const parent = nodes.find(candidate => candidate.id === node.parent);
  const first = firstLineOf(node, nodes);
  const language = languageOf(node.label) ?? languageOf(parent?.label ?? '');
  return (
    <div className={styles.file}>
      <div className={styles.head}><NodeId id={node.id} /></div>
      {node.content && (ranges.length || history.size)
        ? <ContentView rows={contentRows(node.content, ranges, !whole && ranges.length > 0, first)} language={language} focusRead={whole}
            history={history} step={step}
            before={{ text: node.content, first }} after={{ text: node.content, first }} />
        : node.content
          ? <CodeView text={node.content} language={language} startLine={first} />
          : <div className={styles.body}><AtifFields record={node} /></div>}
    </div>
  );
}

function nodeIn(props: SceneProps, id: string): WorldNode {
  const node = props.frame.nodes.find(candidate => candidate.id === id);
  if (!node) {
    throw new Error(`the stage shows ${id}, which the world does not have at step ${props.step}`);
  }
  return node;
}

function FileBody({ props, node, lines }: { props: SceneProps; node: WorldNode; lines?: { from: number; to: number } }) {
  const { t } = useTranslation();
  const history = useMemo(() => lineHistory(props.footprint, node.id, props.step), [props.footprint, node.id, props.step]);
  if (node.content === undefined) {
    return <p className={clsx(styles.note, 't-small c-faint')}>{t('console.replay.stage.record.observation')}</p>;
  }
  // An edit shows as the diff of the file's text before and after the step's own write.
  const edit = editAt(props.world, props.footprint, node.id, props.step);
  const seen = lines ? [lines] : readRanges(props.footprint.touches, props.step, node.id);
  const first = firstLineOf(node, props.frame.nodes);
  const rows = edit ? diffRows(edit.before, edit.after, first) : contentRows(node.content, seen, seen.length > 0, first);
  return (
    <ContentView
      key={node.id} rows={rows} language={languageOf(node.label)} history={history} step={props.step}
      before={{ text: edit?.before ?? node.content, first }}
      after={{ text: edit?.after ?? node.content, first }}
    />
  );
}

/** One file the call read or wrote, its text as the world has it at the step. */
export function SceneFile(props: SceneProps<FileScene>) {
  const { t } = useTranslation();
  const node = nodeIn(props, props.scene.node);
  const unseen = !props.footprint.touches.some(touch => touch.node === node.id && touch.step <= props.step);
  return (
    <div className={styles.file} data-unseen={unseen || undefined}>
      <div className={styles.head}>
        <button type="button" className={clsx(styles.path, 't-mono')} onClick={() => props.onBrowse(node.id)}>{node.id.replace(/^[a-z]+:/, '')}</button>
        {unseen && <span className={clsx(styles.badge, 't-micro c-faint')}>{t('console.replay.stage.browse')}</span>}
      </div>
      <div className={styles.body}><FileBody props={props} node={node} lines={props.scene.lines} /></div>
    </div>
  );
}

/** Several files a call read together, one at a time, with a bar over them to pick which; the one showing steps on. */
export function SceneFiles(props: SceneProps<FilesScene>) {
  const [picked, setPicked] = useState(0);
  const nodes = props.scene.reads.map(read => nodeIn(props, read.node));
  const index = Math.min(picked, nodes.length - 1);
  const read = props.scene.reads[index];
  return (
    <div className={styles.files}>
      <div className={styles.strip} role="tablist">
        {props.scene.reads.map((candidate, number) => (
          <button
            key={candidate.node} type="button" role="tab" className={styles.chip} aria-selected={number === index} onClick={() => setPicked(number)}
            title={candidate.lines ? `${candidate.lines.from}–${candidate.lines.to}` : candidate.node}
          >
            <span className={clsx(styles.chipName, 't-mono')}>{nodes[number].label}</span>
            {candidate.lines && <span className={clsx(styles.chipLines, 't-micro c-faint')}>{candidate.lines.from}–{candidate.lines.to}</span>}
          </button>
        ))}
      </div>
      <div className={styles.body}><FileBody props={props} node={nodes[index]} lines={read.lines} /></div>
    </div>
  );
}
