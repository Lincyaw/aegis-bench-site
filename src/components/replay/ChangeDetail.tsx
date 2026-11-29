import type { WorldChange } from '../../api/types';
import { EdgeArrowIcon } from '../../ui/icons';
import styles from './ChangeDetail.module.css';

/** What a change says beyond its kind, written as the footprint records it; an edge is its two ends with an arrow the way it runs. */
export function ChangeDetail({ change }: { change: WorldChange }) {
  switch (change.type) {
    case 'addNode': return change.node.id;
    case 'removeNode': return change.node;
    case 'setNode': return [change.node, ...(change.status ? [`status=${change.status}`] : []), ...Object.entries(change.attrs ?? {}).map(([name, value]) => `${name}=${JSON.stringify(value)}`)].join('  ');
    case 'addEdge':
    case 'removeEdge': return <span className={styles.edge}>{change.edge.from}<EdgeArrowIcon direction="right" />{change.edge.to}</span>;
  }
}
