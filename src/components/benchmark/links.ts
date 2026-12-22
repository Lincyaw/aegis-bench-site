import { createContext, useContext } from 'react';
import { catalogueLinks, type BenchmarkLinks } from '../../routes/benchmarkLinks';

/** Only the independent layout binds all of its children to one benchmark. */
export const BenchmarkSiteContext = createContext<BenchmarkLinks | null>(null);

export function useBenchmarkLinks(benchmarkId: string): BenchmarkLinks {
  return useContext(BenchmarkSiteContext) ?? catalogueLinks(benchmarkId);
}
