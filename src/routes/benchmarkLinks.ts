import { pathWithSearch, searchOf } from './address';
import { RUN_RECORDS_PARAMS, runRecordsPath, type RunRecordsQuery } from './runRecords';
import {
  BENCHMARK_PAGES, LEADERBOARD_PARAMS, TASK_FILES_PARAMS, benchmarkFilesPath, benchmarkHomePath, benchmarkPath, leaderboardPath, modelPath, taskFilesPath,
  type LeaderboardQuery,
} from './site';
import type { TableReadingView } from './tables';

/** All destinations a shared benchmark view needs. Only the catalogue has cross-benchmark model pages. */
export interface BenchmarkLinks {
  entry: 'catalogue' | 'standalone';
  home: string;
  runs(query?: Partial<RunRecordsQuery>): string;
  files(taskId: string, file?: string, reading?: Partial<TableReadingView>): string;
  leaderboard(query?: Partial<Omit<LeaderboardQuery, 'bench'>>): string;
  model(modelId: string, group?: string): string;
}

export function catalogueLinks(benchmarkId: string): BenchmarkLinks {
  return {
    entry: 'catalogue',
    home: benchmarkPath(benchmarkId),
    runs: query => runRecordsPath(benchmarkId, query),
    files: (taskId, file, reading) => taskFilesPath(benchmarkId, taskId, file, reading),
    leaderboard: query => leaderboardPath({ ...query, bench: benchmarkId }),
    model: modelPath,
  };
}

export function standaloneLinks(benchmarkId?: string): BenchmarkLinks {
  const home = benchmarkHomePath(benchmarkId);
  const records = `${home}${BENCHMARK_PAGES.runRecords}/`;
  const board = `${home}${BENCHMARK_PAGES.leaderboard}/`;
  const leaderboard = (query: Partial<Omit<LeaderboardQuery, 'bench'>> = {}) => pathWithSearch(board, searchOf(LEADERBOARD_PARAMS, query));
  return {
    entry: 'standalone',
    home,
    runs: (query = {}) => pathWithSearch(records, searchOf(RUN_RECORDS_PARAMS, query)),
    files: (task, path, reading) => pathWithSearch(benchmarkFilesPath(benchmarkId), searchOf(TASK_FILES_PARAMS, { ...reading, task, path })),
    leaderboard,
    model: (model, group) => leaderboard({ model, group }),
  };
}
