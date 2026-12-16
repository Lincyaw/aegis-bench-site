import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChangesetFile, ChangesetScene, WorldNode } from '../../api/types';
import { languageOf } from '../../ui/highlight';
import { CloseIcon, EditIcon, NewFileIcon, RenameIcon } from '../../ui/icons';
import { ContentView } from '../replay/ContentView';
import { diffRows } from '../replay/panel';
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

function nodeIn(props: SceneProps, id: string): WorldNode | undefined {
  return props.frame.nodes.find(candidate => candidate.id === id);
}

/** A changed file's text: the diff of what the world kept of it before and after, or the file whole when only one side is kept. */
function FileDiff({ props, file }: { props: SceneProps; file: ChangesetFile }) {
  const node = nodeIn(props, file.node);
  const before = file.from ? nodeIn(props, file.from) : undefined;
  const earlier = props.world.nodes.find(candidate => candidate.id === (file.from ?? file.node));
  const content = node?.content ?? earlier?.content;
  if (content === undefined) {
    return null;
  }
  const rows = before?.content !== undefined || file.change === 'modified'
    ? diffRows(earlier?.content ?? content, content)
    : content.replace(/\n$/, '').split('\n').map((text, index) => ({ kind: 'line' as const, number: index + 1, text, change: file.change === 'added' ? 'add' as const : 'same' as const, seen: false }));
  return <ContentView rows={rows} language={languageOf(node?.label ?? earlier?.label ?? '')} before={{ text: earlier?.content ?? content, first: 1 }} after={{ text: content, first: 1 }} />;
}

export function SceneChangeset(props: SceneProps<ChangesetScene>) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState(0);
  const index = Math.min(picked, props.scene.files.length - 1);
  const file = props.scene.files[index];
  return (
    <div className={styles.changeset}>
      <ol className={styles.files}>
        {props.scene.files.map((candidate, number) => {
          const node = nodeIn(props, candidate.node);
          const earlier = props.world.nodes.find(entry => entry.id === (candidate.from ?? candidate.node));
          return (
            <li key={`${candidate.node} ${number}`}>
              <button type="button" className={styles.file} aria-current={number === index ? 'true' : undefined} onClick={() => setPicked(number)}>
                <span className={styles.icon} data-change={candidate.change}>{iconOf(candidate.change)}</span>
                <span className={clsx(styles.name, 't-mono')}>{node?.label ?? earlier?.label ?? candidate.node}</span>
                <span className={clsx(styles.counts, 't-numeric')}>
                  {candidate.added > 0 && <span data-add="">+{candidate.added}</span>}
                  {candidate.removed > 0 && <span data-remove="">-{candidate.removed}</span>}
                </span>
              </button>
              <p className={clsx(styles.meta, 't-micro c-faint')}>
                {t(`console.replay.stage.changeset.change.${candidate.change}`)}
                {candidate.from !== undefined && candidate.from !== candidate.node && ` · ${t('console.replay.stage.changeset.from', { path: (earlier?.label ?? candidate.from) })}`}
              </p>
            </li>
          );
        })}
      </ol>
      <div className={styles.diff}>
        {file && <FileDiff props={props} file={file} />}
      </div>
    </div>
  );
}
