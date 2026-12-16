import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { SearchHit, SearchScene } from '../../api/types';
import { ChevronIcon } from '../../ui/icons';
import type { SceneProps } from './scene';
import styles from './SearchScene.module.css';

/*
 * A search a dedicated tool ran: what it asked for, how much it found and how much of that it returned, then the hits
 * by file, each line marked where it matched, the hits it did not return faded. A file the run opened later says at
 * which step, and goes there.
 */

/** The stretch of a line a pattern matched, or nothing when the pattern is not a plain string. */
function matchIn(text: string, pattern: string): { from: number; to: number } | undefined {
  const at = text.indexOf(pattern);
  return at < 0 ? undefined : { from: at, to: at + pattern.length };
}

/** The step at which the run first read a hit's file, which the hit names. */
function openedAt(props: SceneProps, node: string): number | undefined {
  return props.footprint.touches.filter(touch => touch.node === node && (touch.kind === 'read' || touch.kind === 'write')).map(touch => touch.step).sort((a, b) => a - b)[0];
}

export function SceneSearch(props: SceneProps<SearchScene>) {
  const { t } = useTranslation();
  const { scene } = props;
  const returned = scene.hits.filter(hit => hit.returned).length;
  const files = new Set(scene.hits.map(hit => hit.node)).size;
  const groups = Map.groupBy(scene.hits, (hit: SearchHit) => hit.node);
  return (
    <div className={styles.search}>
      <div className={styles.query}>
        <span className={clsx(styles.pattern, 't-mono')}>{scene.pattern}</span>
        {Object.entries(scene.options).map(([name, value]) => (
          <span key={name} className={clsx(styles.option, 't-mono')}>{name}: {value}</span>
        ))}
        <span className={styles.spacer} />
        <span className={clsx(styles.count, 't-numeric')}>{t('console.replay.stage.search.total', { total: scene.total })}</span>
        <span className={clsx(styles.returned, 't-numeric c-faint')}>{t('console.replay.stage.search.returned', { returned, files })}</span>
      </div>
      <ul className={styles.groups}>
        {[...groups].map(([node, hits]) => {
          const opened = openedAt(props, node);
          return (
            <li key={node} className={styles.group}>
              <button type="button" className={styles.file} data-returned={hits[0].returned || undefined} onClick={() => props.onBrowse(node)}>
                <ChevronIcon />
                <span className={clsx(styles.fileName, 't-mono')}>{node.replace(/^[a-z]+:/, '')}</span>
                <span className={clsx(styles.fileCount, 't-numeric')}>{hits.length}</span>
                {opened !== undefined && (
                  <span
                    className={clsx(styles.stepped, 't-micro c-faint')} role="link" tabIndex={0}
                    onClick={event => { event.stopPropagation(); props.onStep(opened); }}
                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.stopPropagation(); props.onStep(opened); } }}
                  >
                    {t('console.replay.stage.search.openedAt', { step: opened })}
                  </span>
                )}
              </button>
              <ol className={styles.hits}>
                {hits.map(hit => {
                  const match = matchIn(hit.text, scene.pattern);
                  return (
                    <li key={`${hit.line} ${hit.text}`} className={styles.hit} data-returned={hit.returned || undefined}>
                      <span className={clsx(styles.line, 't-code c-faint')}>{hit.line}</span>
                      <code className={clsx(styles.text, 't-code')}>
                        {match ? <>{hit.text.slice(0, match.from)}<mark>{hit.text.slice(match.from, match.to)}</mark>{hit.text.slice(match.to)}</> : hit.text}
                      </code>
                      {!hit.returned && <span className={clsx(styles.hidden, 't-micro')}>{t('console.replay.stage.search.notReturned')}</span>}
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
