import type { HuntMerge, MergeChange, TrialRecord } from '../api/types';
import { decisionOf, type HuntState } from './hunts';

function affectedTrials(hunt: HuntState, { from, into }: Pick<HuntMerge, 'from' | 'into'>) {
  return hunt.trials.filter(trial => [...trial.markedFacets, ...trial.confirmedFacets, trial.recheck].some(id => id === from || id === into));
}

/** Two probes pointing at the same step under the merged category are still one position. */
function mergedMarks(marks: TrialRecord['marks'], from: string, into: string) {
  const byPosition = new Map<string, TrialRecord['marks'][number]>();
  for (const mark of marks) {
    const facetId = mark.facetId === from ? into : mark.facetId;
    const key = JSON.stringify([facetId, mark.step]);
    const probes = [...new Set([...(byPosition.get(key)?.probes ?? []), ...mark.probes])];
    byPosition.set(key, { facetId, step: mark.step, probes });
  }
  return [...byPosition.values()];
}

/** Only an accepted proposal changes the active definitions. Archive every affected decision before re-queuing it. */
function applyMerge(hunt: HuntState, proposal: HuntMerge) {
  const { from, into } = proposal;
  const source = hunt.facets.find(facet => facet.id === from);
  const target = hunt.facets.find(facet => facet.id === into);
  const affected = affectedTrials(hunt, proposal);
  if (!source || !target || affected.length !== proposal.affected.length
    || affected.some((trial, i) => trial.runId !== proposal.affected[i].runId || trial.revision !== proposal.affected[i].revision)) {
    return false;
  }
  const combine = (field: 'definition' | 'excludes') => [target, source].map(facet => `${facet.name} · ${facet[field]}`).join('\n');
  const merged = {
    ...target, definition: combine('definition'), excludes: combine('excludes'),
    edge: target.edge === source.edge ? target.edge : undefined,
    probes: [...new Map([...target.probes, ...source.probes].map(probe => [probe.name, probe])).values()],
  };
  hunt.facets = hunt.facets.filter(facet => facet.id !== from).map(facet => facet.id === into ? merged : facet);
  for (const trial of affected) {
    trial.markedFacets = [...new Set(trial.markedFacets.map(id => id === from ? into : id))];
    trial.marks = mergedMarks(trial.marks, from, into);
    trial.recheck = into;
    trial.read = false;
    trial.confirmedFacets = [];
    trial.review = undefined;
    trial.why = undefined;
    trial.revision += 1;
  }
  hunt.version += 1;
  return true;
}

export function changeHuntMerge(hunt: HuntState, input: MergeChange, account: string) {
  const pending = hunt.merges.find(item => item.status === 'pending');
  if (input.version !== hunt.version) {
    return 'conflict';
  }
  const at = new Date().toISOString();
  if (input.action === 'propose') {
    if (pending) {
      return 'conflict';
    }
    const { from, into, reason } = input;
    if (from === into || !reason.trim() || ![from, into].every(id => hunt.facets.some(facet => facet.id === id))) {
      return 'invalid';
    }
    const proposal: HuntMerge = {
      id: hunt.merges.length + 1, baseVersion: hunt.version, from, into, reason: reason.trim(),
      status: 'pending', proposedBy: account, proposedAt: at,
      definitions: hunt.facets.map(({ id, name, definition, excludes }) => ({ id, name, definition, excludes })),
      affected: affectedTrials(hunt, input).map(trial => ({ runId: trial.runId, ...decisionOf(trial) })),
    };
    hunt.merges.unshift(proposal);
    return proposal;
  }
  if (!pending || pending.id !== input.id || (input.action === 'accept' && !applyMerge(hunt, pending))) {
    return 'conflict';
  }
  pending.status = input.action === 'accept' ? 'accepted' : 'returned';
  pending.decidedAt = at;
  pending.decidedBy = account;
  return pending;
}
