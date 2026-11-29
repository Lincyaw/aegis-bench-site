import { matchPath } from 'react-router-dom';
import { CONSOLE_PATH, consoleBenchmarkPath } from './console';
import { consoleModelPath, consoleModelsPath } from './consoleModels';
import { consoleRunPath, consoleRunsPath } from './consoleRuns';
import { consoleTaskPath } from './consoleTasks';
import { parseRunRecordsQuery } from './runRecords';
import { SITE_ROUTES, parseLeaderboardQuery, parseTaskFilesView } from './site';

/**
 * Where the public site's sign-in link leads from a public page: the console's page of the same thing, the reverse of
 * publicCounterpartOf. The console sends a reader without a session to sign in and back, so the link goes there
 * directly.
 * - A benchmark's page opens its console overview.
 * - Its run records open, by what their address names: the chosen task's comparison as the task's comparison tab on
 *   the same runs; the open run on the same tab; the chosen task; or else the benchmark's runs, searched and kept to an
 *   outcome as the records were. A combination is not kept: its key joins the model's and the harness's ids with a
 *   hyphen either id may hold, so the address cannot tell the two apart.
 * - A task's files open its files tab on the same file.
 * - The leaderboard opens the marked model's page in the benchmark it names, or that benchmark's models.
 * - Every other page, and the leaderboard when its address names no benchmark, has no one console page, so it opens
 *   the console's home.
 * A malformed address fails here as it fails its page.
 */
export function consoleCounterpartOf(path: string, search: URLSearchParams): string {
  const benchmark = matchPath(SITE_ROUTES.benchmark, path);
  if (benchmark?.params.benchmarkId !== undefined) {
    return consoleBenchmarkPath(benchmark.params.benchmarkId);
  }
  const records = matchPath(SITE_ROUTES.runRecords, path);
  if (records?.params.benchmarkId !== undefined) {
    const benchmarkId = records.params.benchmarkId;
    const { by, q, outcome, task, mode, run, tab, step, check, compared, expand, panel, labels, allChecks } = parseRunRecordsQuery(search);
    if (by === 'task' && task !== undefined && mode === 'compare') {
      return consoleTaskPath(benchmarkId, task, { tab: 'compare', compared, expand, panel, labels, allChecks });
    }
    if (run !== undefined) {
      return consoleRunPath(benchmarkId, run, { tab, step, check });
    }
    return by === 'task' && task !== undefined ? consoleTaskPath(benchmarkId, task) : consoleRunsPath(benchmarkId, { q, outcome });
  }
  const taskFiles = matchPath(SITE_ROUTES.taskFiles, path);
  if (taskFiles?.params.benchmarkId !== undefined && taskFiles.params.taskId !== undefined) {
    return consoleTaskPath(taskFiles.params.benchmarkId, taskFiles.params.taskId, { tab: 'files', file: parseTaskFilesView(search).path });
  }
  if (matchPath(SITE_ROUTES.leaderboard, path)) {
    const { bench, model } = parseLeaderboardQuery(search);
    if (bench !== undefined) {
      return model === undefined ? consoleModelsPath(bench) : consoleModelPath(bench, model);
    }
  }
  return CONSOLE_PATH;
}
