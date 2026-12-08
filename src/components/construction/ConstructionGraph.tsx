import { useTranslation } from 'react-i18next';
import type { ConstructionGroup, ConstructionRecord, ConstructionVersion } from '../../api/types';
import { Hint } from '../../ui/hint';
import { ChevronIcon } from '../../ui/icons';
import { CountBar, VerdictMark } from '../traffic/TrafficMarks';
import type { MatrixSelection } from './ConstructionMatrix';
import { layoutGraph, NODE_WIDTH } from './graphLayout';
import { versionName } from './labels';
import styles from './ConstructionGraph.module.css';

/** A card's height with its commits folded, and what each listed commit adds, in pixels; the stylesheet draws to them. */
const CARD_HEIGHT = 84;
const COMMIT_HEIGHT = 24;

/** The version a group stands for in the matrix: a block's leave-one-out version, the release or the reference fix. */
function versionOfGroup(record: ConstructionRecord, group: ConstructionGroup): ConstructionVersion | undefined {
  return record.versions.find(version => version.kind === 'onlyBlock' ? version.block === group.id : version.kind === group.kind);
}

/**
 * The commits of the task as a graph of their groups: the trunk of baseline segments, release and reference fix, with
 * the defect blocks above and below it joining the release. Each card names its group, the defects it holds, its
 * first commit and how many it has, and the verdict of the version it stands for; a card opens that version beside the
 * graph, and its chevron lists its commits in place.
 */
export function ConstructionGraph({ record, selection, onSelect, onExpand }: {
  record: ConstructionRecord;
  selection: MatrixSelection;
  onSelect: (selection: Pick<MatrixSelection, 'version'>) => void;
  onExpand: (group: string) => void;
}) {
  const { t } = useTranslation();
  const mostCommits = Math.max(...record.groups.map(group => group.commits.length));
  const layout = layoutGraph(record.groups, group => CARD_HEIGHT + (selection.expand === group.id ? group.commits.length * COMMIT_HEIGHT : 0));
  return (
    <div className={styles.scroller}>
      <div className={styles.canvas} style={{ width: layout.width, height: layout.height }}>
        <svg className={styles.lines} width={layout.width} height={layout.height} aria-hidden="true">
          {layout.lines.map(line => <polyline key={line.id} points={line.points.map(point => point.join(',')).join(' ')} />)}
        </svg>
        {layout.nodes.map(({ group, x, y, height }) => {
          const version = versionOfGroup(record, group);
          const expanded = selection.expand === group.id;
          const name = version ? versionName(t, record, version) : t('console.construction.baseline');
          return (
            <div
              key={group.id} className={styles.card} data-kind={group.kind} data-open={version && selection.version === version.id && selection.traffic === undefined ? '' : undefined}
              style={{ left: x, top: y, width: NODE_WIDTH, height }}
            >
              <div className={styles.head}>
                <button type="button" className={styles.expand} aria-expanded={expanded} aria-label={t('console.construction.commitsOf', { code: name })} onClick={() => onExpand(group.id)}>
                  <ChevronIcon />
                </button>
                <span className={styles.code}>{name}</span>
                {group.defects && <span className="t-micro c-faint">{group.defects.map(defect => defect.id).join(' ')}</span>}
                {version && <span className={styles.verdict}><VerdictMark qualified={version.qualified} label={t(version.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')} /></span>}
              </div>
              {version ? (
                <button type="button" className={styles.title} aria-pressed={selection.version === version.id && selection.traffic === undefined} onClick={() => onSelect({ version: version.id })}>
                  {group.commits[0]?.title}
                </button>
              ) : <span className={styles.title}>{group.commits[0]?.title}</span>}
              <span className={styles.count}>
                <Hint content={t('console.construction.commits', { count: group.commits.length })}>
                  <button type="button" aria-label={t('console.construction.commits', { count: group.commits.length })}><CountBar count={group.commits.length} most={mostCommits} /></button>
                </Hint>
              </span>
              {expanded && (
                <ul className={styles.commits}>
                  {group.commits.map(commit => <li key={commit.hash}><span className="t-mono c-faint">{commit.hash}</span><span>{commit.title}</span></li>)}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
