import { delay } from 'msw';
import { queryDefaultOf } from '../api/constraints';
import type { ConsoleRunDetail, TaskOrder, TrafficRequestGroup, ValidationRun } from '../api/types';
import { benchmarkOf, hasBenchmark, hasPublishedBenchmark } from './benchmarks';
import { taskComparisonOf } from './comparison';
import { collectionModelsOf, collectionsOf, hasCollection, matrixOf } from './consoleCollections';
import { harnessIdsOf, modelDetailOf, modelResultsOver, modelTasksOf, ranOn } from './consoleModels';
import { consoleRunOf, filteredRunsOf, matchesEventSearch, runEventRowOf, runEventsOf, runRowOf } from './consoleRuns';
import {
  checkResultsOf, consoleEntriesOf, consoleTaskOf, filteredTasksOf, lineageOf, namedTaskOf, referenceFilesOf, revisionComparisonOf, revisionPatchOf, revisionsOf,
  tagCountsOf, taskEntrantRunsOf, taskGradingOf, taskRowOf,
} from './consoleTasks';
import { filteredTrialsOf, huntById, huntOf, huntTrialOf, reviewTrial, runHuntFindingsOf } from './hunts';
import { changeHuntMerge } from './huntMerges';
import { huntGraphOf, huntMappingOf, measurementsOf } from './huntEvidence';
import { combinationScopeOf, http, localeOf, pageOf, pageRangeOf, writtenIn } from './protocol';
import { benchmarksPublishingModel, publishesRun } from './published';
import { openedIndexes, readRunFile } from './records';
import { contentProblemOf, createDraft, discardDraft, draftOf, makeCurrent, releaseById, releaseDetailOf, releaseExampleOf, releaseSummaryOf, releasesOf, restoreRelease, stillMatches, updateDraft } from './releases';
import { mayEdit, refusalFor } from './members';
import { replayOf } from './replays';
import { releaseOverview } from './workspace';
import { consoleBenchmarkOf, overviewOf, rankingIn, unknownScopeMessage } from './results';
import { constructionListOf, constructionTallyOf, withExpectations } from './construction';
import { constructionMonitorHandlers } from './constructionMonitor';
import { taskFileOf } from './taskFiles';
import { rowConditionsOf, tableRowsOf } from './tables';
import { traceOf, trajectoryOf } from './trajectories';
import { SIGN_IN_REQUIRED, sessionUserOf } from './session';

/** A server may attach recorded requests without replacing the run or its publication checks. */
export function consoleRunHandler(readTraffic?: (run: Omit<ConsoleRunDetail, 'published'>, request: Request) => Promise<TrafficRequestGroup[] | undefined>) {
  return http.get('/console/runs/{runId}', async ({ cookies, params, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const locale = localeOf(request);
    const run = await consoleRunOf(params.runId, locale);
    await delay(100);
    if (!run) {
      return response(404).json({ message: `no run ${params.runId}` });
    }
    const trafficSamples = await readTraffic?.(run, request) ?? run.trafficSamples;
    return response(200).json({ ...run, trafficSamples, published: publishesRun(params.runId) }, writtenIn(locale));
  });
}

/** Read validations separately when the server provides a version history outside the task file. */
export function consoleTaskResultsHandler(readValidations?: (benchmarkId: string, taskId: string, request: Request) => Promise<Response | undefined>) {
  return http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/results', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    if (!task) {
      return response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
    }
    const scope = combinationScopeOf(query);
    if (rankingIn(params.benchmarkId, scope).length === 0) {
      return response(404).json({ message: unknownScopeMessage(params.benchmarkId, scope) });
    }
    const locale = localeOf(request);
    const validation = await readValidations?.(params.benchmarkId, task.id, request);
    if (validation && !validation.ok) {
      return response(503).json({ message: 'validation records unavailable' });
    }
    const results = taskEntrantRunsOf(params.benchmarkId, task, scope, locale);
    await delay(80);
    return response(200).json(validation ? { ...results, validations: await validation.json() as ValidationRun[] } : results, writtenIn(locale));
  });
}

