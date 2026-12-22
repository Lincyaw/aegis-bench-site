import type { ChangelogEntry, Locale, ReleaseOverview, RevisionChange, Workbench } from '../api/types';
import { benchmarkOf, benchmarkRef, hasPublishedBenchmark } from './benchmarks';
import { revisionsOf } from './consoleTasks';
import { openedIndexes } from './records';
import { consoleBenchmarkOf, pendingWorkOf, resultCountsOf } from './results';
import { currentReleaseOf, draftOf, releaseSummaryOf, releasesOf } from './releases';

/* The console's workspace: every benchmark at a glance, every release, and every task's versions. */

/** Publications the overview and the workbench list, newest first. */
export const RECENT_RELEASE_COUNT = 6;

export function recentReleases() {
  return openedIndexes().catalog.benchmarks.flatMap(benchmarkId => releasesOf(benchmarkId)).filter(release => release.status !== 'draft')
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, RECENT_RELEASE_COUNT).map(releaseSummaryOf);
}

export function releaseOverview(): ReleaseOverview {
  return {
    benchmarks: openedIndexes().catalog.benchmarks.filter(hasPublishedBenchmark).map(benchmarkId => {
      const draft = draftOf(benchmarkId);
      return { benchmark: benchmarkRef(benchmarkId), current: releaseSummaryOf(currentReleaseOf(benchmarkId)), ...(draft && { draft: releaseSummaryOf(draft) }) };
    }),
    recent: recentReleases(),
  };
}

export function workbenchOf(locale: Locale): Workbench {
  const benchmarks = openedIndexes().catalog.benchmarks.map(benchmarkId => {
    const benchmark = consoleBenchmarkOf(benchmarkId, locale);
    const totals = resultCountsOf(benchmarkOf(benchmarkId).runs);
    const draft = draftOf(benchmarkId);
    return {
      benchmark, unreviewedFailures: pendingWorkOf('unreviewedFailures', totals), executionFailures: pendingWorkOf('executionFailures', totals),
      ...(benchmark.published && { current: releaseSummaryOf(currentReleaseOf(benchmarkId)) }), ...(draft && { draft: releaseSummaryOf(draft) }),
    };
  });
  return {
    benchmarks,
    totals: {
      drafts: benchmarks.filter(row => row.draft).length,
      unreviewedFailures: benchmarks.reduce((sum, row) => sum + row.unreviewedFailures.count, 0),
      executionFailures: benchmarks.reduce((sum, row) => sum + row.executionFailures.count, 0),
    },
    recentReleases: recentReleases(),
  };
}

/** Count the workspace once, retaining only matching revisions for sorting and paging. */
export function changelogOf(benchmark: string, change: RevisionChange | undefined, search: string) {
  const query = search.trim().toLowerCase();
  const entries: ChangelogEntry[] = [];
  let overall = 0;
  for (const benchmarkId of openedIndexes().catalog.benchmarks) {
    for (const task of benchmarkOf(benchmarkId).tasks) {
      const revisions = revisionsOf(benchmarkId, task);
      overall += revisions.length;
      if (benchmark && benchmarkId !== benchmark) {
        continue;
      }
      for (const revision of revisions) {
        const fields = [task.id, task.title, revision.version, revision.author, revision.note];
        if ((!change || change === revision.change) && (!query || fields.some(value => value?.toLowerCase().includes(query)))) {
          entries.push({ benchmark: benchmarkRef(benchmarkId), task: { id: task.id, title: task.title }, revision });
        }
      }
    }
  }
  entries.sort((a, b) => b.revision.registeredAt.localeCompare(a.revision.registeredAt));
  return { entries, overall };
}
