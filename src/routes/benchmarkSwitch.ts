import { matchPath } from 'react-router-dom';
import type { ConsoleRunQuery, ConsoleTaskQuery } from '../api/types';
import { pathWithSearch } from './address';
import { CONSOLE_ROUTES, benchmarkSectionOf, benchmarkSectionPath, type BenchmarkSectionId } from './console';

/**
 * The parameters of each section's own page that mean the same in every benchmark: the choice of a closed set and an
 * order. A search, which matches one benchmark's task titles, an id of one benchmark's tasks, tags, models or harnesses,
 * and a list's page, which another benchmark's list need not reach, stay behind.
 */
const KEPT_ACROSS_BENCHMARKS: { readonly [Section in BenchmarkSectionId]: readonly string[] } = {
  overview: [],
  tasks: ['spread', 'order'] satisfies (keyof ConsoleTaskQuery)[],
  construction: [],
  runs: ['outcome', 'review'] satisfies (keyof ConsoleRunQuery)[],
  models: [],
  analysis: [],
  collections: [],
  reports: [],
  releases: [],
};

/**
 * The page another benchmark opens in place of the console page being read: the same section, filtered and ordered as
 * the section's own page was wherever that means the same in every benchmark. A page within a section, such as a run's,
 * is one benchmark's thing, so the other benchmark opens the section alone; outside a benchmark, its overview.
 */
export function benchmarkSwitchPath(benchmarkId: string, path: string, search: URLSearchParams): string {
  const section = benchmarkSectionOf(path) ?? 'overview';
  const kept = new URLSearchParams();
  if (matchPath(CONSOLE_ROUTES[section === 'overview' ? 'benchmark' : section], path)) {
    for (const name of KEPT_ACROSS_BENCHMARKS[section]) {
      const value = search.get(name);
      if (value !== null) {
        kept.set(name, value);
      }
    }
  }
  return pathWithSearch(benchmarkSectionPath(benchmarkId, section), kept);
}
