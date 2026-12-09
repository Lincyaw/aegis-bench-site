import { useId, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { taskVersionKey, versionLabel } from '../../api/constraints';
import type { TaskLineageVersion, TaskVersionRef } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { SmallPill } from '../../ui/controls';
import { ArrowIcon } from '../../ui/icons';
import styles from './TaskRevisions.module.css';

interface LineagePosition {
  version: TaskLineageVersion;
  column: number;
  lane: number;
  row: number;
  indent: number;
  parent?: LineagePosition;
}

/** Give the current version's ancestry the main lane, and place each sibling path on its own lane below it. */
function placeLineage(versions: TaskLineageVersion[], defaultVersion?: TaskVersionRef): LineagePosition[] {
  const versionsByKey = new Map(versions.map(version => [taskVersionKey(version), version]));
  const main = new Set<string>();
  const start = defaultVersion ? versionsByKey.get(taskVersionKey(defaultVersion)) : versions.find(version => version.current);
  for (let node = start; node; node = node.parent && versionsByKey.get(taskVersionKey(node.parent))) {
    const key = taskVersionKey(node);
    if (main.has(key)) {
      throw new Error(`cyclic lineage at ${key}`);
    }
    main.add(key);
  }
  const children = Map.groupBy(versions, version => version.parent ? taskVersionKey(version.parent) : undefined);
  const positions: LineagePosition[] = [];
  let nextLane = 0;
  function placeSiblings(siblings: TaskLineageVersion[], parent?: LineagePosition) {
    siblings.toSorted((a, b) => Number(main.has(taskVersionKey(b))) - Number(main.has(taskVersionKey(a)))).forEach((version, index) => {
      const continues = index === 0 && (version.relation !== 'derive' || main.has(taskVersionKey(version)));
      const position = {
        version, column: parent ? parent.column + 1 : 1, lane: parent && continues ? parent.lane : ++nextLane, parent,
        row: positions.length + 1, indent: parent ? Math.min(3, parent.indent + Number(!continues)) : 0,
      };
      positions.push(position);
      placeSiblings(children.get(taskVersionKey(version)) ?? [], position);
    });
  }
  placeSiblings(children.get(undefined) ?? []);
  return positions;
}

type LineageProps = {
  taskId: string;
  versions: TaskLineageVersion[];
  defaultVersion?: TaskVersionRef;
  selected?: TaskVersionRef;
  onSelect: (version: TaskVersionRef) => void;
  taskPath: (version: TaskVersionRef) => string;
};

function revealLineageSelection(scroller: HTMLElement | null, selected: HTMLDivElement | null) {
  if (!scroller?.clientWidth || !selected) {
    return;
  }
  const viewport = scroller.getBoundingClientRect();
  const node = selected.getBoundingClientRect();
  const outsideWidth = node.left < viewport.left || node.right > viewport.left + scroller.clientWidth;
  const outsideHeight = node.top < viewport.top || node.bottom > viewport.top + scroller.clientHeight;
  scroller.scrollBy({
    left: outsideWidth ? node.left - viewport.left - (scroller.clientWidth - node.width) / 2 : 0,
    top: outsideHeight ? node.top - viewport.top - (scroller.clientHeight - node.height) / 2 : 0,
  });
}

export function TaskLineageGraph({ taskId, versions, defaultVersion, selected, onSelect, taskPath }: LineageProps) {
  const { t } = useTranslation();
  const heading = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const selectedEdge = useRef<HTMLDivElement>(null);
  const treeScroller = useRef<HTMLOListElement>(null);
  const selectedRow = useRef<HTMLDivElement>(null);
  const positions = placeLineage(versions, defaultVersion);
  const selectedKey = selected && taskVersionKey(selected);
  const defaultKey = defaultVersion && taskVersionKey(defaultVersion);
  const columns = Math.max(1, ...positions.map(position => position.column));
  useLayoutEffect(() => {
    revealLineageSelection(scroller.current, selectedEdge.current);
    revealLineageSelection(treeScroller.current, selectedRow.current);
  }, [selectedKey]);
  return (
    <section className={styles.lineage} aria-labelledby={heading}>
      <h2 id={heading} className="t-heading">{t('console.task.revisions.lineage')}</h2>
      <div ref={scroller} className={styles.graphScroll}>
        <div className={styles.graph} style={{ gridTemplateColumns: `repeat(${columns}, minmax(10rem, 1fr))` }}>
          {positions.map(({ version, column, lane, parent }) => {
            const key = taskVersionKey(version);
            const active = key === selectedKey;
            return (
              <div key={key} className={styles.graphVersion} data-active={active} data-derived={version.relation === 'derive'} data-current={version.current}>
                {parent && parent.lane !== lane && <span aria-hidden="true" className={styles.branch} style={{ gridColumn: parent.column, gridRow: `${parent.lane} / ${lane}` }} />}
                {parent && <div ref={active ? selectedEdge : undefined} className={styles.edge} style={{ gridColumn: parent.column, gridRow: lane }}>
                  <span className={styles.edgeArrow} aria-hidden="true"><ArrowIcon direction="right" /></span>
                  <RevisionRelationButton version={version} taskId={taskId} active={active} onSelect={onSelect} />
                </div>}
                <div className={styles.graphNode} style={{ gridColumn: column, gridRow: lane }}>
                  <RevisionNode version={version} taskId={taskId} latest={key === defaultKey} taskPath={taskPath} />
                  <span className={styles.dot} aria-hidden="true" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <ol ref={treeScroller} className={styles.tree}>
        {positions.map(({ version, row, indent, parent }) => {
          const key = taskVersionKey(version);
          const active = key === selectedKey;
          return (
            <li key={key} data-active={active} data-current={version.current} data-derived={version.relation === 'derive'}>
              {parent && <span className={styles.treeStem} aria-hidden="true" style={{ gridRow: `${parent.row} / ${row}`, gridColumn: parent.indent + 1 }} />}
              {parent && indent > parent.indent && <span className={styles.treeElbow} aria-hidden="true" style={{ gridRow: row, gridColumn: parent.indent + 1 }} />}
              <div ref={active ? selectedRow : undefined} className={styles.treeNode} style={{ gridRow: row, gridColumn: `${indent + 1} / -1` }}>
                <span className={styles.dot} aria-hidden="true" />
                <RevisionNode version={version} taskId={taskId} latest={key === defaultKey} taskPath={taskPath} />
                <RevisionRelationButton version={version} taskId={taskId} active={active} onSelect={onSelect} />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function RevisionNode({ version, taskId, taskPath, latest }: Pick<LineageProps, 'taskId' | 'taskPath'> & { version: TaskLineageVersion; latest: boolean }) {
  const { t } = useTranslation();
  const external = version.taskId !== taskId;
  const title = version.title ?? (external ? version.task?.title ?? version.taskId : version.current ? t('console.task.revisions.currentVersion')
    : latest ? t('console.task.revisions.latestVersion') : !version.parent ? t('console.task.revisions.initialVersion') : undefined);
  return (
    <span className={styles.node} aria-current={version.current ? 'true' : undefined}>
      {title && (external && version.task
        ? <LocaleLink className="t-label" to={taskPath(version)} title={title}>{title}</LocaleLink>
        : <span className="t-label" title={title}>{title}</span>)}
      <span className="t-mono c-muted" title={version.version}>{versionLabel(version.version)}</span>
    </span>
  );
}

function RevisionRelationButton({ version, taskId, active, onSelect }: { version: TaskLineageVersion; taskId: string; active: boolean; onSelect: LineageProps['onSelect'] }) {
  const { t } = useTranslation();
  return version.relation && (
    <SmallPill className={styles.relation} pressed={active} disabled={version.taskId !== taskId && !version.task} onClick={() => onSelect(version)}
      aria-label={t('console.task.revisions.selectChange', { change: t(`console.task.revisions.relation.${version.relation}`), version: version.version })}>
      {t(`console.task.revisions.relation.${version.relation}`)}
    </SmallPill>
  );
}
