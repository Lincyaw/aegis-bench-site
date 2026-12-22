import { consoleTaskOrderValues, consoleTaskSpreadValues } from '../api/schema';
import type { CombinationScope, ConsoleTaskQuery, ConstructionLiveRun, TaskOrder } from '../api/types';
import { parseChoice, parseIndex, parseOffset, pathWithSearch, searchOf, type AddressTable } from './address';
import { EMPTY_COMPARISON, parseComparisonView, type ComparisonView } from './comparison';
import { benchmarkSectionPath, parseCombinationScope } from './console';
import { TABLE_READING_PARAMS, parseTableReading, type TableReadingView } from './tables';

/** Tasks per page of the console's task list. */
export const TASK_LIST_PAGE_SIZE = 20;

export const TASK_ORDER_DEFAULT: TaskOrder = 'hardest';

/** Every parameter the task list keeps in its address, with the value the address leaves unsaid. */
export const TASK_QUERY_PARAMS: AddressTable<ConsoleTaskQuery> = { q: '', tag: undefined, spread: undefined, order: TASK_ORDER_DEFAULT, offset: 0 };

/** How a list of tasks is arranged and which page it shows, where every list of tasks names them the same way. */
export function parseTaskListing(params: URLSearchParams, pageSize: number): Pick<ConsoleTaskQuery, 'spread' | 'order' | 'offset'> {
  return {
    spread: parseChoice(params, 'spread', consoleTaskSpreadValues), order: parseChoice(params, 'order', consoleTaskOrderValues) ?? TASK_ORDER_DEFAULT,
    offset: parseOffset(params, pageSize),
  };
}

/** The list's state from its address; a value outside its set fails the page rather than showing nothing. */
export function parseTaskQuery(params: URLSearchParams): ConsoleTaskQuery {
  return { q: params.get('q') ?? TASK_QUERY_PARAMS.q, tag: params.get('tag') ?? undefined, ...parseTaskListing(params, TASK_LIST_PAGE_SIZE) };
}

export function consoleTasksPath(benchmarkId: string): string {
  return benchmarkSectionPath(benchmarkId, 'tasks');
}

export const CONSTRUCTION_GROUP_PARAM = 'traffic';
export const CONSTRUCTION_RUN_PARAM = 'construction';
export const CONSTRUCTION_ATTEMPT_PARAM = 'agent';
export const CONSTRUCTION_EVENT_PARAM = 'event';
export const CONSTRUCTION_TRAJECTORY_PARAM = 'trajectory';
const CONSTRUCTION_CHECKS_PARAM = 'checks';
const CONSTRUCTION_EVIDENCE_PARAM = 'evidence';

export type ConstructionEvidence =
  | { kind: 'agent'; attemptId: string; index: number; invocation?: number }
  | { kind: 'checks'; round: number };

export type ConstructionSideDetail = 'trajectory' | 'checks' | 'output' | ConstructionEvidence;

/** The trajectory picker and its heading must describe the same attempt, even if a later round has begun. */
export function constructionTrajectory(run: ConstructionLiveRun, params: URLSearchParams) {
  const attempts = run.agentAttempts.toSorted((a, b) => a.startedAt.localeCompare(b.startedAt));
  const requested = params.get(CONSTRUCTION_ATTEMPT_PARAM);
  const selected = attempts.find(attempt => attempt.id === requested)
    ?? attempts.findLast(attempt => attempt.active) ?? attempts.at(-1);
  return { attempts, requested, selected };
}

export function constructionDetailRound(run: ConstructionLiveRun, params: URLSearchParams, detail?: ConstructionSideDetail) {
  if (typeof detail === 'object') {
    return detail.kind === 'checks' ? detail.round : run.agentAttempts.find(attempt => attempt.id === detail.attemptId)?.round;
  }
  return detail === 'trajectory' ? constructionTrajectory(run, params).selected?.round : run.round;
}

/** Identifies the activity row even when its tool invocation is outside the recent events. */
export function constructionEvidenceKey(evidence: ConstructionEvidence): string {
  return evidence.kind === 'checks' ? `checks:${evidence.round}` : `agent:${evidence.index}:${evidence.attemptId}`;
}

