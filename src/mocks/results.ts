import { combinationKey } from '../api/constraints';
import { consolePendingKindValues } from '../api/schema';
import type { BenchmarkOverview, CombinationScope, ConsoleBenchmark, Cost, EntrantKey, EntrantResult, LeaderboardEntry, Locale, MetricResult, PendingKind, PendingWork, ResultCounts, RunFact } from '../api/types';
import { DEFAULT_SCORING, metricsOf } from './aggregation';
import { benchmarkOf, benchmarkRef, hasPublishedBenchmark, meanCostOf } from './benchmarks';
import { harnessRef, isSameCombination, keepsTo, modelRef, stageRef } from './catalog';
import { runRowOf } from './consoleRuns';
import { recordedRunOf, type BenchmarkIndexes } from './records';

/** Failed runs the overview lists, newest first. */
export const RECENT_FAILURE_COUNT = 5;

/** The evaluation's inclusion decision, with historical indexes using the recorded outcome. */
export function isCounted(run: Pick<RunFact, 'outcome' | 'counted'>): boolean {
  return run.counted ?? (run.outcome !== 'executionFailed');
}

/** Share of passed runs among the counted ones; absent when no run counts, as the spec declares. */
export function passRateOf(runs: readonly Pick<RunFact, 'outcome' | 'counted'>[]): number | undefined {
  const counted = runs.filter(isCounted);
  return counted.length === 0 ? undefined : counted.filter(run => run.outcome === 'passed').length / counted.length;
}

/** Orders results best pass rate first; a result with no counted run comes last. */
export function byPassRate(a: { passRate?: number }, b: { passRate?: number }): number {
  return (b.passRate ?? -1) - (a.passRate ?? -1);
}

/** What a set of runs comes to; rates and means are over the counted runs, which leave out execution failures. */
export function resultCountsOf(facts: readonly RunFact[]): ResultCounts {
  const counted = facts.filter(isCounted);
  const passed = counted.filter(fact => fact.outcome === 'passed');
  const failed = counted.filter(fact => fact.outcome === 'failed');
  const tasks = [...Map.groupBy(counted, fact => fact.taskId).values()];
  const mean = (value: (fact: RunFact) => number) => counted.reduce((sum, fact) => sum + value(fact), 0) / counted.length;
  return {
    runs: facts.length, passed: passed.length, failed: failed.length,
    executionFailed: facts.filter(fact => fact.outcome === 'executionFailed').length,
    tasks: tasks.length,
    solvedEveryTime: tasks.filter(runs => runs.every(fact => fact.outcome === 'passed')).length,
    solvedOnce: tasks.filter(runs => runs.some(fact => fact.outcome === 'passed')).length,
    ...(counted.length > 0 && {
      passRate: passRateOf(facts),
      meanCost: meanCostOf(recordedRunOf(counted[0].id).benchmarkId, counted),
      meanSteps: mean(fact => fact.steps),
    }),
    modelErrors: failed.filter(fact => fact.failureClass === 'modelError').length,
    gradingErrors: failed.filter(fact => fact.failureClass === 'gradingError').length,
    constructionProblems: failed.filter(fact => fact.failureClass === 'constructionProblem').length,
    unreviewed: failed.filter(fact => fact.failureClass === undefined).length,
  };
}

/** A combination's result in the benchmark's metric and its average cost, both over its counted runs; no cost when none records one. */
export interface RankedEntrant extends EntrantKey {
  metricLabel?: string;
  runsPerTask: number;
  score: number;
  avgCost?: Cost;
  completed: number;
  results: Record<string, MetricResult>;
}

// Each immutable dataset owns its cache. Release membership and locale are applied after scoring.
const rankingCache = new WeakMap<BenchmarkIndexes, Map<string | undefined, RankedEntrant[]>>();

export function tasksInGroup(benchmark: BenchmarkIndexes, group?: string) {
  const { tasks, record } = benchmark;
  if (group === undefined) {
    return tasks;
  }
  const filter = record.scoring?.filter;
  if (!filter || !Object.hasOwn(filter.values, group)) {
    return [];
  }
  return tasks.filter(task => task.dimensions?.[filter.dimension] === group);
}

/** Every combination that ran on the benchmark, best result first. */
export function rankingOf(benchmarkId: string, group?: string): RankedEntrant[] {
  const benchmark = benchmarkOf(benchmarkId);
  const cache = rankingCache.get(benchmark) ?? new Map<string | undefined, RankedEntrant[]>();
  const cached = cache.get(group);
  if (cached) {
    return cached;
  }
  const { record, runs } = benchmark;
  const scoring = record.scoring ?? DEFAULT_SCORING;
  const tasks = new Map(tasksInGroup(benchmark, group).map(task => [task.id, task]));
  const evaluate = metricsOf(scoring, tasks);
  const counted = runs.filter(fact => isCounted(fact) && tasks.has(fact.taskId));
  const better = record.metric.higherIsBetter ? -1 : 1;
  const ranking = [...Map.groupBy(counted, fact => combinationKey(fact.modelId, fact.harnessId)).values()]
    .map(facts => {
      const results = evaluate(facts);
      const score = results[scoring.primary]?.value;
      if (score === undefined) {
        throw new Error(`${benchmarkId} lacks a primary score for ${facts[0].id}`);
      }
      const perTask = Map.groupBy(facts, fact => fact.taskId);
      const count = facts.length / tasks.size;
      const complete = perTask.size === tasks.size && [...perTask.values()].every(group => group.length === count);
      return {
        ...(record.binaryPassRate && complete && { metricLabel: count === 1 ? 'pass@1' : `avg@${count}` }),
        modelId: facts[0].modelId, harnessId: facts[0].harnessId, score, completed: facts.length, results,
        runsPerTask: complete ? count : record.runsPerTask,
        avgCost: meanCostOf(benchmarkId, facts),
      };
    })
    .sort((a, b) => better * (a.score - b.score) || a.modelId.localeCompare(b.modelId) || a.harnessId.localeCompare(b.harnessId));
  cache.set(group, ranking);
  rankingCache.set(benchmark, cache);
  return ranking;
}

