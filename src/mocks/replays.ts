import type { Locale, RunReplay } from '../api/types';
import { benchmarkOf } from './benchmarks';
import { keepsSignals, openedIndexes, readFootprint, readSignals, readTrajectory, readWorld } from './records';
import { stepTotalsOf } from './stepTotals';

/*
 * A run replayed over its task's world: the benchmark's layers and panel, the world as the data directory keeps it for
 * the task, and the footprint and signals the run's directory keeps, as an offline mapper drew them, with what the run
 * had spent by each step. A benchmark whose panel shows no signals keeps none, and its replays report nothing.
 */

/** Whether a run replays: its benchmark declares world layers and its task has a world. */
export function isReplayable(benchmarkId: string, taskId: string): boolean {
  const { record, tasks } = benchmarkOf(benchmarkId);
  return !record.blocks.resultsOnly && record.worldLayers !== undefined && !tasks.find(task => task.id === taskId)?.withoutWorld;
}

/** The run's replay, or nothing when there is no such run or it does not replay. */
export async function replayOf(runId: string, locale: Locale): Promise<RunReplay | undefined> {
  const located = openedIndexes().runs.get(runId);
  const record = located && benchmarkOf(located.benchmarkId).record;
  if (!located || !record?.worldLayers || !isReplayable(located.benchmarkId, located.fact.taskId)) {
    return undefined;
  }
  const panel = record.blocks.replayPanel;
  if (!panel) {
    throw new Error(`${record.id} declares world layers but no blocks for the replay's panel`);
  }
  const source = located.replay ? located.replay() : Promise.all([
    readWorld(record.id, located.fact.taskId), readFootprint(record, runId),
  ]).then(([world, footprint]) => ({ world, footprint }));
  const [{ world, footprint }, signals, trajectory] = await Promise.all([
    source, keepsSignals(record) ? readSignals(record, runId) : { series: [], logs: [], spans: [] },
    readTrajectory(record, runId),
  ]);
  const layers = record.worldLayers.map(({ name, statuses, ...layer }) => ({
    ...layer, name: name[locale], ...(statuses && { statuses: Object.fromEntries(Object.entries(statuses).map(([status, words]) => [status, words[locale]])) }),
  }));
  return { layers, panel, world, footprint, signals, totals: stepTotalsOf(trajectory, world, footprint, layers) };
}
