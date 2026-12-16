import type { Footprint, HuntGraph, HuntMapping, HuntMeasurements, Locale, Trajectory, World } from '../api/types';
import { benchmarkOf } from './benchmarks';
import type { HuntState } from './hunts';
import { readFootprint, readTrajectory, readWorld, recordedRunOf } from './records';
import { isReplayable } from './replays';

/** Measured counts are available even when the analysis did not supply its own scoring features. */
export function measurementsOf(benchmarkId: string, hunt: HuntState): HuntMeasurements {
  const runs = hunt.trials.map(({ runId }) => {
    const { taskId, batch } = recordedRunOf(runId).fact;
    return { runId, taskId, batch, replayable: isReplayable(benchmarkId, taskId) };
  });
  const features = hunt.features ?? [];
  const counts = [
    {
      id: 'trajectory.steps', name: 'step_id', operator: 'count', input: 'trajectory.steps',
      samples: runs.map(({ runId }) => ({ runId, raw: recordedRunOf(runId).fact.steps })),
    },
    {
      id: 'trial.marks', name: 'marks.step', operator: 'countDistinct', input: 'trials.marks',
      samples: hunt.trials.map(({ runId, original }) => ({ runId, raw: new Set(original.marks.map(mark => mark.step)).size })),
    },
    {
      id: 'trial.probes', name: 'marks.probes', operator: 'countDistinct', input: 'trials.marks',
      samples: hunt.trials.map(({ runId, original }) => ({ runId, raw: new Set(original.marks.flatMap(mark => mark.probes.map(name => JSON.stringify([mark.facetId, name])))).size })),
    },
  ];
  return { runs, features: [...features, ...counts.filter(count => !features.some(feature => feature.id === count.id))] };
}

function countsByType(items: { type: string }[]) {
  return [...Map.groupBy(items, item => item.type)].map(([type, group]) => ({ type, total: group.length })).sort((a, b) => b.total - a.total);
}

export async function huntGraphOf(benchmarkId: string, hunt: HuntState, locale: Locale): Promise<HuntGraph> {
  const { worldLayers } = benchmarkOf(benchmarkId).record;
  const tasks = new Set(hunt.trials.map(trial => recordedRunOf(trial.runId).fact.taskId).filter(id => isReplayable(benchmarkId, id)));
  const worlds = await Promise.all([...tasks].map(taskId => readWorld(benchmarkId, taskId)));
  const nodes = Map.groupBy(worlds.flatMap(world => world.nodes), node => node.layer);
  return {
    tasks: tasks.size, relations: countsByType(worlds.flatMap(world => world.edges)),
    layers: (worldLayers ?? []).map(({ id, name }) => ({ id, name: name[locale], nodes: countsByType(nodes.get(id) ?? []) })),
  };
}

const distinct = (values: string[]) => [...new Set(values)].sort();

/** Group observations by step, without inferring a per-call match when the mapper recorded only a step. */
export function mappingOf(trajectory: Trajectory, world: World, footprint: Footprint): HuntMapping {
  const types = new Map(world.nodes.map(node => [node.id, node.type]));
  const touches = Map.groupBy(footprint.touches, touch => touch.step);
  const events = Map.groupBy(footprint.events, event => event.step);
  const groups = new Map<string, HuntMapping['groups'][number]>();
  let unmatched = 0;
  for (const step of trajectory.steps) {
    const changed = events.get(step.step_id) ?? [];
    for (const { change } of changed) {
      if (change.type === 'addNode') {
        types.set(change.node.id, change.node.type);
      }
    }
    const hits = touches.get(step.step_id) ?? [];
    const changes = distinct(changed.filter(event => event.toolCallId).map(event => event.change.type));
    const mapped = hits.length > 0 || changes.length > 0;
    if (!mapped) {
      unmatched += 1;
    }
    const group = {
      tools: distinct((step.tool_calls ?? []).map(call => call.function_name)),
      verbs: distinct(hits.map(hit => hit.verb)), nodeTypes: distinct(hits.flatMap(hit => types.get(hit.node) ?? [])),
      conditions: distinct(hits.flatMap(hit => hit.condition ? [hit.condition] : [])),
      changes, mapped,
    };
    const key = JSON.stringify(group);
    const row = groups.get(key) ?? { ...group, steps: [] };
    row.steps.push(step.step_id);
    groups.set(key, row);
  }
  return { mappedBy: footprint.mappedBy, total: trajectory.steps.length, unmatched, groups: [...groups.values()].sort((a, b) => b.steps.length - a.steps.length) };
}

export async function huntMappingOf(benchmarkId: string, hunt: HuntState, runId: string) {
  if (!hunt.trials.some(trial => trial.runId === runId)) {
    return undefined;
  }
  const { taskId } = recordedRunOf(runId).fact;
  if (!isReplayable(benchmarkId, taskId)) {
    return undefined;
  }
  const { record } = benchmarkOf(benchmarkId);
  const [trajectory, world, footprint] = await Promise.all([readTrajectory(record, runId), readWorld(benchmarkId, taskId), readFootprint(record, runId)]);
  return mappingOf(trajectory, world, footprint);
}
