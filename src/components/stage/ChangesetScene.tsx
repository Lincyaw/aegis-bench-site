import { clsx } from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChangesetFile, ChangesetScene, Footprint, RecordedFileChange, World, WorldNode } from '../../api/types';
import { languageOf } from '../../ui/highlight';
import { CloseIcon, EditIcon, NewFileIcon, RenameIcon } from '../../ui/icons';
import { ContentView } from '../replay/ContentView';
import { clockTime, contentRows, diffRows } from '../replay/panel';
import { recordedDiff, textBefore } from './revision';
import { lineHistory } from './lineHistory';
import type { SceneProps } from './scene';
import styles from './ChangesetScene.module.css';

/*
 * Files one call changed together: the change set down the left, each file with what happened to it and its added and
 * removed lines, and the chosen file's diff beside it. A file the call added shows whole, one it deleted shows as it
 * was, and a renamed file shows its old and new text where both are kept.
 */

function iconOf(change: ChangesetFile['change']) {
  switch (change) {
    case 'added':
      return <NewFileIcon />;
    case 'deleted':
      return <CloseIcon />;
    case 'renamed':
      return <RenameIcon />;
    case 'modified':
      return <EditIcon />;
  }
}

interface ChangesetProps {
  files: (ChangesetFile | RecordedFileChange)[];
  nodes: ReadonlyMap<string, WorldNode>;
  world: World;
  footprint: Footprint;
  step: number;
  index: number;
  onSelect: (index: number) => void;
}

/** Older calls carry only counts. Compare the versions bracketing their step. */
function FileDiff({ files, index, nodes, world, footprint, step }: ChangesetProps) {
  const file = files[index];
  const language = languageOf(nodes.get(file.node)?.label ?? file.node);
  if ('eventIndex' in file) {
    const { rows, before, after } = recordedDiff(file, world, footprint);
    const history = lineHistory(footprint, file.node, step);
    return <ContentView rows={rows} language={language} history={history} step={step}
      before={{ text: before, first: 1 }} after={{ text: after, first: 1 }} />;
  }
  const end = footprint.events.findLastIndex(event => event.step < step) + 1;
  const before = file.change === 'added' ? '' : textBefore(world, footprint, file.from ?? file.node, end);
  const after = file.change === 'deleted' ? '' : nodes.get(file.node)?.content;
  const text = after ?? before;
  if (text === undefined) {
    return null;
  }
  const rows = before !== undefined && after !== undefined && before !== after
    ? diffRows(before, after) : contentRows(text, [], false);
  return <ContentView rows={rows} language={language} before={{ text: before ?? text, first: 1 }} after={{ text, first: 1 }} />;
}

export function SceneChangeset(props: SceneProps<ChangesetScene>) {
  const [picked, setPicked] = useState(0);
  const nodes = new Map(props.frame.nodes.map(node => [node.id, node]));
  return <ChangesetView {...props} files={props.scene.files} nodes={nodes} index={picked} onSelect={setPicked} />;
}

export function ChangesetView(props: ChangesetProps) {
  const { t } = useTranslation();
  const { files, index, nodes, onSelect } = props;
  const labels = files.map(file => nodes.get(file.node)?.label ?? file.node.split('/').at(-1));
  const selected = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const row = selected.current;
    const list = row?.parentElement;
    if (row && list && (row.offsetTop < list.scrollTop || row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)) {
      list.scrollTop = row.offsetTop;
    }
  }, [index]);
  return (
    <div className={styles.changeset}>
      <ol className={styles.files}>
        {files.map((candidate, number) => {
          const name = labels[number];
          const event = 'eventIndex' in candidate ? props.footprint.events[candidate.eventIndex] : undefined;
          const parent = candidate.node.split('/').at(-2)?.replace(/^file:/, '');
          const label = parent && labels.indexOf(name) !== labels.lastIndexOf(name) ? `${parent}/${name}` : name;
          return (
            <li key={`${candidate.node} ${number}`} ref={index === number ? selected : undefined}>
              <button type="button" className={styles.file} title={candidate.node} aria-current={number === index ? 'true' : undefined} onClick={() => onSelect(number)}>
                <span className={styles.icon} data-change={candidate.change}>{iconOf(candidate.change)}</span>
                <span className={clsx(styles.name, 't-mono')}>{label}</span>
              </button>
              <div className={clsx(styles.meta, 't-micro c-faint')}>
                <span>{t(`console.replay.stage.changeset.change.${candidate.change}`)}</span>
                <span className={clsx(styles.counts, 't-numeric')}>
                  {candidate.added > 0 && <span data-add="">+{candidate.added}</span>}
                  {candidate.removed > 0 && <span data-remove="">-{candidate.removed}</span>}
                </span>
                {candidate.from !== undefined && candidate.from !== candidate.node && ` · ${t('console.replay.stage.changeset.from', { path: candidate.from })}`}
                {event?.alignment && <span>{t(`console.replay.stage.changeset.alignment.${event.alignment}`)}</span>}
                {event?.observedAt && <time dateTime={event.observedAt} title={event.observedAt}>{clockTime(Date.parse(event.observedAt))}</time>}
              </div>
            </li>
          );
        })}
      </ol>
      <div className={styles.diff}>
        {files[index] && <FileDiff key={index} {...props} />}
      </div>
    </div>
  );
}
