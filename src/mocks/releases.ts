import { combinationKey } from '../api/constraints';
import { localeValues } from '../api/schema';
import type { EntrantKey, PublishedRelease, PublishRequest, ReleaseChanges, ReleaseContent, ReleaseDetail, ReleaseExample, ReleaseStatus, ReleaseSummary } from '../api/types';
import { benchmarkOf, benchmarkRef, taskRefOf } from './benchmarks';
import { isSameCombination } from './catalog';
import { openedIndexes, recordedRunOf, type BenchmarkIndexes } from './records';
import { rankingOf } from './results';

/*
 * The releases of each benchmark. The data directory records the versions each benchmark published; the console
 * drafts, publishes, restores and discards releases in memory, so a reload brings back the recorded ones. The public
 * site shows the current one.
 */

export interface ReleaseRecord extends Omit<PublishedRelease, 'status'> {
  id: string;
  benchmarkId: string;
  status: ReleaseStatus;

  /** For history, the content this release replaced. Drafts compare with the live version. */
  baseline: ReleaseContent;
}

export function releaseIdOf(benchmarkId: string, version: number): string {
  return `${benchmarkId}.${version}`;
}

/** The versions a benchmark published, each counted against the version before it. */
export function recordedReleasesOf(benchmarkId: string): ReleaseRecord[] {
  const published = structuredClone(benchmarkOf(benchmarkId).releases).toSorted((a, b) => a.version - b.version);
  return published.map((release, index) => ({
    ...release, id: releaseIdOf(benchmarkId, release.version), benchmarkId,
    baseline: index === 0 ? { summary: release.content.summary, entrants: [], exampleRuns: [] } : published[index - 1].content,
  }));
}

const store = new WeakMap<BenchmarkIndexes, ReleaseRecord[]>();

/** The list a benchmark's releases are kept in, which drafting, publishing and discarding change. */
export function storedReleasesOf(benchmarkId: string): ReleaseRecord[] {
  const benchmark = benchmarkOf(benchmarkId);
  const releases = store.get(benchmark) ?? recordedReleasesOf(benchmarkId);
  store.set(benchmark, releases);
  return releases;
}

/** A benchmark's releases: its draft first, if any, then every version it published, newest first. */
export function releasesOf(benchmarkId: string): ReleaseRecord[] {
  return storedReleasesOf(benchmarkId).toSorted((a, b) => {
    if (a.status !== b.status) {
      if (a.status === 'draft' || b.status === 'draft') {
        return a.status === 'draft' ? -1 : 1;
      }
      return a.status === 'current' ? -1 : 1;
    }
    return Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || b.version - a.version;
  });
}

export function currentReleaseOf(benchmarkId: string): ReleaseRecord {
  const current = releasesOf(benchmarkId).find(release => release.status === 'current');
  if (!current) {
    throw new Error(`${benchmarkId} has no current release`);
  }
  return current;
}

export function draftOf(benchmarkId: string): ReleaseRecord | undefined {
  return releasesOf(benchmarkId).find(release => release.status === 'draft');
}

export function releaseById(releaseId: string): ReleaseRecord | undefined {
  return openedIndexes().benchmarks.flatMap(benchmark => releasesOf(benchmark.record.id)).find(release => release.id === releaseId);
}

export function changesOf(content: ReleaseContent, baseline: ReleaseContent): ReleaseChanges {
  const keyOf = (entrant: EntrantKey) => combinationKey(entrant.modelId, entrant.harnessId);
  const entrants = new Set(content.entrants.map(keyOf));
  const before = new Set(baseline.entrants.map(keyOf));
  const kept = content.exampleRuns.filter(id => baseline.exampleRuns.includes(id));
  const previous = baseline.exampleRuns.filter(id => content.exampleRuns.includes(id));
  return {
    entrantsAdded: [...entrants].filter(key => !before.has(key)).length,
    entrantsRemoved: [...before].filter(key => !entrants.has(key)).length,
    exampleRunsAdded: content.exampleRuns.filter(runId => !baseline.exampleRuns.includes(runId)).length,
    exampleRunsRemoved: baseline.exampleRuns.filter(runId => !content.exampleRuns.includes(runId)).length,
    examplesReordered: kept.some((id, index) => id !== previous[index]),
    summaryChanged: localeValues.some(locale => content.summary[locale] !== baseline.summary[locale]),
  };
}

export function releaseSummaryOf(release: ReleaseRecord): ReleaseSummary {
  return {
    id: release.id, benchmark: benchmarkRef(release.benchmarkId), version: release.version, status: release.status,
    ...(release.note && { note: release.note }), author: release.author, updatedAt: release.updatedAt,
    ...(release.restoresVersion && { restoresVersion: release.restoresVersion }),
    changes: changesOf(release.content, release.status === 'draft' ? currentReleaseOf(release.benchmarkId).content : release.baseline),
  };
}

