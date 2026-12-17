import { combinationKey } from '../api/constraints';
import type { LeaderboardView, Locale, Scorecard, ScorecardEntry } from '../api/types';
import { benchmarkOf, leaderboardView } from './benchmarks';
import { modelRef } from './catalog';
import { benchmarksPublishingModel, publishedEntriesOf } from './published';
import { rankingOf, tasksInGroup } from './results';

/** Choose each model's or harness's representative by the primary score before independently ranking its metrics. */
export function scorecardOf(benchmarkId: string, view: LeaderboardView, locale: Locale, group?: string, modelId?: string): Scorecard | undefined {
  const benchmark = benchmarkOf(benchmarkId);
  const { scoring, blocks, costCurrency, runsPerTask } = benchmark.record;
  const tasks = tasksInGroup(benchmark, group);
  if (!scoring || !blocks.leaderboard || !tasks.length) {
    return undefined;
  }
  const board = blocks.leaderboard;
  const ranked = new Map(rankingOf(benchmarkId, group).map(row => [combinationKey(row.modelId, row.harnessId), row]));
  const entries: ScorecardEntry[] = leaderboardView(publishedEntriesOf(benchmarkId, locale, group), view).map(({ model, harness }) => {
    const row = ranked.get(combinationKey(model.id, harness.id));
    if (!row) {
      throw new Error(`missing scores for ${model.id} in ${harness.id}`);
    }
    // Never write view-specific ranks into the cached observations or expose unlisted metrics.
    const results = Object.fromEntries(board.map(({ metric }) => [metric, { ...row.results[metric] }]));
    return { model, harness, completed: row.completed, results };
  });
  const metrics = board.map(block => {
    const { metric, sort } = block;
    const { name, about, sampleLabel, format, maximum } = scoring.metrics[metric];
    const direction = sort === 'asc' ? 1 : -1;
    entries.map(entry => entry.results[metric])
      .flatMap(result => result.value === undefined ? [] : [{ result, value: result.value }])
      .sort((a, b) => direction * (a.value - b.value))
      .forEach(({ result }, index) => { result.rank = index + 1; });
    return { ...block, name: name[locale], about: about[locale], sampleLabel: sampleLabel[locale], format, maximum };
  });
  const references = (scoring.references ?? []).flatMap(reference => {
    const values = group === undefined ? reference.values : reference.groups?.[group];
    if (!values) {
      return [];
    }
    const visible = Object.fromEntries(metrics.flatMap(({ metric }) => values[metric] === undefined ? [] : [[metric, values[metric]]]));
    return [{ model: modelRef(reference.modelId, locale), values: visible }];
  });
  return {
    dataset: benchmark.record.version, scoringVersion: scoring.version, group, simulated: scoring.simulated ?? false,
    completedLabel: scoring.completedLabel?.[locale], eligibleLabel: scoring.eligibleLabel?.[locale],
    primary: scoring.primary, currency: costCurrency, expected: tasks.length * runsPerTask, ranked: entries.length,
    blocks: metrics, references, entries: entries.filter(entry => modelId === undefined || entry.model.id === modelId),
    ...(modelId && benchmarksPublishingModel(modelId).length > 0 && { scope: modelRef(modelId, locale) }),
  };
}
