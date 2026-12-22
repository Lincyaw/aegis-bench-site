import { delay } from 'msw';
import { combinationKey, queryDefaultOf } from '../api/constraints';
import type { LeaderboardView } from '../api/types';
import {
  benchmarkDetail, benchmarkOf, benchmarkSummary, hasPublishedBenchmark, leaderboardView, matchesTaskSearch, stagesWithBenchmarks, taskOf,
} from './benchmarks';
import { consoleHandlers } from './consoleHandlers';
import { modelRef } from './catalog';
import { modelProfile } from './models';
import { answeringUnreachableRecords, http, localeOf, pageOf, pageRangeOf, writtenIn } from './protocol';
import {
  benchmarksPublishingModel, publishedEntrantOf, publishedEntriesOf, publishedRecentRunsOf, publishedRunRefsOf, publishedShowingOf, publishedTaskComparisonOf, publishedTaskRuns, publishedTaskSummariesOf, publishesRun,
} from './published';
import { openedIndexes } from './records';
import { currentReleaseOf } from './releases';
import { scorecardOf } from './scorecard';
import { reportHandlers } from './reportHandlers';
import { runDetailOf } from './runs';
import { currentSettings } from './settings';
import { directoryEntriesOf, entryTagsOf, taskFileOf, withheldUnder } from './taskFiles';
import { rowConditionsOf, tableRowsOf } from './tables';
import { combinationTasksOf, keepingOutcome, taskRunsOf, taskSummaryOf } from './tasks';
import { traceOf, trajectoryOf } from './trajectories';
import { workspaceHandlers } from './workspaceHandlers';

/*
 * The mock server's implementation of each operation the spec declares. The handlers' types follow the spec, and
 * contract.ts checks every request and response against it as they pass, so the site talks to the mock exactly as it
 * will talk to the real server, and anything the site needs but the spec lacks shows up as a gap in the spec.
 */

