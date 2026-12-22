import type { ReactElement } from 'react';
import type { RouteObject } from 'react-router-dom';
import type { RouteHandle } from '../../../routes/address';
import { BENCHMARK_PAGES } from '../../../routes/site';
import { BenchmarkLeaderboardPage } from '../leaderboard/LeaderboardPage';
import { RunRecordsPage } from '../runs/RunRecordsPage';
import { TaskFilesPage } from '../tasks/TaskFilesPage';

/** The catalogue supplies the benchmark in its URL. A single-site build binds it once for every page. */
export function benchmarkRoutes(home: ReactElement, siteId?: string): RouteObject[] {
  const workspace = { fillsWindow: true } satisfies RouteHandle;
  return [
    { index: true, element: home },
    { path: BENCHMARK_PAGES.runRecords, element: <RunRecordsPage siteId={siteId} />, handle: workspace },
    // Accept earlier links with the task id in the path as well as the static directory index.
    { path: `${BENCHMARK_PAGES.taskFiles}/:taskId?`, element: <TaskFilesPage siteId={siteId} />, handle: workspace },
    { path: BENCHMARK_PAGES.leaderboard, element: <BenchmarkLeaderboardPage /> },
  ];
}
