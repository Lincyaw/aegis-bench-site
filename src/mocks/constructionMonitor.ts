import { defaultPageSizeOf, queryDefaultOf } from '../api/constraints';
import { http } from './protocol';
import { openedIndexes } from './records';
import { SIGN_IN_REQUIRED, sessionUserOf } from './session';

const ROOT = '/console/benchmarks/{benchmarkId}';
const TASK = `${ROOT}/tasks/{taskId}/construction/live`;
const ATTEMPT = `${TASK}/{constructionId}/agent/{attemptId}`;
const LOGS = `${ATTEMPT}/logs`;
const RECENT = `${ATTEMPT}/recent`;
const NOT_RECORDED = { message: 'No matching construction record' };

export function constructionMonitorOf(benchmarkId: string) {
  const monitor = openedIndexes().benchmarks.find(item => item.record.id === benchmarkId)?.monitor;
  return monitor === 'live' ? undefined : monitor;
}

/** Before assignment the construction id stands in for the task id. */
export function recordedConstructions(benchmarkId: string, taskId: string) {
  const monitor = constructionMonitorOf(benchmarkId);
  return monitor?.board.runs.filter(entry => (entry.taskId ?? entry.id) === taskId)
    .map(entry => monitor.details[entry.id]).toSorted((a, b) => b.run.startedAt.localeCompare(a.run.startedAt)) ?? [];
}

export function recordedConstruction({ benchmarkId, taskId, constructionId }: { benchmarkId: string; taskId: string; constructionId: string }) {
  return recordedConstructions(benchmarkId, taskId).find(({ run }) => run.id === constructionId);
}

/** Serve each page from the same observation. A recording cannot receive further events. */
export const constructionMonitorHandlers = [
  http.get(`${ROOT}/construction/live`, ({ cookies, params, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const monitor = constructionMonitorOf(params.benchmarkId);
    return monitor ? response(200).json(monitor.board) : response(404).json(NOT_RECORDED);
  }),

  http.get(TASK, ({ cookies, params, query, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const { benchmarkId, taskId } = params;
    const records = recordedConstructions(benchmarkId, taskId);
    const selected = query.get('constructionId');
    const record = selected ? records.find(({ run }) => run.id === selected) : records[0];
    if (!record && (selected || !constructionMonitorOf(benchmarkId)?.board.tasks.includes(taskId))) {
      return response(404).json(NOT_RECORDED);
    }
    const constructions = records.map(({ run: { id, startedAt } }) => ({ id, startedAt }));
    return response(200).json({ taskId, construction: record?.run, constructions });
  }),

  http.get(`${TASK}/{constructionId}/output`, ({ cookies, params, query, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const record = recordedConstruction(params);
    if (!record) {
      return response(404).json(NOT_RECORDED);
    }
    const evaluation = query.get('evaluation');
    return response(200).json(record.output.filter(line => !evaluation || line.evaluation === evaluation));
  }),

  http.get(LOGS, ({ cookies, params, query, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const log = recordedConstruction(params)?.logs[params.attemptId];
    if (!log) {
      return response(404).json(NOT_RECORDED);
    }
    const after = Number(query.get('after') ?? queryDefaultOf<number>(LOGS, 'after'));
    const limit = Number(query.get('limit') ?? defaultPageSizeOf(LOGS));
    const events = log.events.filter(event => event.index > after).slice(0, limit);
    return response(200).json({ events, next: events.at(-1)?.index ?? after, active: false, submission: log.submission });
  }),

  http.get(RECENT, ({ cookies, params, query, response }) => {
    if (!sessionUserOf(cookies)) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const log = recordedConstruction(params)?.logs[params.attemptId];
    if (!log) {
      return response(404).json(NOT_RECORDED);
    }
    const after = Number(query.get('after') ?? queryDefaultOf<number>(RECENT, 'after'));
    const events = log.events.filter(event => event.index > after).slice(-defaultPageSizeOf(LOGS));
    return response(200).json({ attemptId: params.attemptId, events, next: events.at(-1)?.index ?? after, active: false });
  }),
];
