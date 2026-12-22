import type { Footprint, NodeStatus, StatusTally, StepTotal, Trajectory, World, WorldLayer } from '../api/types';

/*
 * What a run had spent by the end of each step, and how its world's layers stood then, summed here from the trajectory
 * and the footprint so that the stage shows the totals without adding them up itself.
 */

const MILLISECONDS_PER_SECOND = 1000;

/** The layer and status of each node of the world that records a status, as the world stands after the events given. */
function statusesAfter(world: World, footprint: Footprint, step: number): Map<string, { layer: string; status: NodeStatus }> {
  const nodes = new Map(world.nodes.flatMap(node => (node.status ? [[node.id, { layer: node.layer, status: node.status }] as const] : [])));
  const layers = new Map(world.nodes.map(node => [node.id, node.layer]));
  for (const { change } of footprint.events.filter(event => event.step <= step)) {
    if (change.type === 'addNode') {
      layers.set(change.node.id, change.node.layer);
      if (change.node.status) {
        nodes.set(change.node.id, { layer: change.node.layer, status: change.node.status });
      }
    } else if (change.type === 'removeNode') {
      nodes.delete(change.node);
    } else if (change.type === 'setNode' && change.status) {
      const layer = layers.get(change.node);
      if (layer === undefined) {
        throw new Error(`setNode names ${change.node}, which the world does not have`);
      }
      nodes.set(change.node, { layer, status: change.status });
    }
  }
  return nodes;
}

/** A tally for each layer that records statuses at some point of the run, in the replay's order. */
function talliesOf(layers: WorldLayer[], statuses: Map<string, { layer: string; status: NodeStatus }>, recording: Set<string>): StatusTally[] {
  return layers.filter(layer => recording.has(layer.id)).map(layer => {
    const tally: StatusTally = { layer: layer.id, healthy: 0, degraded: 0, down: 0 };
    for (const node of statuses.values()) {
      if (node.layer === layer.id) {
        tally[node.status] += 1;
      }
    }
    return tally;
  });
}

export function stepTotalsOf(trajectory: Trajectory, world: World, footprint: Footprint, layers: WorldLayer[]): StepTotal[] {
  const recording = new Set([
    ...world.nodes.filter(node => node.status).map(node => node.layer),
    ...footprint.events.flatMap(({ change }) => (change.type === 'addNode' && change.node.status ? [change.node.layer] : [])),
    ...footprint.events.flatMap(({ change }) => (change.type === 'setNode' && change.status ? [world.nodes.find(node => node.id === change.node)?.layer ?? ''] : [])),
  ].filter(layer => layer !== ''));
  const start = trajectory.steps.find(step => step.timestamp)?.timestamp;
  let tokens: number | undefined;
  let costUsd: number | undefined;
  let toolCalls = 0;
  return trajectory.steps.map(step => {
    toolCalls += step.tool_calls?.length ?? 0;
    const { prompt_tokens: prompt, completion_tokens: completion, cost_usd: cost } = step.metrics ?? {};
    if (prompt !== undefined || completion !== undefined) {
      tokens = (tokens ?? 0) + (prompt ?? 0) + (completion ?? 0);
    }
    if (cost !== undefined) {
      costUsd = (costUsd ?? 0) + cost;
    }
    const elapsedSeconds = start && step.timestamp ? (Date.parse(step.timestamp) - Date.parse(start)) / MILLISECONDS_PER_SECOND : undefined;
    return {
      step: step.step_id,
      toolCalls,
      ...(tokens !== undefined && { tokens }),
      ...(costUsd !== undefined && { costUsd }),
      ...(elapsedSeconds !== undefined && { elapsedSeconds }),
      statuses: recording.size ? talliesOf(layers, statusesAfter(world, footprint, step.step_id), recording) : [],
    };
  });
}