export function parseConstructionSideDetail(params: URLSearchParams): ConstructionSideDetail | undefined {
  if (params.has('output')) {
    return 'output';
  }
  const evidence = params.get(CONSTRUCTION_EVIDENCE_PARAM);
  if (evidence !== null) {
    const check = /^checks:(\d+)$/u.exec(evidence);
    const round = Number(check?.[1]);
    if (Number.isSafeInteger(round)) {
      return { kind: 'checks', round };
    }
    const agent = /^agent:([1-9]\d*):([1-9]\d*)?:(.+)$/u.exec(evidence);
    const index = Number(agent?.[1]);
    const invocation = agent?.[2] === undefined ? undefined : Number(agent[2]);
    if (!agent?.[3] || !Number.isSafeInteger(index) || (invocation !== undefined && !Number.isSafeInteger(invocation))) {
      throw new Error(`no construction evidence ${evidence}`);
    }
    return { kind: 'agent', index, invocation, attemptId: agent[3] };
  }
  if (params.has(CONSTRUCTION_CHECKS_PARAM)) {
    return 'checks';
  }
  return params.has(CONSTRUCTION_TRAJECTORY_PARAM) || params.has(CONSTRUCTION_EVENT_PARAM) || params.has(CONSTRUCTION_ATTEMPT_PARAM)
    ? 'trajectory' : undefined;
}

export function constructionSideSearch(params: URLSearchParams, runId: string, detail: ConstructionSideDetail | undefined): URLSearchParams {
  const next = new URLSearchParams(params);
  next.set(CONSTRUCTION_RUN_PARAM, runId);
  next.delete('output');
  if (detail !== 'trajectory' || params.get(CONSTRUCTION_RUN_PARAM) !== runId) {
    next.delete('evaluation');
  }
  next.delete(CONSTRUCTION_ATTEMPT_PARAM);
  next.delete(CONSTRUCTION_EVENT_PARAM);
  next.delete(CONSTRUCTION_TRAJECTORY_PARAM);
  next.delete(CONSTRUCTION_CHECKS_PARAM);
  next.delete(CONSTRUCTION_EVIDENCE_PARAM);
  if (detail === 'output') {
    next.set('output', '1');
  } else if (detail === 'trajectory') {
    next.set(CONSTRUCTION_TRAJECTORY_PARAM, '1');
  } else if (detail === 'checks') {
    next.set(CONSTRUCTION_CHECKS_PARAM, '1');
  } else if (detail) {
    next.set(CONSTRUCTION_EVIDENCE_PARAM, detail.kind === 'checks' ? constructionEvidenceKey(detail)
      : `agent:${detail.index}:${detail.invocation ?? ''}:${detail.attemptId}`);
  }
  return next;
}

/**
 * What a task's construction page opens beside its matrix: a version (a row), a traffic class (a column) or one class
 * on one version (a cell), the defect block whose commits it lists under its row, and the page of rows and of columns
 * a large matrix shows. Without a page of columns, the matrix shows the one that holds the open class.
 */
export interface ConstructionView {
  /** Whether the versions show as the matrix against the traffic classes or as the graph of their commits */
  display?: ConstructionDisplay;
  version?: string;
  traffic?: string;
  /** Last cell to return to after exploring another version or class. */
  returnVersion?: string;
  returnTraffic?: string;
  expand?: string;
  rowOffset?: number;
  columnOffset?: number;
}

export const CONSTRUCTION_DISPLAYS = ['matrix', 'graph'] as const;
export type ConstructionDisplay = (typeof CONSTRUCTION_DISPLAYS)[number];

/** How many versions and how many traffic classes a page of the matrix holds. */
export const CONSTRUCTION_ROW_PAGE_SIZE = 20;
export const CONSTRUCTION_COLUMN_PAGE_SIZE = 12;

/** Every parameter a construction page keeps in its address. A cell is a version and a traffic class named together. */
export const CONSTRUCTION_PARAMS: AddressTable<ConstructionView> = {
  display: undefined, version: undefined, traffic: undefined, returnVersion: undefined, returnTraffic: undefined,
  expand: undefined, rowOffset: undefined, columnOffset: undefined,
};

