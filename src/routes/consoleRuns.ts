import { consoleReviewFilterValues, consoleRunEventKindValues, runOutcomeValues, trajectoryDisplayValues } from '../api/schema';
import type { ConsoleRunQuery, PendingWork, RunEventQuery } from '../api/types';
import { parseChoice, parseIndex, parseOffset, pathWithSearch, searchOf, type AddressTable } from './address';
import { benchmarkSectionPath, parseCombinationScope } from './console';
import { EMPTY_TRACE, RUN_TABS, parseTracePosition, type RunView } from './runRecords';

/** Runs per page of the console's run list. */
export const RUN_LIST_PAGE_SIZE = 25;

/** Events per page of a run's event list. */
export const EVENT_PAGE_SIZE = 50;

/** Every parameter the run list keeps in its address, with the value the address leaves unsaid. */
export const RUN_QUERY_PARAMS: AddressTable<ConsoleRunQuery> = {
  q: '', task: undefined, tag: undefined, countedOnly: false, model: undefined, harness: undefined, outcome: undefined, review: undefined, offset: 0,
};

/** The list's state from its address; a value outside its set fails the page rather than showing nothing. */
export function parseRunQuery(params: URLSearchParams): ConsoleRunQuery {
  return {
    q: params.get('q') ?? RUN_QUERY_PARAMS.q, task: params.get('task') ?? undefined, ...parseCombinationScope(params), outcome: parseChoice(params, 'outcome', runOutcomeValues),
    tag: params.get('tag') ?? undefined, countedOnly: parseChoice(params, 'countedOnly', ['true', 'false']) === 'true',
    review: parseChoice(params, 'review', consoleReviewFilterValues), offset: parseOffset(params, RUN_LIST_PAGE_SIZE),
  };
}

/** Whether a run list keeps to a search, a task, some combinations or a filter rather than listing every run. */
export function isFilteredRunQuery(query: ConsoleRunQuery): boolean {
  return Boolean(query.q || query.task || query.tag || query.countedOnly || query.model || query.outcome || query.review);
}

/** A benchmark's run list, filtered as the query says. */
export function consoleRunsPath(benchmarkId: string, query: Partial<ConsoleRunQuery> = {}): string {
  return pathWithSearch(benchmarkSectionPath(benchmarkId, 'runs'), searchOf(RUN_QUERY_PARAMS, query));
}

/** The run list of the runs a kind of waiting work concerns, filtered as the work says. */
export function pendingRunsPath(benchmarkId: string, work: PendingWork): string {
  return consoleRunsPath(benchmarkId, { outcome: work.outcome, review: work.review });
}

/**
 * A run's console page has the public run's five views and three of its own: the trajectory's raw events, what the run
 * consumed, and what the trajectory analyses found in it.
 */
export const CONSOLE_RUN_TABS = [...RUN_TABS, 'events', 'usage', 'hunts'] as const;
export type ConsoleRunTab = (typeof CONSOLE_RUN_TABS)[number];

/**
 * A run's page in its address: the tab with the step, check, changed file or event it opens, the raw events' filter
 * and page, which the events tab keeps while the reader looks at another tab, and the hunt the behaviour review keeps to.
 */
export interface ConsoleRunView extends Omit<RunView, 'tab'>, RunEventQuery {
  tab: ConsoleRunTab;

  /** The raw event the events tab opens, by its index */
  event?: number;

  /** The hunt whose findings the behaviour review shows; every hunt's when absent */
  hunt?: string;
  /** The analysis filters and selected measurement to restore on return. */
  analysis?: string;

  /** The run list's search and page, separate from the raw event search. */
  list?: string;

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

/** Every parameter a run's page keeps in its address; the tab a run opens on is the run's own, so the address always names it. */
export const RUN_VIEW_PARAMS: AddressTable<Partial<ConsoleRunView>> = {
  tab: undefined, ...EMPTY_TRACE, check: undefined, file: undefined, event: undefined, display: undefined, kind: undefined, q: '', offset: 0, hunt: undefined, analysis: undefined, list: undefined,
  ...EMPTY_TRAFFIC,
};

export function parseConsoleRunView(params: URLSearchParams, defaultTab: ConsoleRunTab): ConsoleRunView {
  return {
    tab: parseChoice(params, 'tab', CONSOLE_RUN_TABS) ?? defaultTab, ...parseTracePosition(params), check: params.get('check') ?? undefined,
    file: params.get('file') ?? undefined, event: parseIndex(params, 'event'), display: parseChoice(params, 'display', trajectoryDisplayValues),
    kind: parseChoice(params, 'kind', consoleRunEventKindValues), q: params.get('q') ?? '', offset: parseOffset(params, EVENT_PAGE_SIZE),
    hunt: params.get('hunt') ?? undefined, analysis: params.get('analysis') ?? undefined, list: params.get('list') ?? undefined,
    flow: params.get('flow') === 'true', trafficGroup: params.get('trafficGroup') ?? undefined, trafficRequest: parseIndex(params, 'trafficRequest'),
    trafficCall: params.get('trafficCall') ?? undefined, trafficResult: params.get('trafficResult') === 'true', trafficFailed: params.get('trafficFailed') === 'true',
    trafficCollapsed: params.get('trafficCollapsed') === 'true',
  };
}

export function consoleRunPath(benchmarkId: string, runId: string, view: Partial<ConsoleRunView> = {}): string {
  return pathWithSearch(`${benchmarkSectionPath(benchmarkId, 'runs')}/${runId}`, searchOf(RUN_VIEW_PARAMS, view));
}
