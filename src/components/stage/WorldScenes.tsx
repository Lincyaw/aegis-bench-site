import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { RecordScene, TopologyScene, WorldNode } from '../../api/types';
import { AtifFields } from '../trajectory/AtifStep';
import { RestartIcon } from '../../ui/icons';
import type { SceneProps } from './scene';
import styles from './WorldScenes.module.css';

/*
 * The layer a call acted on, drawn around the nodes it acted on: each node a box, the pods or parts it holds inside it,
 * and the edges between them, the call's own nodes marked. A call the mapper gives no scene shows as the trajectory
 * records it, its arguments and what it returned.
 */

/** The boxes of a layer: each node with what it holds, and the edges that run between two nodes of the layer. */
function boxesOf(props: SceneProps<TopologyScene>) {
  const layer = props.frame.nodes.filter(node => node.layer === props.scene.layer);
  const held = new Set(layer.map(node => node.id));
  const parents = new Set(layer.flatMap(node => (node.parent !== undefined && held.has(node.parent) ? [node.parent] : [])));
  return {
    roots: layer.filter(node => node.parent === undefined || !held.has(node.parent)),
    children: new Map([...parents].map(id => [id, layer.filter(node => node.parent === id)])),
    edges: props.frame.edges.filter(edge => held.has(edge.from) && held.has(edge.to)),
  };
}

function NodeBox({ node, held, focused }: { node: WorldNode; held: WorldNode[]; focused: boolean }) {
  return (
    <div className={styles.box} data-focus={focused || undefined} data-status={node.status}>
      <div className={styles.boxHead}>
        <span className={clsx(styles.name, 't-mono')}>{node.label}</span>
        {node.status && <span className={clsx(styles.status, 't-micro')} data-status={node.status} />}
      </div>
      {held.length > 0 && (
        <ul className={styles.holds}>
          {held.map(child => (
            <li key={child.id} className={styles.held} data-status={child.status}>
              <span className={clsx(styles.heldName, 't-mono')}>{child.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SceneTopology(props: SceneProps<TopologyScene>) {
  const { t } = useTranslation();
  const { roots, children, edges } = boxesOf(props);
  const focus = new Set(props.scene.focus);
  return (
    <div className={styles.topology}>
      <header className={styles.head}>
        <RestartIcon />
        <span className="t-label">{t('console.replay.stage.topology.focus')}</span>
        <span className={clsx(styles.focusNames, 't-mono c-muted')}>{props.scene.focus.map(id => props.frame.nodes.find(node => node.id === id)?.label ?? id).join(' · ')}</span>
      </header>
      <div className={styles.drawn}>
        {roots.map(node => <NodeBox key={node.id} node={node} held={children.get(node.id) ?? []} focused={focus.has(node.id)} />)}
      </div>
      <ul className={styles.edges}>
        {edges.map(edge => (
          <li key={`${edge.from} ${edge.to}`} className={clsx(styles.edge, 't-mono c-faint')}>
            {props.frame.nodes.find(node => node.id === edge.from)?.label}
            <span className="c-muted">{edge.type}</span>
            {props.frame.nodes.find(node => node.id === edge.to)?.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A call the mapper gives no scene of its own: its record as the trajectory keeps it. */
export function SceneRecord({ call, steps }: SceneProps<RecordScene>) {
  const step = steps.find(entry => entry.step_id === call.step);
  const tool = step?.tool_calls?.find(entry => entry.tool_call_id === call.toolCallId);
  const results = step?.observation?.results.filter(result => result.source_call_id === call.toolCallId
    || (result.source_call_id === undefined && step.tool_calls?.length === 1));
  return (
    <div className={styles.record}>
      <header className={styles.head}>
        <span className={clsx(styles.recordName, 't-mono')}>{call.toolCallId}</span>
        <span className={clsx(styles.recordIntent, 't-small c-muted')}>{call.intent ?? tool?.function_name}</span>
      </header>
      <div className={styles.recordBody}>
        {tool && <AtifFields record={tool} call={tool} />}
        {results?.map((result, index) => <AtifFields key={index} record={result} />)}
      </div>
    </div>
  );
}
