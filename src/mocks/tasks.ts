import type { CombinationRuns, CombinationTaskRuns, EntrantKey, Locale, RunFact, RunRef, TaskRecord, TaskSummary } from '../api/types';
import { benchmarkOf } from './benchmarks';
import { harnessRef, isSameCombination, modelRef } from './catalog';
import { huggingFacePageOf, taskDirectoryOf } from './records';
import { isCounted, rankingOf, tasksInGroup } from './results';

export function runRefOf(fact: RunFact): RunRef {
  return { id: fact.id, attempt: fact.attempt, outcome: fact.outcome, counted: isCounted(fact) };
}

/** Filtering the visible attempts must not change the denominator. */
export function resultsForAttempts(runs: RunRef[]) {
  const counted = runs.filter(run => run.counted);
  const passed = counted.filter(run => run.outcome === 'passed').length;
  return {
    tally: { runs: runs.length, counted: counted.length, passed },
    ...(counted.length > 0 && { passRate: passed / counted.length }),
  };
}

/** The combinations that ran a task, in ranking order, each with its runs by attempt. */
export function taskRunRefsOf(benchmarkId: string, taskId: string): (EntrantKey & { runs: RunRef[] })[] {
  const facts = benchmarkOf(benchmarkId).runs.filter(fact => fact.taskId === taskId);
  return rankingOf(benchmarkId)
    .map(({ modelId, harnessId }) => ({
      modelId, harnessId,
      runs: facts.filter(fact => isSameCombination(fact, { modelId, harnessId })).toSorted((a, b) => a.attempt - b.attempt)
        .map(runRefOf),
    }))
    .filter(combination => combination.runs.length > 0);
}

/** A task's runs by combination, in ranking order, each combination's by attempt and with its pass rate. */
export function taskRunsOf(benchmarkId: string, taskId: string, locale: Locale): CombinationRuns[] {
  return taskRunRefsOf(benchmarkId, taskId).map(({ modelId, harnessId, runs }) => ({
    model: modelRef(modelId, locale), harness: harnessRef(harnessId, locale), runs, ...resultsForAttempts(runs),
  }));
}

/**
 * Rows kept to their runs of one outcome, leaving out the rows without any, as a list with the spec's OutcomeQuery
 * answers; every row as it is when the request asks for no outcome. Rates computed before stay over all the runs.
 */
export function keepingOutcome<Row extends { runs: RunRef[] }>(rows: Row[], outcome: string | null): Row[] {
  return outcome === null ? rows : rows.map(row => ({ ...row, runs: row.runs.filter(run => run.outcome === outcome) })).filter(row => row.runs.length > 0);
}

/** A task's summary with its pass rate over the given runs. */
export function taskSummaryOf(benchmarkId: string, task: TaskRecord, runs: RunRef[]): TaskSummary {
  const huggingFaceUrl = huggingFacePageOf(benchmarkOf(benchmarkId).record, taskDirectoryOf(task.id));
  return { id: task.id, title: task.title, ...resultsForAttempts(runs), ...(huggingFaceUrl && { huggingFaceUrl }) };
}

/** A combination's runs of each task it ran, in the benchmark's task order, each by attempt. */
export function combinationTasksOf(benchmarkId: string, modelId: string, harnessId: string, group?: string): CombinationTaskRuns[] {
  const benchmark = benchmarkOf(benchmarkId);
  const { runs } = benchmark;
  return tasksInGroup(benchmark, group)
    .map(task => {
      const taskRuns = runs.filter(fact => fact.taskId === task.id && isSameCombination(fact, { modelId, harnessId }))
        .toSorted((a, b) => a.attempt - b.attempt).map(runRefOf);
      return { task: taskSummaryOf(benchmarkId, task, taskRuns), runs: taskRuns };
    })
    .filter(row => row.runs.length > 0);
}