/** The ranked combinations a scope keeps to, best first; none when the scope names a model or harness the benchmark lacks. */
export function rankingIn(benchmarkId: string, scope: CombinationScope): RankedEntrant[] {
  return rankingOf(benchmarkId).filter(ranked => keepsTo(scope, ranked.modelId, ranked.harnessId));
}

/** What a 404 says of a scope that keeps to none of a benchmark's combinations. */
export function unknownScopeMessage(benchmarkId: string, scope: CombinationScope): string {
  return `no combination of ${scope.model || 'any model'} in ${scope.harness || 'any harness'} on ${benchmarkId}`;
}

/** The given combinations ranked by their results on the benchmark, best first. */
export function leaderboardOf(benchmarkId: string, entrants: EntrantKey[], locale: Locale, group?: string): LeaderboardEntry[] {
  const { record } = benchmarkOf(benchmarkId);
  return rankingOf(benchmarkId, group)
    .filter(ranked => entrants.some(entrant => isSameCombination(entrant, ranked)))
    .map((ranked, index) => ({
      rank: index + 1, model: modelRef(ranked.modelId, locale), harness: harnessRef(ranked.harnessId, locale), score: ranked.score,
      metricLabel: ranked.metricLabel, runsPerTask: ranked.runsPerTask, avgCost: ranked.avgCost, evaluatedIn: record.evaluatedIn,
    }));
}

export function consoleBenchmarkOf(benchmarkId: string, locale: Locale): ConsoleBenchmark {
  const { record, tasks, runs, monitor } = benchmarkOf(benchmarkId);
  const { action, change, submitPassed, submitFailed } = record.timelineLegend;
  return {
    ...benchmarkRef(benchmarkId), published: hasPublishedBenchmark(benchmarkId), stage: stageRef(record.stageId, locale), version: record.version, summary: record.summary[locale],
    metric: { ...record.metric, name: record.metric.name[locale] }, taskCount: tasks.length,
    constructionMonitor: monitor === 'live' ? 'live' : monitor ? 'snapshot' : undefined,
    entrants: rankingOf(benchmarkId).map(ranked => ({ model: modelRef(ranked.modelId, locale), harness: harnessRef(ranked.harnessId, locale) })),
    modelCount: new Set(rankingOf(benchmarkId).map(ranked => ranked.modelId)).size, runCount: runs.length,
    timelineLegend: { action: action[locale], change: change[locale], submitPassed: submitPassed[locale], submitFailed: submitFailed[locale] },
  };
}

/** Every combination's result, best pass rate first. */
export function entrantResultsOf(benchmarkId: string, locale: Locale): EntrantResult[] {
  const byEntrant = Map.groupBy(benchmarkOf(benchmarkId).runs, fact => combinationKey(fact.modelId, fact.harnessId));
  return [...byEntrant.values()]
    .map(facts => ({ model: modelRef(facts[0].modelId, locale), harness: harnessRef(facts[0].harnessId, locale), result: resultCountsOf(facts) }))
    .sort((a, b) => byPassRate(a.result, b.result));
}

/** A kind of waiting work: how many runs wait on it and the run list's filters that list them. */
export function pendingWorkOf(kind: PendingKind, totals: ResultCounts): PendingWork {
  switch (kind) {
    case 'unreviewedFailures': return { kind, count: totals.unreviewed, review: 'unreviewed' };
    case 'executionFailures': return { kind, count: totals.executionFailed, outcome: 'executionFailed' };
    case 'gradingErrors': return { kind, count: totals.gradingErrors, review: 'gradingError' };
  }
}

export function overviewOf(benchmarkId: string, locale: Locale): BenchmarkOverview {
  const facts = benchmarkOf(benchmarkId).runs;
  const totals = resultCountsOf(facts);
  const recentFailures = facts.filter(fact => fact.outcome === 'failed')
    .toSorted((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? '')).slice(0, RECENT_FAILURE_COUNT)
    .map(fact => runRowOf(benchmarkId, fact, locale));
  return {
    benchmark: consoleBenchmarkOf(benchmarkId, locale), totals, entrants: entrantResultsOf(benchmarkId, locale), recentFailures,
    pending: consolePendingKindValues.map(kind => pendingWorkOf(kind, totals)).filter(work => work.count > 0),
  };
}
