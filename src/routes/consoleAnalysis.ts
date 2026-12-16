import { consoleHuntSourceValues, consoleHuntVerdictValues } from '../api/schema';
import type { HuntTrialQuery } from '../api/types';
import { parseChoice, parseOffset, pathWithSearch, searchOf, type AddressTable } from './address';
import { benchmarkSectionPath } from './console';

/** Trials per page of a hunt's trial list. */
export const HUNT_TRIAL_PAGE_SIZE = 25;

export const HUNT_TABS = ['facets', 'trials'] as const;
export const HUNT_VERDICTS = ['unread', 'all', 'reviewed', ...consoleHuntVerdictValues.filter(value => value !== 'unread')] as const;
export interface HuntView extends Omit<HuntTrialQuery, 'verdict' | 'runId'> {
  tab: (typeof HUNT_TABS)[number];
  verdict: (typeof HUNT_VERDICTS)[number];
  review?: string;
  previous?: string;
}

export const HUNT_TRIAL_PARAMS: AddressTable<Partial<HuntView>> = {
  tab: undefined, facet: undefined, verdict: 'unread', source: undefined, probe: undefined, q: '', offset: 0, review: undefined, previous: undefined,
};

/** The trial list's state from its address; a value outside its set fails the page rather than showing nothing. */
export function parseHuntView(params: URLSearchParams): HuntView {
  const tab = parseChoice(params, 'tab', HUNT_TABS);
  return {
    tab: tab ?? (params.has('facet') || params.has('verdict') || params.has('offset') ? 'trials' : 'facets'),
    facet: params.get('facet') ?? undefined, verdict: parseChoice(params, 'verdict', HUNT_VERDICTS) ?? 'unread',
    source: parseChoice(params, 'source', consoleHuntSourceValues), probe: params.get('probe') ?? undefined,
    q: params.get('q') ?? '', offset: parseOffset(params, HUNT_TRIAL_PAGE_SIZE),
    review: params.get('review') ?? undefined, previous: params.get('previous') ?? undefined,
  };
}

export function analysisPath(benchmarkId: string): string {
  return benchmarkSectionPath(benchmarkId, 'analysis');
}

export function huntPath(benchmarkId: string, huntId: string, query: Partial<HuntView> = {}): string {
  return pathWithSearch(`${analysisPath(benchmarkId)}/${huntId}`, searchOf(HUNT_TRIAL_PARAMS, query));
}
