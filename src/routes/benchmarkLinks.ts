import { generatePath } from 'react-router-dom';
import { pathWithSearch, searchOf } from './address';
import { RUN_RECORDS_PARAMS, runRecordsPath, type RunRecordsQuery } from './runRecords';
import {
  BENCHMARK_SITE_ROUTES, LEADERBOARD_PARAMS, TASK_FILES_PARAMS, benchmarkHomePath, benchmarkPath, leaderboardPath, modelPath, taskFilesPath,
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

export function standaloneLinks(benchmarkId: string): BenchmarkLinks {
  const records = `${generatePath(BENCHMARK_SITE_ROUTES.runRecords, { benchmarkId })}/`;
  const board = `${generatePath(BENCHMARK_SITE_ROUTES.leaderboard, { benchmarkId })}/`;
  const leaderboard = (query: Partial<Omit<LeaderboardQuery, 'bench'>> = {}) => pathWithSearch(board, searchOf(LEADERBOARD_PARAMS, query));
  return {
    entry: 'standalone',
    home: benchmarkHomePath(benchmarkId),
    runs: (query = {}) => pathWithSearch(records, searchOf(RUN_RECORDS_PARAMS, query)),
    files: (taskId, path, reading) => pathWithSearch(generatePath(BENCHMARK_SITE_ROUTES.taskFiles, { benchmarkId, taskId }), searchOf(TASK_FILES_PARAMS, { path, ...reading })),
    leaderboard,
    model: (model, group) => leaderboard({ model, group }),
  };
}
