import { matchPath } from 'react-router-dom';
import { CONSOLE_ROUTES, benchmarkSectionOf, type BenchmarkSectionId } from './console';
import { runRecordsPath } from './runRecords';
import { benchmarkPath, leaderboardPath } from './site';

/**
 * The public page of each section of a benchmark: the leaderboard ranks its models, the run records list its tasks
 * and their runs. The analyses, collections, report drafts and releases have no public page, so they open the
 * benchmark's.
 */
const PUBLIC_SECTION_PATHS: { readonly [Section in BenchmarkSectionId]: (benchmarkId: string) => string } = {
  overview: benchmarkPath,
  tasks: benchmarkId => runRecordsPath(benchmarkId),
  runs: benchmarkId => runRecordsPath(benchmarkId),
  models: benchmarkId => leaderboardPath({ bench: benchmarkId }),
  analysis: benchmarkPath,
  collections: benchmarkPath,
  reports: benchmarkPath,
  releases: benchmarkPath,
};

/**
 * Where the console's link to the public site leads from a console page: the public page of the same thing. Every
 * task is public, so a task's page opens the run records on that task. A run or a model is public only while the
 * current release publishes its combination, which the address cannot tell, so its page opens its section's public
 * page. Outside a benchmark, the public home.
 */
export function publicCounterpartOf(path: string): string {
  const benchmarkId = matchPath({ path: CONSOLE_ROUTES.benchmark, end: false }, path)?.params.benchmarkId;
  if (benchmarkId === undefined) {
    return '/';
  }
  const taskId = matchPath(CONSOLE_ROUTES.task, path)?.params.taskId;
  if (taskId !== undefined) {
    return runRecordsPath(benchmarkId, { task: taskId });
  }
  const section = benchmarkSectionOf(path);
  return section ? PUBLIC_SECTION_PATHS[section](benchmarkId) : benchmarkPath(benchmarkId);
}