/** The console's operations on the benchmarks and their releases: only a signed-in session, and editors to change a release. */
export const consoleHandlers = [
  http.get('/console/benchmarks',({ cookies, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const locale = localeOf(request);
    return response(200).json(openedIndexes().catalog.benchmarks.map(benchmarkId => consoleBenchmarkOf(benchmarkId, locale)), writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}', ({ cookies, params, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    return response(200).json(consoleBenchmarkOf(params.benchmarkId, locale), writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/overview', async ({ cookies, params, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    await delay(120);
    return response(200).json(overviewOf(params.benchmarkId, locale), writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    const filter = { q: (query.get('q') ?? '').trim(), tag: query.get('tag') ?? '', spread: query.get('spread') ?? undefined, order: query.get('order') ?? queryDefaultOf<TaskOrder>('/console/benchmarks/{benchmarkId}/tasks', 'order') };
    const page = pageOf(filteredTasksOf(params.benchmarkId, filter), query, '/console/benchmarks/{benchmarkId}/tasks');
    await delay(100);
    return response(200).json({ ...page, items: page.items.map(task => taskRowOf(params.benchmarkId, task, locale)), tags: tagCountsOf(params.benchmarkId) }, writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    if (!task) {
      return response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
    }
    const scope = combinationScopeOf(query);
    if (rankingIn(params.benchmarkId, scope).length === 0) {
      return response(404).json({ message: unknownScopeMessage(params.benchmarkId, scope) });
    }
    const locale = localeOf(request);
    await delay(80);
    return response(200).json(consoleTaskOf(params.benchmarkId, task, scope, locale), writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/construction', ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    return response(200).json(constructionListOf(benchmarkOf(params.benchmarkId).tasks));
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/construction', ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    if (!task) {
      return response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
    }
    const { construction } = task;
    const record = construction && 'groups' in construction
      ? { construction: withExpectations(construction), tally: constructionTallyOf(construction) } : { construction };
    return response(200).json({ task: { id: task.id, title: task.title }, ...record });
  }),

  ...constructionMonitorHandlers,

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/grading', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    return task ? response(200).json(await taskGradingOf(params.benchmarkId, task)) : response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/reference', async ({ cookies, params, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const locale = localeOf(request);
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    return task
      ? response(200).json(await referenceFilesOf(params.benchmarkId, task, locale), writtenIn(locale))
      : response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
  }),

  consoleTaskResultsHandler(),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/comparison', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    if (!task) {
      return response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    const comparison = await taskComparisonOf(params.benchmarkId, task, query.getAll('runs'), locale);
    return comparison ? response(200).json(comparison, writtenIn(locale)) : response(404).json({ message: `not every run compared is a run of ${task.id}` });
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/check-results', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    if (!task) {
      return response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
    }
    const scope = combinationScopeOf(query);
    if (rankingIn(params.benchmarkId, scope).length === 0) {
      return response(404).json({ message: unknownScopeMessage(params.benchmarkId, scope) });
    }
    const locale = localeOf(request);
    await delay(80);
    return response(200).json(checkResultsOf(params.benchmarkId, task, scope, locale), writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/validation-runs', ({ cookies, params, query, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    if (!task) {
      return response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
    }
    const version = query.get('currentVersion');
    return response(200).json(version ? task.validations.filter(run => run.version === version) : task.validations);
  }),

  http.get('/display/evaluations/{evaluationId}/result', ({ cookies, params, response }) => (
    sessionUserOf(cookies)
      ? response(404).json({ message: `No recorded evaluation ${params.evaluationId}` })
      : response(401).json(SIGN_IN_REQUIRED)
  )),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/revisions', ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    return task ? response(200).json(revisionsOf(params.benchmarkId, task)) : response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/lineage', ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    return task ? response(200).json(lineageOf(params.benchmarkId, task)) : response(404).json({ message: `no task ${params.taskId} in ${params.benchmarkId}` });
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/revisions/{version}/comparison', ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    const locale = localeOf(request);
    const comparison = task && revisionComparisonOf(params.benchmarkId, task, params.version, combinationScopeOf(query), locale);
    return comparison ? response(200).json(comparison, writtenIn(locale)) : response(404).json({ message: `no parent of ${params.taskId}/${params.version} in ${params.benchmarkId}` });
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/revisions/{version}/patch', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    const patch = task && await revisionPatchOf(params.benchmarkId, task, params.version);
    return patch ? response(200).json(patch) : response(404).json({ message: `no patch for ${params.taskId}/${params.version} in ${params.benchmarkId}` });
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/files', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const locale = localeOf(request);
    const directory = query.get('dir') ?? '';
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    const entries = task && consoleEntriesOf(params.benchmarkId, task, directory, locale);
    if (!entries) {
      return response(404).json({ message: `no directory "${directory}" in ${params.taskId} of ${params.benchmarkId}` });
    }
    await delay(60);
    return response(200).json(pageOf(entries, query, '/console/benchmarks/{benchmarkId}/tasks/{taskId}/files'), writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/models', async ({ cookies, params, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    await delay(80);
    return response(200).json(modelResultsOver(params.benchmarkId, benchmarkOf(params.benchmarkId).runs, locale), writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/models/{modelId}', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasBenchmark(params.benchmarkId) || !ranOn(params.benchmarkId, params.modelId)) {
      return response(404).json({ message: `no model ${params.modelId} on ${params.benchmarkId}` });
    }
    const tag = query.get('tag') ?? '';
    if (tag && !hasCollection(params.benchmarkId, tag)) {
      return response(404).json({ message: `no collection ${tag} in ${params.benchmarkId}` });
    }
    const task = query.get('task') ?? '';
    if (task && !namedTaskOf(params.benchmarkId, task)) {
      return response(404).json({ message: `no task ${task} in ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    await delay(80);
    return response(200).json({ ...modelDetailOf(params.benchmarkId, params.modelId, { tag, task }, locale), published: benchmarksPublishingModel(params.modelId).length > 0 }, writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/models/{modelId}/tasks', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const harness = query.get('harness') ?? '';
    if (!hasBenchmark(params.benchmarkId) || !ranOn(params.benchmarkId, params.modelId) || (harness && !harnessIdsOf(params.benchmarkId, params.modelId).includes(harness))) {
      return response(404).json({ message: `no model ${params.modelId}${harness ? ` in harness ${harness}` : ''} on ${params.benchmarkId}` });
    }
    const tag = query.get('tag') ?? '';
    if (tag && !hasCollection(params.benchmarkId, tag)) {
      return response(404).json({ message: `no collection ${tag} in ${params.benchmarkId}` });
    }
    const task = query.get('task') ?? '';
    if (task && !namedTaskOf(params.benchmarkId, task)) {
      return response(404).json({ message: `no task ${task} in ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    const filter = { harness, tag, task, q: (query.get('q') ?? '').trim(), spread: query.get('spread') ?? undefined, order: query.get('order') ?? queryDefaultOf<TaskOrder>('/console/benchmarks/{benchmarkId}/models/{modelId}/tasks', 'order') };
    const { rows, totals } = modelTasksOf(params.benchmarkId, params.modelId, filter, locale);
    await delay(100);
    return response(200).json({ ...pageOf(rows, query, '/console/benchmarks/{benchmarkId}/models/{modelId}/tasks'), totals }, writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/collections', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    await delay(80);
    return response(200).json(collectionsOf(params.benchmarkId));
  }),

  http.get('/console/benchmarks/{benchmarkId}/collections/{tag}/models', async ({ cookies, params, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasCollection(params.benchmarkId, params.tag)) {
      return response(404).json({ message: `no collection ${params.tag} in ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    await delay(80);
    return response(200).json(collectionModelsOf(params.benchmarkId, params.tag, locale), writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/collections/{tag}/matrix', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasCollection(params.benchmarkId, params.tag)) {
      return response(404).json({ message: `no collection ${params.tag} in ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    const { models, rows } = matrixOf(params.benchmarkId, params.tag, query.get('order') ?? queryDefaultOf<TaskOrder>('/console/benchmarks/{benchmarkId}/collections/{tag}/matrix', 'order'), locale);
    await delay(100);
    return response(200).json({ ...pageOf(rows, query, '/console/benchmarks/{benchmarkId}/collections/{tag}/matrix'), models }, writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/hunts', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    await delay(100);
    return response(200).json(benchmarkOf(params.benchmarkId).hunts.map(hunt => huntOf(params.benchmarkId, hunt)).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)));
  }),

  http.get('/console/benchmarks/{benchmarkId}/hunts/{huntId}/measurements', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const hunt = hasBenchmark(params.benchmarkId) ? huntById(params.benchmarkId, params.huntId) : undefined;
    if (!hunt) {
      return response(404).json({ message: 'No such analysis.' });
    }
    return response(200).json(measurementsOf(params.benchmarkId, hunt));
  }),

  http.get('/console/benchmarks/{benchmarkId}/hunts/{huntId}/graph', async ({ cookies, params, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const hunt = hasBenchmark(params.benchmarkId) ? huntById(params.benchmarkId, params.huntId) : undefined;
    if (!hunt) {
      return response(404).json({ message: 'No such analysis.' });
    }
    const locale = localeOf(request);
    return response(200).json(await huntGraphOf(params.benchmarkId, hunt, locale), writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/hunts/{huntId}/mapping/{runId}', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const hunt = hasBenchmark(params.benchmarkId) ? huntById(params.benchmarkId, params.huntId) : undefined;
    const mapping = hunt && await huntMappingOf(params.benchmarkId, hunt, params.runId);
    if (!mapping) {
      return response(404).json({ message: 'No mapping for this analysis and run.' });
    }
    return response(200).json(mapping);
  }),

  http.get('/console/benchmarks/{benchmarkId}/hunts/{huntId}/trials', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const hunt = hasBenchmark(params.benchmarkId) ? huntById(params.benchmarkId, params.huntId) : undefined;
    const facet = query.get('facet') ?? '';
    if (!hunt || (facet && !hunt.facets.some(candidate => candidate.id === facet))) {
      return response(404).json({ message: `no hunt ${params.huntId}${facet ? ` with facet ${facet}` : ''} on ${params.benchmarkId}` });
    }
    const locale = localeOf(request);
    await delay(100);
    const trials = filteredTrialsOf(params.benchmarkId, hunt, {
      facet, verdict: query.get('verdict') ?? undefined, source: query.get('source') ?? undefined,
      q: query.get('q') ?? undefined, probe: query.get('probe') ?? undefined, runId: query.get('runId') ?? undefined,
    });
    const { offset, limit } = pageRangeOf(query, '/console/benchmarks/{benchmarkId}/hunts/{huntId}/trials');
    const items = trials.slice(offset, offset + limit).map(trial => huntTrialOf(params.benchmarkId, trial, locale));
    return response(200).json({ items, total: trials.length, nextRunId: trials[offset + limit]?.runId }, writtenIn(locale));
  }),

  http.put('/console/benchmarks/{benchmarkId}/hunts/{huntId}/trials/{runId}', async ({ cookies, params, request, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const input = await request.json();
    await delay(150);
    const hunt = hasBenchmark(params.benchmarkId) ? huntById(params.benchmarkId, params.huntId) : undefined;
    const trial = hunt?.trials.find(candidate => candidate.runId === params.runId);
    if (!hunt || !trial) {
      return response(404).json({ message: 'The trial is not part of this analysis.' });
    }
    const status = reviewTrial(hunt, trial, input, user.account);
    if (status === 'conflict') {
      return response(409).json({ message: 'The trial or its definitions have changed.' });
    }
    if (status === 'invalid') {
      return response(422).json({ message: 'Check the verdict, facets, reason and evidence steps.' });
    }
    const locale = localeOf(request);
    return response(200).json(huntTrialOf(params.benchmarkId, trial, locale), writtenIn(locale));
  }),

  http.post('/console/benchmarks/{benchmarkId}/hunts/{huntId}/merges', async ({ cookies, params, request, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const input = await request.json();
    await delay(150);
    const hunt = hasBenchmark(params.benchmarkId) ? huntById(params.benchmarkId, params.huntId) : undefined;
    if (!hunt) {
      return response(404).json({ message: 'No such analysis.' });
    }
    const result = changeHuntMerge(hunt, input, user.account);
    if (result === 'invalid') {
      return response(422).json({ message: 'Select two different categories and give a reason.' });
    }
    if (result === 'conflict') {
      return response(409).json({ message: 'The proposal or its affected runs have changed.' });
    }
    return response(200).json(result);
  }),

  http.get('/console/runs/{runId}/hunts', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const findings = await runHuntFindingsOf(params.runId);
    await delay(80);
    return findings ? response(200).json(findings) : response(404).json({ message: `no run ${params.runId}` });
  }),

  http.get('/console/releases',async ({ cookies, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    await delay(80);
    return response(200).json(releaseOverview());
  }),

  http.get('/console/releases/{releaseId}', ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const release = releaseById(params.releaseId);
    return release ? response(200).json(releaseDetailOf(release)) : response(404).json({ message: `no release ${params.releaseId}` });
  }),

  http.put('/console/releases/{releaseId}', async ({ cookies, params, request, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const release = releaseById(params.releaseId);
    if (!release) {
      return response(404).json({ message: `no release ${params.releaseId}` });
    }
    if (release.status !== 'draft') {
      return response(409).json({ message: `release ${release.id} is ${release.status}; only a draft changes` });
    }
    const { content, savedAt } = await request.json();
    await delay(160);
    if (release !== draftOf(release.benchmarkId) || savedAt !== release.updatedAt) {
      return response(409).json({ message: 'The draft has changed.' });
    }
    const problem = contentProblemOf(release.benchmarkId, content);
    if (problem) {
      return response(422).json({ message: problem });
    }
    return response(200).json(releaseDetailOf(updateDraft(release, content, user.account)));
  }),

  http.delete('/console/releases/{releaseId}', async ({ cookies, params, query, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const release = releaseById(params.releaseId);
    if (!release) {
      return response(404).json({ message: `no release ${params.releaseId}` });
    }
    if (release.status !== 'draft' || query.get('savedAt') !== release.updatedAt) {
      return response(409).json({ message: 'Only the confirmed draft can be discarded.' });
    }
    discardDraft(release);
    await delay(120);
    return response(200).json(releasesOf(release.benchmarkId).map(releaseSummaryOf));
  }),

  http.post('/console/releases/{releaseId}/publish', async ({ cookies, params, request, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const release = releaseById(params.releaseId);
    if (!release) {
      return response(404).json({ message: `no release ${params.releaseId}` });
    }
    if (release.status !== 'draft') {
      return response(409).json({ message: `release ${release.id} is ${release.status}; only a draft is published` });
    }
    const input = await request.json();
    await delay(240);
    if (release !== draftOf(release.benchmarkId) || !stillMatches(release, input)) {
      return response(409).json({ message: 'The draft or live version has changed.' });
    }
    const problem = contentProblemOf(release.benchmarkId, release.content);
    if (problem || !input.note.trim()) {
      return response(422).json({ message: problem ?? 'Add a release note.' });
    }
    return response(200).json(releaseDetailOf(makeCurrent(release, input.note.trim(), user.account)));
  }),

  http.post('/console/releases/{releaseId}/restore', async ({ cookies, params, request, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const release = releaseById(params.releaseId);
    if (!release) {
      return response(404).json({ message: `no release ${params.releaseId}` });
    }
    if (release.status !== 'superseded') {
      return response(409).json({ message: `release ${release.id} is ${release.status}; only a superseded release is restored` });
    }
    const input = await request.json();
    await delay(240);
    if (!stillMatches(release, input)) {
      return response(409).json({ message: 'The publication target has changed.' });
    }
    const problem = contentProblemOf(release.benchmarkId, release.content);
    if (problem || !input.note.trim()) {
      return response(422).json({ message: problem ?? 'Add a release note.' });
    }
    return response(200).json(releaseDetailOf(restoreRelease(release, input.note.trim(), user.account)));
  }),

  http.get('/console/benchmarks/{benchmarkId}/releases/example', ({ cookies, params, query, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const id = query.get('run') ?? '';
    const run = openedIndexes().runs.get(id);
    if (!run || !hasPublishedBenchmark(params.benchmarkId)) {
      return response(404).json({ message: 'No such run.' });
    }
    return run.benchmarkId === params.benchmarkId
      ? response(200).json(releaseExampleOf(id))
      : response(422).json({ message: 'This run belongs to another benchmark.' });
  }),

  http.get('/console/benchmarks/{benchmarkId}/releases', ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    return hasPublishedBenchmark(params.benchmarkId)
      ? response(200).json(releasesOf(params.benchmarkId).map(releaseSummaryOf))
      : response(404).json({ message: `no benchmark ${params.benchmarkId}` });
  }),

  http.post('/console/benchmarks/{benchmarkId}/releases', async ({ cookies, params, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    if (!hasPublishedBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const existing = draftOf(params.benchmarkId);
    if (existing) {
      return response(409).json({ message: `${params.benchmarkId} already has draft ${existing.id}` });
    }
    await delay(160);
    return response(200).json(releaseDetailOf(createDraft(params.benchmarkId, user.account)));
  }),

  http.get('/console/benchmarks/{benchmarkId}/runs', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!hasBenchmark(params.benchmarkId)) {
      return response(404).json({ message: `no benchmark ${params.benchmarkId}` });
    }
    const task = query.get('task') ?? '';
    if (task && !namedTaskOf(params.benchmarkId, task)) {
      return response(404).json({ message: `no task ${task} in ${params.benchmarkId}` });
    }
    const scope = combinationScopeOf(query);
    if (rankingIn(params.benchmarkId, scope).length === 0) {
      return response(404).json({ message: unknownScopeMessage(params.benchmarkId, scope) });
    }
    const locale = localeOf(request);
    const filter = {
      q: (query.get('q') ?? '').trim(), task, ...scope, tag: query.get('tag') ?? undefined, countedOnly: query.get('countedOnly') === 'true',
      outcome: query.get('outcome') ?? undefined, review: query.get('review') ?? undefined,
    };
    const page = pageOf(filteredRunsOf(params.benchmarkId, filter), query, '/console/benchmarks/{benchmarkId}/runs');
    await delay(100);
    return response(200).json({ ...page, items: page.items.map(fact => runRowOf(params.benchmarkId, fact, locale)) }, writtenIn(locale));
  }),

  consoleRunHandler(),

  http.get('/console/runs/{runId}/grading-evidence', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const located = openedIndexes().runs.get(params.runId);
    const evidence = located?.gradingEvidence ? await located.gradingEvidence()
      : located && (await readRunFile(benchmarkOf(located.benchmarkId).record, params.runId)).gradingEvidence;
    return evidence ? response(200).json(evidence) : response(404).json({ message: `no grading evidence for ${params.runId}` });
  }),

  http.get('/console/runs/{runId}/trajectory', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const trajectory = await trajectoryOf(params.runId);
    await delay(120);
    return trajectory ? response(200).json(trajectory) : response(404).json({ message: `no run ${params.runId}` });
  }),

  http.get('/console/runs/{runId}/replay', async ({ cookies, params, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const locale = localeOf(request);
    const replay = await replayOf(params.runId, locale);
    await delay(120);
    return replay ? response(200).json(replay, writtenIn(locale)) : response(404).json({ message: `no replay of run ${params.runId}` });
  }),

  http.get('/console/runs/{runId}/trajectory/steps', async ({ cookies, params, query, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const trajectory = await trajectoryOf(params.runId);
    if (!trajectory) {
      return response(404).json({ message: `no run ${params.runId}` });
    }
    const { steps, ...header } = trajectory;
    await delay(80);
    return response(200).json({ ...header, ...pageOf(steps, query, '/console/runs/{runId}/trajectory/steps') });
  }),

  http.get('/console/runs/{runId}/trace', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const trajectory = await trajectoryOf(params.runId);
    await delay(120);
    return trajectory ? response(200).json(traceOf(trajectory)) : response(404).json({ message: `no run ${params.runId}` });
  }),

  http.get('/console/runs/{runId}/events', async ({ cookies, params, query, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const trajectory = await trajectoryOf(params.runId);
    if (!trajectory) {
      return response(404).json({ message: `no run ${params.runId}` });
    }
    const kind = query.get('kind');
    const q = (query.get('q') ?? '').trim();
    const page = pageOf(runEventsOf(trajectory).filter(event => matchesEventSearch(event, kind, q)), query, '/console/runs/{runId}/events');
    await delay(60);
    return response(200).json({ ...page, items: page.items.map(runEventRowOf) });
  }),

  http.get('/console/runs/{runId}/events/{index}', async ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const trajectory = await trajectoryOf(params.runId);
    if (!trajectory) {
      return response(404).json({ message: `no run ${params.runId}` });
    }
    const event = runEventsOf(trajectory).find(candidate => candidate.index === Number(params.index));
    await delay(40);
    return event ? response(200).json(event) : response(404).json({ message: `run ${params.runId} has no event ${params.index}` });
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/file', async ({ cookies, params, query, request, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const locale = localeOf(request);
    const path = query.get('path');
    const task = namedTaskOf(params.benchmarkId, params.taskId);
    const file = task?.files.find(candidate => candidate.path === path);
    if (!task || !file) {
      return response(404).json({ message: `no file "${path}" in ${params.taskId} of ${params.benchmarkId}` });
    }
    const whole = await taskFileOf(params.benchmarkId, task, file, locale);
    await delay(60);
    return response(200).json(whole, writtenIn(locale));
  }),

  http.get('/console/benchmarks/{benchmarkId}/tasks/{taskId}/rows', async ({ cookies, params, query, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const path = query.get('path');
    const table = namedTaskOf(params.benchmarkId, params.taskId)?.files.find(candidate => candidate.path === path)?.table;
    if (!table) {
      return response(404).json({ message: `no file "${path}" read as a table in ${params.taskId} of ${params.benchmarkId}` });
    }
    const { offset, limit } = pageRangeOf(query, '/console/benchmarks/{benchmarkId}/tasks/{taskId}/rows');
    return response(200).json(await tableRowsOf(benchmarkOf(params.benchmarkId).record, table, rowConditionsOf(query), offset, limit));
  }),
];