export function parseConstructionView(params: URLSearchParams): ConstructionView {
  return {
    display: parseChoice(params, 'display', CONSTRUCTION_DISPLAYS),
    version: params.get('version') ?? undefined, traffic: params.get('traffic') ?? undefined, expand: params.get('expand') ?? undefined,
    returnVersion: params.get('returnVersion') ?? undefined, returnTraffic: params.get('returnTraffic') ?? undefined,
    rowOffset: pageOffset(params, 'rowOffset', CONSTRUCTION_ROW_PAGE_SIZE), columnOffset: pageOffset(params, 'columnOffset', CONSTRUCTION_COLUMN_PAGE_SIZE),
  };
}

/** Where a page of a list starts; an offset that does not start a page fails the page rather than showing a part of two. */
function pageOffset(params: URLSearchParams, name: string, pageSize: number): number | undefined {
  const offset = parseIndex(params, name);
  if (offset !== undefined && offset % pageSize !== 0) {
    throw new Error(`no page of ${pageSize} starts at ${name} ${offset}`);
  }
  return offset;
}

export function consoleConstructionPath(benchmarkId: string, taskId: string, view: Partial<ConstructionView> = {}): string {
  return pathWithSearch(`${consoleTaskPath(benchmarkId, taskId)}/construction`, searchOf(CONSTRUCTION_PARAMS, view));
}

/** The parts of a task's console page, in the order its tabs show them. */
export const TASK_TABS = ['content', 'grading', 'reference', 'runs', 'compare', 'files', 'revisions'] as const;
export type TaskTab = (typeof TASK_TABS)[number];

/** How the runs tab arranges a task's runs. */
export const TASK_RUN_VIEWS = ['entrants', 'checks'] as const;
export type TaskRunView = (typeof TASK_RUN_VIEWS)[number];

export const TASK_REVISION_VIEWS = ['list', 'lineage'] as const;
export type TaskRevisionView = (typeof TASK_REVISION_VIEWS)[number];
export const REVISION_CHANGE_DETAIL = 'change';

/** A task's page: the part it shows, and the combinations it keeps to, as the page the reader came from did. */
export interface TaskPageView extends ComparisonView, CombinationScope, TableReadingView {
  tab: TaskTab;
  view: TaskRunView;

  /** The file the files or reference tab opens */
  file?: string;

  /** The check the grading tab opens */
  check?: string;

  /** The version the revisions tab marks or compares with its parent */
  version?: string;

  revisionView?: TaskRevisionView;
  revisionTask?: string;
  revisionDetail?: string;
  revisionFile?: string;
  /** Search and page of the workspace history that led to this task. */
  changelog?: string;
}

/** Every parameter a task's page keeps in its address, with the value the address leaves unsaid. */
export const TASK_PAGE_PARAMS: AddressTable<TaskPageView> = {
  tab: 'content', view: 'entrants', file: undefined, check: undefined, version: undefined, changelog: undefined,
  revisionView: undefined, revisionTask: undefined, revisionDetail: undefined, revisionFile: undefined, model: undefined, harness: undefined, ...EMPTY_COMPARISON, ...TABLE_READING_PARAMS,
};

export function parseTaskPageView(params: URLSearchParams): TaskPageView {
  return {
    tab: parseChoice(params, 'tab', TASK_TABS) ?? TASK_PAGE_PARAMS.tab, view: parseChoice(params, 'view', TASK_RUN_VIEWS) ?? TASK_PAGE_PARAMS.view,
    file: params.get('file') ?? undefined, check: params.get('check') ?? undefined, version: params.get('version') ?? undefined, ...parseCombinationScope(params), ...parseComparisonView(params),
    revisionView: parseChoice(params, 'revisionView', TASK_REVISION_VIEWS), revisionTask: params.get('revisionTask') ?? undefined, revisionDetail: params.get('revisionDetail') ?? undefined,
    revisionFile: params.get('revisionFile') ?? undefined, changelog: params.get('changelog') ?? undefined,
    ...parseTableReading(params),
  };
}

/** A task's console page at one of its parts; the content tab, the combination view and empty lists are the defaults. */
export function consoleTaskPath(benchmarkId: string, taskId: string, view: Partial<TaskPageView> = {}): string {
  return pathWithSearch(`${consoleTasksPath(benchmarkId)}/${taskId}`, searchOf(TASK_PAGE_PARAMS, view));
}
