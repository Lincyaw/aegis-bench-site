import { consoleHuntVerdictValues } from '../api/schema';
import type { Hunt, HuntFacet, HuntMerge, HuntProbe, HuntRecord, HuntTrial, HuntTrialQuery, HuntVerdict, Locale, RunHuntFinding, TrialDecision, TrialRecord, TrialReviewInput } from '../api/types';
import { benchmarkOf, taskRefOf } from './benchmarks';
import { runEventRowOf, runEventsOf, runRowOf } from './consoleRuns';
import { openedIndexes, readTrajectory, recordedRunOf } from './records';

/*
 * The hunts recorded over each benchmark's trajectories. Probes mark trajectories per facet; readers read some of the
 * marked ones and a random sample of the rest. What a hunt found, and how precise its probes are, is counted from its
 * trials.
 */

export interface TrialState extends TrialRecord {
  original: TrialRecord;
  revision: number;
  review?: TrialDecision['review'];
  recheck?: string;
}

export interface HuntState extends HuntRecord {
  version: number;
  merges: HuntMerge[];
  trials: TrialState[];
}

// All editors of the mock share this overlay. Opening a new dataset supplies new record objects.
const states = new WeakMap<HuntRecord, HuntState>();

export function huntStateOf(record: HuntRecord): HuntState {
  let state = states.get(record);
  if (!state) {
    const trials = [...Map.groupBy(record.trials, trial => trial.runId).values()].map(entries => {
      const first = entries.find(entry => entry.read) ?? entries[0];
      const original = {
        ...first,
        confirmedFacets: [...new Set(entries.filter(entry => entry.read).flatMap(entry => entry.confirmedFacets))],
        markedFacets: [...new Set(entries.flatMap(entry => entry.markedFacets))],
        marks: entries.flatMap(entry => entry.marks),
      };
      return { ...original, original, revision: 0 };
    });
    state = { ...record, trials, version: 1, merges: [] };
    states.set(record, state);
  }
  return state;
}

export function huntById(benchmarkId: string, huntId: string) {
  const record = benchmarkOf(benchmarkId).hunts.find(hunt => hunt.id === huntId);
  return record && huntStateOf(record);
}

export function decisionOf(trial: TrialState): TrialDecision {
  const { original, revision, review, confirmedFacets, why } = trial;
  return {
    verdict: verdictOf(trial), revision, review, confirmedFacets, why, recheck: trial.recheck,
    ...(revision > 0 && { original: { verdict: verdictOf(original), confirmedFacets: original.confirmedFacets, why: original.why } }),
  };
}

/** Check the entire new decision before replacing any part of the displayed one. */
export function reviewTrial(hunt: HuntState, trial: TrialState, input: TrialReviewInput, account: string) {
  if (input.version !== hunt.version || input.revision !== trial.revision) {
    return 'conflict';
  }
  const confirmedFacets = [...new Set(input.confirmedFacets)];
  const steps = [...new Set(input.steps)].sort((a, b) => a - b);
  const { fact } = recordedRunOf(trial.runId);
  if ((input.verdict === 'confirmed') !== (confirmedFacets.length > 0) || !input.why.trim()
    || !confirmedFacets.every(id => hunt.facets.some(facet => facet.id === id))
    || !steps.every(step => Number.isInteger(step) && step >= 1 && step <= fact.steps)) {
    return 'invalid';
  }
  trial.read = true;
  trial.recheck = undefined;
  trial.confirmedFacets = confirmedFacets;
  trial.why = input.why.trim();
  trial.review = { steps, account, savedAt: new Date().toISOString() };
  trial.revision += 1;
  return 'saved';
}

export function verdictOf(trial: TrialRecord): HuntVerdict {
  return !trial.read ? 'unread' : trial.confirmedFacets.length > 0 ? 'confirmed' : 'cleared';
}

/** The 95% Wilson score interval of a share. */
export function wilsonInterval(successes: number, trials: number): [number, number] {
  const z = 1.96;
  const share = successes / trials;
  const denominator = 1 + (z * z) / trials;
  const centre = (share + (z * z) / (2 * trials)) / denominator;
  const margin = (z * Math.sqrt((share * (1 - share)) / trials + (z * z) / (4 * trials * trials))) / denominator;
  return [Math.max(0, centre - margin), Math.min(1, centre + margin)];
}

export function probeOf(probe: { name: string; kind: string }, facetId: string, trials: TrialRecord[]): HuntProbe {
  const positions = (trial: TrialRecord) => new Set(trial.marks.filter(mark => mark.facetId === facetId && mark.probes.includes(probe.name)).map(mark => mark.step)).size;
  const hit = trials.filter(positions);
  const read = hit.filter(trial => trial.read);
  const found = read.filter(trial => trial.confirmedFacets.includes(facetId)).length;
  return {
    name: probe.name, kind: probe.kind, hits: hit.length, positions: hit.reduce((sum, trial) => sum + positions(trial), 0),
    read: read.length, found, unread: hit.length - read.length,
    ...(read.length > 0 && { precision: found / read.length, precisionInterval: wilsonInterval(found, read.length) }),
  };
}

