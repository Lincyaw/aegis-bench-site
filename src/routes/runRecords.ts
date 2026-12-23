import { generatePath } from 'react-router-dom';
import { trajectoryDisplayValues } from '../api/schema';
import type { RunDetail, RunOutcome, RunRef, TrajectoryDisplay } from '../api/types';
import { parseChoice, parseIndex, parseStep, pathWithSearch, searchOf, type AddressTable } from './address';
import { EMPTY_COMPARISON, parseComparisonView, type ComparisonView } from './comparison';
import { SITE_ROUTES } from './site';

/** The five views of a run, in the order its tabs show them; each is labelled by runs.tab.<view>. */
export const RUN_TABS = ['input', 'output', 'grading', 'failure', 'trajectory'] as const;
export const PUBLIC_RUN_TABS = [...RUN_TABS, 'usage'] as const;
export type RunTab = (typeof RUN_TABS)[number];
export const RESULT_TABS: readonly RunTab[] = ['input', 'grading', 'failure'];

/** The same selected call and clock window in the trace and the step list. Times are milliseconds from the trace start. */
export interface TracePosition {
  step?: number;
  span?: string;
  traceFrom?: number;
  traceTo?: number;
}

export const EMPTY_TRACE: AddressTable<TracePosition> = { step: undefined, span: undefined, traceFrom: undefined, traceTo: undefined };

export function parseTracePosition(params: URLSearchParams): TracePosition {
  const step = parseStep(params);
  const span = params.get('span') ?? undefined;
  const traceFrom = parseIndex(params, 'traceFrom');
  const traceTo = parseIndex(params, 'traceTo');
  if ((traceFrom === undefined) !== (traceTo === undefined) || (traceTo !== undefined && traceTo <= (traceFrom ?? 0))) {
    throw new Error('A trace window needs two increasing offsets');
  }
  if (span !== undefined && step === undefined) {
    throw new Error('A trace span needs its step');
  }
  return { step, span, traceFrom, traceTo };
}

export interface TrafficView {
  flow?: boolean;
  trafficGroup?: string;
  trafficRequest?: number;
  trafficCall?: string;
  trafficResult?: boolean;
  trafficFailed?: boolean;
  trafficCollapsed?: boolean;
}

/** A new check or tab starts without a previous request's filters or call selection. */
export const EMPTY_TRAFFIC = {
  flow: false, trafficGroup: undefined, trafficRequest: undefined, trafficCall: undefined, trafficResult: false, trafficFailed: false, trafficCollapsed: false,
};

export function parseTrafficView(params: URLSearchParams): TrafficView {
  return {
    flow: params.get('flow') === 'true', trafficGroup: params.get('trafficGroup') ?? undefined, trafficRequest: parseIndex(params, 'trafficRequest'),
    trafficCall: params.get('trafficCall') ?? undefined, trafficResult: params.get('trafficResult') === 'true', trafficFailed: params.get('trafficFailed') === 'true',
    trafficCollapsed: params.get('trafficCollapsed') === 'true',
  };
}

/** Which view of the run is shown, and which step, check or changed file it opens. */
export interface RunView extends TracePosition, TrafficView {
  tab: (typeof PUBLIC_RUN_TABS)[number];
  check?: string;
  file?: string;
  display?: TrajectoryDisplay;
}

/** Whether a tab is one of the five views every run has. */
export function isRunTab(tab: string): tab is RunTab {
  return RUN_TABS.some(candidate => candidate === tab);
}

/** A failed run opens on why it failed, an execution failure on its trajectory, a passed run on what it produced. */
export function defaultRunTab(run: RunDetail): RunTab {
  if (run.resultsOnly) {
    return 'grading';
  }
  if (run.initialTab) {
    return run.initialTab;
  }
  switch (run.outcome) {
    case 'failed': return 'failure';
    case 'executionFailed': return 'trajectory';
    case 'passed': return 'output';
  }
}

/** Trajectory steps the list shows at a time. */
export const TRAJECTORY_PAGE_SIZE = 25;

/**
 * Where the page holding a step starts. ATIF numbers a trajectory's steps from 1 without gaps, so a step's id gives
 * its position.
 */
export function trajectoryPageStartOf(stepId: number): number {
  return Math.floor((stepId - 1) / TRAJECTORY_PAGE_SIZE) * TRAJECTORY_PAGE_SIZE;
}

/** How many tasks a task list shows at first and adds each time the reader asks for more. */
export const TASK_PAGE_SIZE = 14;

/** The outcomes the page keeps its runs to; an execution failure is no model result to look for. */
export const OUTCOME_FILTERS = ['failed', 'passed'] as const satisfies readonly RunOutcome[];
export type OutcomeFilter = (typeof OUTCOME_FILTERS)[number];

/** The page's two ways in: by task, each task's runs by combination; or by model, a combination's runs by task. */
export const RUN_RECORD_VIEWS = ['task', 'model'] as const;
export type RunRecordsView = (typeof RUN_RECORD_VIEWS)[number];

/** What the task view shows of the chosen task: its runs, or some of them compared side by side. */
export const TASK_MODES = ['runs', 'compare'] as const;
export type TaskMode = (typeof TASK_MODES)[number];

/** The state of the run records page, as its address keeps it. */
export interface RunRecordsQuery extends ComparisonView, Partial<RunView> {
  by: RunRecordsView;
  q: string;
  group?: string;

