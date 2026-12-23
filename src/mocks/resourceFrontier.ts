import { combinationKey } from '../api/constraints';
import { resourceAxisValues } from '../api/schema';
import type { LeaderboardEntry, ResourcePoint, ResourceSample } from '../api/types';
import { benchmarkOf } from './benchmarks';
import { isCounted } from './results';

/** Compare only published entries with complete costs. The score already has the leaderboard's task weighting. */
export function resourceFrontierOf(benchmarkId: string, entries: LeaderboardEntry[]): ResourcePoint[] | undefined {
  const { runs, record } = benchmarkOf(benchmarkId);
  if (!runs.some(run => run.resourceSample)) {
    return undefined;
  }
  const groups = Map.groupBy(runs.filter(isCounted), run => combinationKey(run.modelId, run.harnessId));
  const points = entries.flatMap(({ model, harness, score, metricLabel }) => {
    const facts = groups.get(combinationKey(model.id, harness.id));
    if (!facts?.length) {
      return [];
    }
    const samples = facts.flatMap(fact => fact.resourceSample ? [fact.resourceSample] : []);
    if (samples.length !== facts.length) {
      return [];
    }
    const mean = (key: keyof ResourceSample) => samples.reduce((sum, sample) => sum + sample[key], 0) / samples.length;
    const inputTokens = mean('inputTokens');
    const outputTokens = mean('outputTokens');
    return [{
      model, harness, score, metricLabel, runs: samples.length,
      means: {
        tokens: inputTokens + outputTokens, inputTokens, outputTokens,
        elapsedSeconds: mean('elapsedSeconds'), agentSeconds: mean('agentSeconds'), totalBytes: mean('totalBytes'),
        requests: mean('requests'), accesses: mean('accesses'), resourceCost: mean('resourceCost'),
      },
    }];
  });
  const direction = record.metric.higherIsBetter ? 1 : -1;
  return points.map(point => ({
    ...point,
    frontier: resourceAxisValues.filter(axis => !points.some(other => {
      const improvement = direction * (other.score - point.score);
      return improvement >= 0 && other.means[axis] <= point.means[axis] && (improvement > 0 || other.means[axis] < point.means[axis]);
    })),
  }));
}