/** The public site's operations, which answer without a session. */
export const publicHandlers = [
  http.get('/site', ({ response }) => response(200).json({ contactEmail: currentSettings().workspace.contactEmail })),

  http.get('/stages',({ request, response }) => {
    const locale = localeOf(request);
    return response(200).json(stagesWithBenchmarks(locale, id => currentReleaseOf(id).content.summary[locale]), writtenIn(locale));
  }),

  http.get('/benchmarks', ({ request, response }) => {
    const locale = localeOf(request);
    return response(200).json(openedIndexes().catalog.benchmarks.filter(hasPublishedBenchmark)
      .map(benchmarkId => benchmarkSummary(benchmarkId, publishedShowingOf(benchmarkId, locale), locale)), writtenIn(locale));
  }),

  http.get('/benchmarks/{benchmarkId}', async ({ params, request, response }) => {
    if (!hasPublishedBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    await delay(120);
    return response(200).json(benchmarkDetail(params.benchmarkId, publishedShowingOf(params.benchmarkId, locale), locale), writtenIn(locale));
  }),

  http.get('/benchmarks/{benchmarkId}/recent-runs', async ({ params, request, response }) => {
    if (!hasPublishedBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    const recentRuns = await publishedRecentRunsOf(params.benchmarkId, locale);
    await delay(80);
    return response(200).json(recentRuns, writtenIn(locale));
  }),

  http.get('/benchmarks/{benchmarkId}/leaderboard', ({ params, query, request, response }) => {
    if (!hasPublishedBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    const entries = leaderboardView(publishedEntriesOf(params.benchmarkId, locale), query.get('view') ?? queryDefaultOf<LeaderboardView>('/benchmarks/{benchmarkId}/leaderboard', 'view'));
    const model = query.get('model');
    const matching = model === null ? entries : entries.filter(entry => entry.model.id === model);
    return response(200).json({
      ...pageOf(matching, query, '/benchmarks/{benchmarkId}/leaderboard'),
      ranked: entries.length,
      ...(model !== null && benchmarksPublishingModel(model).length > 0 && { scope: modelRef(model, locale) }),
    }, writtenIn(locale));
  }),

  http.get('/benchmarks/{benchmarkId}/scorecard', ({ params, query, request, response }) => {
    const locale = localeOf(request);
    const view = query.get('view') ?? queryDefaultOf<LeaderboardView>('/benchmarks/{benchmarkId}/scorecard', 'view');
    const card = hasPublishedBenchmark(params.benchmarkId) && scorecardOf(params.benchmarkId, view, locale, query.get('group') ?? undefined, query.get('model') ?? undefined);
    return card ? response(200).json(card, writtenIn(locale)) : response(404).json({ message: `unknown scorecard or group on ${params.benchmarkId}` });
  }),

  http.get('/benchmarks/{benchmarkId}/combinations', ({ params, request, response }) => {
    if (!hasPublishedBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    return response(200).json(publishedEntriesOf(params.benchmarkId, locale).map(entry => ({ model: entry.model, harness: entry.harness })), writtenIn(locale));
  }),

  http.get('/benchmarks/{benchmarkId}/combinations/{combination}/tasks', async ({ params, query, response }) => {
    const entrant = publishedEntrantOf(params.benchmarkId, params.combination);
    if (!entrant) {
      return response(404).json({ message: `no published combination ${params.combination} in ${params.benchmarkId}` });
    }
    const q = (query.get('q') ?? '').trim();
    const matching = keepingOutcome(combinationTasksOf(params.benchmarkId, entrant.modelId, entrant.harnessId, query.get('group') ?? undefined).filter(({ task }) => matchesTaskSearch(task, q)), query.get('outcome'));
    await delay(80);
    return response(200).json(pageOf(matching, query, '/benchmarks/{benchmarkId}/combinations/{combination}/tasks'));
  }),

  http.get('/benchmarks/{benchmarkId}/tasks', async ({ params, query, response }) => {
    if (!hasPublishedBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const q = (query.get('q') ?? '').trim();
    const outcome = query.get('outcome');
    const matching = publishedTaskSummariesOf(params.benchmarkId, query.get('group') ?? undefined).filter(task => matchesTaskSearch(task, q)
      && (outcome === null || publishedRunRefsOf(params.benchmarkId, task.id).some(run => run.outcome === outcome)));
    await delay(80);
    return response(200).json(pageOf(matching, query, '/benchmarks/{benchmarkId}/tasks'));
  }),

  http.get('/benchmarks/{benchmarkId}/tasks/{taskId}', ({ params, response }) => {
    const task = hasPublishedBenchmark(params.benchmarkId) ? publishedTaskSummariesOf(params.benchmarkId).find(summary => summary.id === params.taskId) : undefined;
    return task ? response(200).json(task) : response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
  }),

  http.get('/benchmarks/{benchmarkId}/tasks/{taskId}/files', async ({ params, query, request, response }) => {
    const task = hasPublishedBenchmark(params.benchmarkId) ? taskOf(params.benchmarkId, params.taskId) : undefined;
    const locale = localeOf(request);
    const directory = query.get('dir') ?? '';
    const entries = task && directoryEntriesOf(task.files, directory, path => entryTagsOf(params.benchmarkId, task, path, locale));
    if (!task || !entries) {
      return response(404).json({ message: `no directory "${directory}" in ${params.taskId} of ${params.benchmarkId}` });
    }
    const withheld = directory === '' ? undefined : withheldUnder(task.files, directory);
    if (withheld) {
      return response(403).json({ message: `${directory} is not published`, reason: withheld });
    }
    await delay(60);
    return response(200).json(pageOf(entries, query, '/benchmarks/{benchmarkId}/tasks/{taskId}/files'), writtenIn(locale));
  }),

  http.get('/benchmarks/{benchmarkId}/tasks/{taskId}/file', async ({ params, query, request, response }) => {
    const path = query.get('path');
    const task = hasPublishedBenchmark(params.benchmarkId) ? taskOf(params.benchmarkId, params.taskId) : undefined;
    const file = task?.files.find(candidate => candidate.path === path);
    if (!task || !file) {
      return response(404).json({ message: `no file "${path}" in ${params.taskId} of ${params.benchmarkId}` });
    }
    if (file.withheld) {
      return response(403).json({ message: `${file.path} is not published`, reason: file.withheld });
    }
    const locale = localeOf(request);
    const published = await taskFileOf(params.benchmarkId, task, file, locale);
    await delay(60);
    return response(200).json(published, writtenIn(locale));
  }),

  http.get('/benchmarks/{benchmarkId}/tasks/{taskId}/rows', async ({ params, query, response }) => {
    const path = query.get('path');
    const file = (hasPublishedBenchmark(params.benchmarkId) ? taskOf(params.benchmarkId, params.taskId)?.files : undefined)?.find(candidate => candidate.path === path);
    if (!file?.table) {
      return response(404).json({ message: `no file "${path}" read as a table in ${params.taskId} of ${params.benchmarkId}` });
    }
    if (file.withheld) {
      return response(403).json({ message: `${file.path} is not published`, reason: file.withheld });
    }
    const { offset, limit } = pageRangeOf(query, '/benchmarks/{benchmarkId}/tasks/{taskId}/rows');
    return response(200).json(await tableRowsOf(benchmarkOf(params.benchmarkId).record, file.table, rowConditionsOf(query), offset, limit));
  }),

  http.get('/benchmarks/{benchmarkId}/tasks/{taskId}/runs', async ({ params, query, request, response }) => {
    const task = hasPublishedBenchmark(params.benchmarkId) ? taskOf(params.benchmarkId, params.taskId) : undefined;
    if (!task) {
      return response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
    }
    const combination = query.get('combination');
    if (combination !== null && !publishedEntrantOf(params.benchmarkId, combination)) {
      return response(404).json({ message: `no published combination ${combination} in ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    const combinations = publishedTaskRuns(params.benchmarkId, taskRunsOf(params.benchmarkId, task.id, locale))
      .filter(candidate => combination === null || combinationKey(candidate.model.id, candidate.harness.id) === combination);
    await delay(80);
    return response(200).json({
      task: taskSummaryOf(params.benchmarkId, task, combinations.flatMap(candidate => candidate.runs)), runsPerTask: benchmarkOf(params.benchmarkId).record.runsPerTask,
      combinations: keepingOutcome(combinations, query.get('outcome')),
    }, writtenIn(locale));
  }),

  http.get('/benchmarks/{benchmarkId}/tasks/{taskId}/comparison', async ({ params, query, request, response }) => {
    const task = hasPublishedBenchmark(params.benchmarkId) ? taskOf(params.benchmarkId, params.taskId) : undefined;
    if (!task) {
      return response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    const comparison = await publishedTaskComparisonOf(params.benchmarkId, task, query.getAll('runs'), locale);
    return comparison ? response(200).json(comparison, writtenIn(locale)) : response(404).json({ message: `not every run compared is a published run of ${task.id}` });
  }),

  http.get('/runs/{runId}', async ({ params, request, response }) => {
    const locale = localeOf(request);
    const detail = publishesRun(params.runId) ? await runDetailOf(params.runId, locale) : undefined;
    await delay(100);
    return detail ? response(200).json(detail, writtenIn(locale)) : response(404).json({ message: `no published run ${params.runId}` });
  }),

  http.get('/runs/{runId}/trajectory', async ({ params, response }) => {
    const trajectory = publishesRun(params.runId) ? await trajectoryOf(params.runId) : undefined;
    await delay(140);
    return trajectory ? response(200).json(trajectory) : response(404).json({ message: `no published run ${params.runId}` });
  }),

  http.get('/runs/{runId}/trajectory/steps', async ({ params, query, response }) => {
    const trajectory = publishesRun(params.runId) ? await trajectoryOf(params.runId) : undefined;
    if (!trajectory) {
      return response(404).json({ message: `no published run ${params.runId}` });
    }
    const { steps, ...header } = trajectory;
    await delay(80);
    return response(200).json({ ...header, ...pageOf(steps, query, '/runs/{runId}/trajectory/steps') });
  }),

  http.get('/runs/{runId}/trace', async ({ params, response }) => {
    const trajectory = publishesRun(params.runId) ? await trajectoryOf(params.runId) : undefined;
    await delay(120);
    return trajectory ? response(200).json(traceOf(trajectory)) : response(404).json({ message: `no published run ${params.runId}` });
  }),

  http.get('/models/{modelId}', ({ params, request, response }) => {
    const locale = localeOf(request);
    const profile = modelProfile(params.modelId, locale);
    return profile ? response(200).json(profile, writtenIn(locale)) : response(404).json({ message: `no published model ${params.modelId}` });
  }),
];

/** Every operation the spec declares, answering 502 with the records' page when records kept on Hugging Face cannot be read. */
export const handlers = [answeringUnreachableRecords([...publicHandlers, ...workspaceHandlers, ...reportHandlers, ...consoleHandlers])];
