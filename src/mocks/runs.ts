import type { BenchmarkFile, GradingBlock, Locale, RecentRun, RunDetail, RunFact, RunFile } from '../api/types';
import { benchmarkOf, benchmarkRef, costOf, taskRefOf } from './benchmarks';
import { harnessRef, isSameCombination, modelRef } from './catalog';
import { huggingFacePageOf, openedIndexes, readRunFile, readTrajectory, recordedRunOf, runDirectoryOf } from './records';
import { timelineOf } from './trajectories';
import { isCounted, rankingOf } from './results';
import { performanceOf } from './measurements';

/** The grading tab of a benchmark whose configuration does not list its parts. */
const CHECKS_ONLY: GradingBlock[] = ['checks'];

/** The benchmark identifies the request tool, independently of the timeline's highlighted actions. */
export function runMetricsOf(record: BenchmarkFile, fact: RunFact, run: RunFile): RunDetail['metrics'] {
  const sample = fact.resourceSample;
  const request = record.resourceRequest;
  const calls = request && run.metrics.resources?.toolCalls.find(entry => entry.tool === request.tool);
  return {
    steps: fact.steps, ...run.metrics, cost: costOf(record.id, fact.cost),
    resourceRequests: calls ? { calls: calls.calls, failures: calls.failures } : sample && { calls: sample.requests },
    timing: sample && { agentSeconds: sample.agentSeconds, elapsedSeconds: sample.elapsedSeconds },
  };
}

/** A run's detail: its record, with each step of its trajectory marked by the benchmark's rules, or nothing when there is no such run. */
export async function runDetailOf(runId: string, locale: Locale): Promise<RunDetail | undefined> {
  const located = openedIndexes().runs.get(runId);
  if (!located) {
    return undefined;
  }
  const { benchmarkId, fact } = located;
  const { record } = benchmarkOf(benchmarkId);
  const { resultsOnly, publicEvidence, previewTaskFiles } = record.blocks;
  const [run, trajectory] = await Promise.all([readRunFile(record, runId), resultsOnly ? undefined : readTrajectory(record, runId)]);
  const attemptCount = rankingOf(benchmarkId).find(entry => isSameCombination(entry, fact))?.runsPerTask ?? record.runsPerTask;
  const harness = harnessRef(fact.harnessId, locale);
  const huggingFaceUrl = huggingFacePageOf(record, runDirectoryOf(runId));
  return {
    id: fact.id, benchmark: benchmarkRef(benchmarkId), task: taskRefOf(benchmarkId, fact.taskId), initialTab: record.blocks.initialRunTab,
    model: modelRef(fact.modelId, locale), harness, attempt: fact.attempt, attemptCount, outcome: fact.outcome, resultsOnly, publicEvidence, previewTaskFiles,
    counted: isCounted(fact), inferredCount: fact.counted === undefined, performance: performanceOf(fact, run), decisions: run.decisions,
    metrics: runMetricsOf(record, fact, run),
    input: { ...run.input, harness: { ...harness, ...run.input.harness } },
    output: run.output, outputBlocks: record.blocks.runOutput, grading: run.grading, gradingBlocks: record.blocks.grading ?? CHECKS_ONLY, ...(run.failure && { failure: run.failure }),
    timeline: trajectory ? timelineOf(trajectory, record.changeTools) : [], ...(huggingFaceUrl && { huggingFaceUrl }),
  };
}

/** The runs a benchmark page lists as examples, each result in its benchmark's own words. */
export function recentRunsOf(runIds: string[], locale: Locale): Promise<RecentRun[]> {
  return Promise.all(runIds.map(async runId => {
    const { benchmarkId, fact } = recordedRunOf(runId);
    const [detail, run] = await Promise.all([runDetailOf(runId, locale), readRunFile(benchmarkOf(benchmarkId).record, runId)]);
    if (!detail) {
      throw new Error(`run ${runId} has no detail`);
    }
    return {
      runId, model: detail.model, harness: detail.harness, attempt: detail.attempt, score: fact.score,
      task: detail.task, outcome: detail.outcome, resultLabel: run.resultLabel[locale],
      stepCount: detail.metrics.steps, durationMinutes: detail.metrics.durationMinutes, timeline: detail.timeline,
    };
  }));
}
