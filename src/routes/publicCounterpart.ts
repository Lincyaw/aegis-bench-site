import { matchPath } from 'react-router-dom';
import { combinationKey } from '../api/constraints';
import type { ConsoleModelDetail, ConsoleRunDetail } from '../api/types';
import { CONSOLE_ROUTES, benchmarkSectionOf, type BenchmarkSectionId } from './console';
import { runRecordsPath } from './runRecords';
import { benchmarkPath, leaderboardPath, modelPath } from './site';

/**
 * The public page of each section of a benchmark: the leaderboard ranks its models, the run records list its tasks
 * and their runs. The constructions, analyses, collections, report drafts and releases have no public page, so they open the
 * benchmark's.
 */
const PUBLIC_SECTION_PATHS: { readonly [Section in BenchmarkSectionId]: (benchmarkId: string) => string } = {
  overview: benchmarkPath,
  tasks: benchmarkId => runRecordsPath(benchmarkId),
  construction: benchmarkPath,
  runs: benchmarkId => runRecordsPath(benchmarkId),
  models: benchmarkId => leaderboardPath({ bench: benchmarkId }),
  analysis: benchmarkPath,
  collections: benchmarkPath,
  reports: benchmarkPath,
  releases: benchmarkPath,
};

/**
 * Where the console's link to the public site leads from a console page, as far as its address tells: the public page
 * of the same thing. Every task is public, so a task's page opens the run records on that task. Whether a run or a
 * model is public depends on the current releases, which the address cannot tell, so its page opens its section's
 * public page unless the page, having read the run or the model, names its own counterpart below. Outside a benchmark,
 * the public home.
 */
export function publicCounterpartOf(path: string): string {
  const benchmarkId = matchPath({ path: CONSOLE_ROUTES.benchmark, end: false }, path)?.params.benchmarkId;
  if (benchmarkId === undefined) {
    return '/';
  }
  const taskId = (matchPath(CONSOLE_ROUTES.task, path) ?? matchPath(CONSOLE_ROUTES.construction, path))?.params.taskId;
  if (taskId !== undefined) {
    return runRecordsPath(benchmarkId, { task: taskId });
  }
  const section = benchmarkSectionOf(path);
  return section ? PUBLIC_SECTION_PATHS[section](benchmarkId) : benchmarkPath(benchmarkId);
}

/** The public page of a run the console reads: the run records on its task, kept to its combination, with it open; none while the public site does not show it. */
export function publicRunCounterpartOf(run: ConsoleRunDetail): string | undefined {
  return run.published ? runRecordsPath(run.benchmark.id, { task: run.task.id, combination: combinationKey(run.model.id, run.harness.id), run: run.id }) : undefined;
}

/** The public page of a model the console reads, which covers every benchmark the model is published on; none while the public site has no page for it. */
export function publicModelCounterpartOf(detail: ConsoleModelDetail): string | undefined {
  return detail.published ? modelPath(detail.model.id) : undefined;
}
