import type { BenchmarkDetail, BenchmarkRef, Cost, BenchmarkSummary, LeaderboardEntry, LeaderboardView, Locale, RunFact, Stage, TaskRecord, TaskRef } from '../api/types';
import { stageRef } from './catalog';
import { openedIndexes, type BenchmarkIndexes } from './records';

export function hasBenchmark(benchmarkId: string): boolean {
  return openedIndexes().benchmarks.some(benchmark => benchmark.record.id === benchmarkId);
}

/** A console benchmark has no public routes until it has a release. */
export function hasPublishedBenchmark(benchmarkId: string): boolean {
  return openedIndexes().benchmarks.some(benchmark => benchmark.record.id === benchmarkId && benchmark.releases.length > 0);
}

/** A benchmark's record, tasks, runs, hunts and releases. */
export function benchmarkOf(benchmarkId: string): BenchmarkIndexes {
  const benchmark = openedIndexes().benchmarks.find(candidate => candidate.record.id === benchmarkId);
  if (!benchmark) {
    throw new Error(`unknown benchmark ${benchmarkId}`);
  }
  return benchmark;
}

/** An amount the benchmark's runs.json records, in the benchmark's currency; none for a run that records no cost. */
export function costOf(benchmarkId: string, amount: number | undefined): Cost | undefined {
  return amount === undefined ? undefined : { amount, currency: benchmarkOf(benchmarkId).record.costCurrency };
}

/** The mean of the costs the runs record, in the benchmark's currency; none when no run records one. */
export function meanCostOf(benchmarkId: string, facts: readonly RunFact[]): Cost | undefined {
  const costs = facts.flatMap(fact => fact.cost === undefined ? [] : [fact.cost]);
  return costOf(benchmarkId, costs.length === 0 ? undefined : costs.reduce((sum, cost) => sum + cost, 0) / costs.length);
}

export function benchmarkRef(benchmarkId: string): BenchmarkRef {
  const { id, name, shortName } = benchmarkOf(benchmarkId).record;
  return { id, name, shortName };
}

export function taskOf(benchmarkId: string, taskId: string): TaskRecord | undefined {
  return benchmarkOf(benchmarkId).tasks.find(task => task.id === taskId);
}

/** The id and title of a task a run or a hunt names, which the benchmark has. */
export function taskRefOf(benchmarkId: string, taskId: string): TaskRef {
  const task = taskOf(benchmarkId, taskId);
  if (!task) {
    throw new Error(`${benchmarkId} has no task ${taskId}`);
  }
  return { id: task.id, title: task.title };
}

/** Whether a task's id or title holds the search text; every task matches an empty search. */
export function matchesTaskSearch(task: TaskRef, q: string): boolean {
  return !q || task.id.includes(q) || task.title.includes(q);
}

/** The eight stages, each with the benchmarks published at it. */
export function stagesWithBenchmarks(locale: Locale, summaryOf: (id: string) => string): Stage[] {
  const { catalog, benchmarks } = openedIndexes();
  return catalog.stages.map(stage => ({
    ...stageRef(stage.id, locale),
    summary: stage.summary[locale],
    benchmarks: benchmarks.filter(benchmark => benchmark.record.stageId === stage.id && hasPublishedBenchmark(benchmark.record.id))
      .map(({ record }) => ({ ...benchmarkRef(record.id), summary: summaryOf(record.id) })),
  }));
}

/** The combination view, or each model's (or harness's) best combination, re-ranked. */
export function leaderboardView(entries: LeaderboardEntry[], view: LeaderboardView): LeaderboardEntry[] {
  if (view === 'combination') {
    return entries;
  }
  const groupOf = (entry: LeaderboardEntry) => (view === 'model' ? entry.model.id : entry.harness.id);
  const best = entries.filter((entry, index) => entries.findIndex(other => groupOf(other) === groupOf(entry)) === index);
  return best.map((entry, index) => ({ ...entry, rank: index + 1 }));
}

/** What the public site shows of a benchmark beyond its record: its summary and its ranked combinations. */
export interface BenchmarkShowing {
  summary: string;
  entries: LeaderboardEntry[];
}

export function benchmarkSummary(benchmarkId: string, showing: BenchmarkShowing, locale: Locale): BenchmarkSummary {
  const { record, tasks } = benchmarkOf(benchmarkId);
  const { scoring, blocks } = record;
  const filter = scoring?.filter;
  const counts = [...new Set(showing.entries.map(entry => entry.runsPerTask))].sort((a, b) => a - b);
  return {
    ...(record.demo && { demo: true }),
    ...(scoring && blocks.leaderboard && { scorecard: {
      version: scoring.version, simulated: scoring.simulated,
      datasets: openedIndexes().benchmarks.map(item => item.record)
        .filter(item => hasPublishedBenchmark(item.id) && (item.id === record.id || (scoring.series && item.scoring?.series === scoring.series)))
        .map(({ id, version }) => ({ id, version })),
      ...(filter && { filter: {
        all: filter.all[locale], values: Object.entries(filter.values).map(([id, name]) => ({ id, name: name[locale] })),
      } }),
    } }),
    ...benchmarkRef(benchmarkId), version: record.version, stage: stageRef(record.stageId, locale), summary: showing.summary,
    taskCount: tasks.length, combinationCount: showing.entries.length, runsPerTask: counts.at(-1) ?? record.runsPerTask,
    ...(counts.length > 1 && { runsPerTaskVariants: counts }),
    metric: { ...record.metric, name: record.metric.name[locale] }, updatedOn: record.updatedOn,
    topThree: showing.entries.slice(0, 3),
  };
}

export function benchmarkDetail(benchmarkId: string, showing: BenchmarkShowing, locale: Locale): BenchmarkDetail {
  const { timelineLegend, blocks } = benchmarkOf(benchmarkId).record;
  const { action, change, submitPassed, submitFailed } = timelineLegend;
  return {
    ...benchmarkSummary(benchmarkId, showing, locale), topFive: showing.entries.slice(0, 5), resultsOnly: blocks.resultsOnly,
    observationChain: blocks.observationChain?.map(({ system, symptom, time }) => ({ system: system[locale], symptom: symptom[locale], time })),
    timelineLegend: { action: action[locale], change: change[locale], submitPassed: submitPassed[locale], submitFailed: submitFailed[locale] },
  };
}