  /** A model and harness pair, as combinationKey names it: the task view's filter, the model view's choice */
  combination?: string;

  /** Only the runs with this outcome, and what has any of them; every run when absent */
  outcome?: OutcomeFilter;

  /** The task view's chosen task; in the model view, the task of the chosen run */
  task?: string;

  mode: TaskMode;
  run?: string;
}

/** Every parameter the page keeps in its address, with the value the address leaves unsaid. */
export const RUN_RECORDS_PARAMS: AddressTable<RunRecordsQuery> = {
  by: 'task', q: '', group: undefined, combination: undefined, outcome: undefined, task: undefined, mode: 'runs', run: undefined, tab: undefined, ...EMPTY_TRACE,
  check: undefined, file: undefined, display: undefined, ...EMPTY_TRAFFIC, ...EMPTY_COMPARISON,
};

/** The page's state from its address; a value outside its set fails the page rather than showing nothing. */
export function parseRunRecordsQuery(params: URLSearchParams): RunRecordsQuery {
  return {
    group: params.get('group') ?? undefined,
    by: parseChoice(params, 'by', RUN_RECORD_VIEWS) ?? RUN_RECORDS_PARAMS.by, q: params.get('q') ?? '', combination: params.get('combination') ?? undefined,
    outcome: parseChoice(params, 'outcome', OUTCOME_FILTERS), task: params.get('task') ?? undefined, mode: parseChoice(params, 'mode', TASK_MODES) ?? RUN_RECORDS_PARAMS.mode,
    run: params.get('run') ?? undefined, tab: parseChoice(params, 'tab', PUBLIC_RUN_TABS), ...parseTracePosition(params), check: params.get('check') ?? undefined,
    file: params.get('file') ?? undefined, display: parseChoice(params, 'display', trajectoryDisplayValues), ...parseTrafficView(params), ...parseComparisonView(params),
  };
}

export function runRecordsPath(benchmarkId: string, query: Partial<RunRecordsQuery> = {}): string {
  return pathWithSearch(generatePath(SITE_ROUTES.runRecords, { benchmarkId }), searchOf(RUN_RECORDS_PARAMS, query));
}

/** Switching the view keeps the chosen task, combination and run, and leaves the comparison. */
export function withRecordsView(query: RunRecordsQuery, by: RunRecordsView): RunRecordsQuery {
  return { ...query, by, mode: 'runs', ...EMPTY_COMPARISON };
}

/** Choosing a task, a run or a filter starts the views below it afresh; a comparison belongs to its task. */
export function withTask(query: RunRecordsQuery, task: string | undefined): RunRecordsQuery {
  return { ...withRun(query, undefined), task, ...EMPTY_COMPARISON };
}

export function withRun(query: RunRecordsQuery, run: string | undefined): RunRecordsQuery {
  return { ...query, run, tab: undefined, ...EMPTY_TRACE, ...EMPTY_TRAFFIC, check: undefined, file: undefined };
}

/** The model view's choice of combination, which starts its tasks afresh. */
export function withCombination(query: RunRecordsQuery, combination: string | undefined): RunRecordsQuery {
  return { ...withTask(query, undefined), combination };
}

export function withSearch(query: RunRecordsQuery, q: string): RunRecordsQuery {
  return { ...withTask(query, undefined), q };
}

export function withFilter(query: RunRecordsQuery, filter: Pick<RunRecordsQuery, 'combination' | 'outcome'>): RunRecordsQuery {
  return { ...withRun(query, undefined), ...filter };
}

/**
 * Comparing the chosen task's runs starts with the run in view, if any, whether the reader chose it or the list opened
 * on it; the address keeps it, so going back to the runs shows it again.
 */
export function withMode(query: RunRecordsQuery, mode: TaskMode, runInView: string | undefined): RunRecordsQuery {
  const startWith = mode === 'compare' && query.compared.length === 0 && runInView ? [runInView] : [];
  return { ...query, mode, run: runInView, compared: [...query.compared, ...startWith] };
}

/** The detail's tab and, within it, the step, check or file it opens and how the trajectory is shown. */
export function withDetail(query: RunRecordsQuery, view: RunView): RunRecordsQuery {
  return { ...query, ...EMPTY_TRACE, ...EMPTY_TRAFFIC, check: undefined, file: undefined, display: undefined, ...view };
}

/** A wide window shows the three panes together; a narrow one shows one level at a time, from the list of tasks or combinations. */
export type RunRecordsLevel = 'threePanes' | 'list' | 'runs' | 'detail';

export function runRecordsLevel(query: RunRecordsQuery, narrow: boolean): RunRecordsLevel {
  const chosen = query.by === 'task' ? query.task : query.combination;
  const detail = query.run || (query.by === 'task' && query.task && query.tab);
  return !narrow ? 'threePanes' : detail && query.mode === 'runs' ? 'detail' : chosen ? 'runs' : 'list';
}

/**
 * The run a list opens on: its first failure, which is what a reader looks into first, else its first run. A list kept
 * to one outcome holds no other, so it opens on its first.
 */
export function defaultRunId(runs: RunRef[]): string | undefined {
  return (runs.find(run => run.outcome === 'failed') ?? runs[0])?.id;
}