export function releaseExampleOf(id: string): ReleaseExample {
  const { benchmarkId, fact } = recordedRunOf(id);
  return {
    id, task: taskRefOf(benchmarkId, fact.taskId), modelId: fact.modelId, harnessId: fact.harnessId,
    attempt: fact.attempt, outcome: fact.outcome, batch: fact.batch,
  };
}

function targetOf(release: ReleaseRecord): number {
  return release.status === 'superseded' ? nextVersionOf(release.benchmarkId) : release.version;
}

export function releaseDetailOf(release: ReleaseRecord): ReleaseDetail {
  const current = currentReleaseOf(release.benchmarkId);
  const draft = draftOf(release.benchmarkId);
  const ids = new Set([...current.content.exampleRuns, ...release.content.exampleRuns]);
  return {
    ...releaseSummaryOf(release), content: release.content, examples: [...ids].map(releaseExampleOf),
    currentContent: current.content, currentVersion: current.version, comparison: changesOf(release.content, current.content),
    targetVersion: targetOf(release), ...(draft && { draftVersion: draft.version }),
  };
}

/** A stale confirmation must never replace a version or publish a revision the reader did not see. */
export function stillMatches(release: ReleaseRecord, request: PublishRequest): boolean {
  return request.savedAt === release.updatedAt && currentReleaseOf(release.benchmarkId).version === request.currentVersion && targetOf(release) === request.targetVersion;
}

/** Why a content cannot be published for a benchmark, or nothing when it can. */
export function contentProblemOf(benchmarkId: string, content: ReleaseContent): string | undefined {
  if (!content.entrants.length || localeValues.some(locale => !content.summary[locale].trim())) {
    return 'A summary in each language and at least one combination are required.';
  }
  const ranking = rankingOf(benchmarkId);
  const unranked = content.entrants.find(entrant => !ranking.some(ranked => isSameCombination(ranked, entrant)));
  if (unranked) {
    return `${benchmarkId} did not rank ${unranked.modelId} in ${unranked.harnessId}`;
  }
  const seen = new Set<string>();
  for (const id of content.exampleRuns) {
    const run = openedIndexes().runs.get(id);
    if (!run || run.benchmarkId !== benchmarkId || seen.has(id) || !content.entrants.some(key => isSameCombination(key, run.fact))) {
      return `Invalid example ${id} for ${benchmarkId}`;
    }
    seen.add(id);
  }
  return undefined;
}

/** The number a benchmark's next release takes. */
export function nextVersionOf(benchmarkId: string): number {
  return Math.max(...storedReleasesOf(benchmarkId).map(release => release.version)) + 1;
}

/** Starts a benchmark's next release as a copy of its current one; the caller has checked it has no draft. */
export function createDraft(benchmarkId: string, author: string): ReleaseRecord {
  const current = currentReleaseOf(benchmarkId);
  const version = nextVersionOf(benchmarkId);
  const draft: ReleaseRecord = {
    id: releaseIdOf(benchmarkId, version), benchmarkId, version, status: 'draft', author,
    updatedAt: new Date().toISOString(), content: structuredClone(current.content), baseline: current.content,
  };
  storedReleasesOf(benchmarkId).push(draft);
  return draft;
}

export function updateDraft(draft: ReleaseRecord, content: ReleaseContent, author: string): ReleaseRecord {
  Object.assign(draft, { content, author, updatedAt: new Date().toISOString() });
  return draft;
}

/** Makes a release the one the public site shows; the release it replaces is superseded and becomes its baseline. */
export function makeCurrent(release: ReleaseRecord, note: string, author: string): ReleaseRecord {
  const replaced = currentReleaseOf(release.benchmarkId);
  replaced.status = 'superseded';
  return Object.assign(release, { status: 'current', note, author, updatedAt: new Date().toISOString(), baseline: replaced.content });
}

/** Publishes a superseded release again, as a new version that restores it. */
export function restoreRelease(release: ReleaseRecord, note: string, author: string): ReleaseRecord {
  const version = nextVersionOf(release.benchmarkId);
  const restored: ReleaseRecord = {
    id: releaseIdOf(release.benchmarkId, version), benchmarkId: release.benchmarkId, version, status: 'draft', author,
    updatedAt: new Date().toISOString(), restoresVersion: release.version, content: structuredClone(release.content), baseline: release.content,
  };
  storedReleasesOf(release.benchmarkId).push(restored);
  return makeCurrent(restored, note, author);
}

export function discardDraft(draft: ReleaseRecord): void {
  store.set(benchmarkOf(draft.benchmarkId), storedReleasesOf(draft.benchmarkId).filter(release => release !== draft));
}