export function huntOf(benchmarkId: string, record: HuntRecord): Hunt {
  const hunt = huntStateOf(record);
  const { trials, version } = hunt;
  const random = trials.map(trial => trial.original).filter(trial => trial.read && trial.markedFacets.length === 0);
  const randomFinds = random.filter(trial => trial.confirmedFacets.length > 0).length;
  const read = trials.filter(trial => trial.read);
  const facets: HuntFacet[] = hunt.facets.map(facet => {
    const found = read.filter(trial => trial.confirmedFacets.includes(facet.id));
    const marked = trials.filter(trial => trial.markedFacets.includes(facet.id));
    const markedFinds = found.filter(trial => trial.markedFacets.includes(facet.id)).length;
    const randomFinds = found.filter(trial => trial.markedFacets.length === 0).length;
    return {
      ...facet, found: found.length, marked: marked.length, unread: marked.filter(trial => !trial.read).length,
      markedFinds, randomFinds, otherFinds: found.length - markedFinds - randomFinds, manualFinds: found.filter(trial => trial.review).length,
      probes: facet.probes.map(probe => probeOf(probe, facet.id, trials)),
    };
  });
  return {
    id: hunt.id, title: hunt.title, need: hunt.need, rounds: hunt.rounds, converged: hunt.converged, recordedAt: hunt.recordedAt,
    version, merges: hunt.merges, found: read.filter(trial => trial.confirmedFacets.length > 0).length,
    coverage: {
      trajectories: benchmarkOf(benchmarkId).runs.length, read: read.length, marked: trials.filter(trial => trial.markedFacets.length > 0).length,
      candidates: trials.length, pending: trials.length - read.length, overlap: read.filter(trial => trial.confirmedFacets.length > 1).length,
      randomReads: random.length, randomFinds, ...(random.length > 0 && { missShareUpper: wilsonInterval(randomFinds, random.length)[1] }),
    },
    calibration: hunt.calibration,
    facets,
  };
}

export function huntTrialOf(benchmarkId: string, trial: TrialState, locale: Locale): HuntTrial {
  const markedSteps = [...new Set(trial.marks.map(mark => mark.step))].sort((a, b) => a - b);
  return {
    run: runRowOf(benchmarkId, recordedRunOf(trial.runId).fact, locale), ...decisionOf(trial),
    markedFacets: trial.markedFacets, markedSteps, marks: trial.marks.length, firstStep: markedSteps[0],
  };
}

/** The trials of a hunt a filter keeps, in list order: the verdicts in the order the spec declares them, each newest first. */
export function filteredTrialsOf(benchmarkId: string, hunt: HuntState, { facet, verdict, probe, source, q, runId }: Omit<HuntTrialQuery, 'offset'>) {
  const finishedAt = (trial: TrialRecord) => recordedRunOf(trial.runId).fact.finishedAt ?? '';
  const search = q?.trim().toLowerCase();
  return hunt.trials
    .filter(trial => {
      if ((runId && runId !== trial.runId) || (verdict === 'reviewed' ? !trial.read : verdict && verdictOf(trial) !== verdict)) {
        return false;
      }
      const marked = facet ? trial.markedFacets.includes(facet) : trial.markedFacets.length > 0;
      if (facet && !(verdict !== 'confirmed' && (marked || trial.recheck === facet)) && !trial.confirmedFacets.includes(facet)) {
        return false;
      }
      if (probe && !trial.marks.some(mark => (!facet || mark.facetId === facet) && mark.probes.includes(probe))) {
        return false;
      }
      if (search) {
        const { fact } = recordedRunOf(trial.runId);
        if (![trial.runId, fact.taskId, taskRefOf(benchmarkId, fact.taskId).title].some(text => text.toLowerCase().includes(search))) {
          return false;
        }
      }
      switch (source) {
        case 'marked': return marked;
        case 'random': return trial.markedFacets.length === 0;
        case 'overlap': return trial.confirmedFacets.length > 1;
        case 'manual': return Boolean(trial.review);
        case 'recorded': return trial.read && !trial.review;
        case 'recheck': return Boolean(trial.recheck);
        case undefined: return true;
      }
    })
    .toSorted((a, b) => consoleHuntVerdictValues.indexOf(verdictOf(a)) - consoleHuntVerdictValues.indexOf(verdictOf(b)) || finishedAt(b).localeCompare(finishedAt(a)));
}

/** What every hunt found in one run, with the marked steps as the run's trajectory records them, or nothing when there is no such run. */
export async function runHuntFindingsOf(runId: string): Promise<RunHuntFinding[] | undefined> {
  const located = openedIndexes().runs.get(runId);
  if (!located) {
    return undefined;
  }
  const { record, hunts } = benchmarkOf(located.benchmarkId);
  if (record.blocks.resultsOnly) {
    return [];
  }
  const events = runEventsOf(await readTrajectory(record, runId));
  return hunts.map(huntStateOf).flatMap(hunt => {
    const trial = hunt.trials.find(candidate => candidate.runId === runId);
    if (!trial) {
      return [];
    }
    const facetIds = [...new Set([...trial.markedFacets, ...trial.confirmedFacets, trial.recheck])];
    const facets = hunt.facets.filter(facet => facetIds.includes(facet.id)).map(facet => ({
      facetId: facet.id, name: facet.name, definition: facet.definition, confirmed: trial.confirmedFacets.includes(facet.id),
      marks: trial.marks.filter(mark => mark.facetId === facet.id).map(mark => {
        const stepEvents = events.filter(event => event.stepId === mark.step);
        const event = stepEvents.find(candidate => candidate.kind === 'toolCall' || candidate.kind === 'submit') ?? stepEvents[0];
        if (!event) {
          throw new Error(`hunt ${hunt.id} marks step ${mark.step}, which run ${runId} does not have`);
        }
        const { stepId: _stepId, ...marked } = runEventRowOf(event);
        return { step: mark.step, ...marked, probes: mark.probes };
      }),
    }));
    return [{ huntId: hunt.id, title: hunt.title, need: hunt.need, ...decisionOf(trial), marked: trial.markedFacets.length > 0, facets }];
  });
}
