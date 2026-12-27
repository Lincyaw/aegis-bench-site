import type { TFunction } from 'i18next';
import type { Stage } from '../../api/types';
import { catalogueLinks } from '../../routes/benchmarkLinks';
import { BENCHMARKS_PATH, stagePath } from '../../routes/site';
import type { Crumb } from '../../ui/navigation';
import { stageName } from '../result/presentation';

/** The benchmark's own heading names it. Only deeper pages need its link in the trail. */
export function benchmarkCrumbs(t: TFunction, benchmark: { id: string; name: string; stage: Pick<Stage, 'id' | 'name'> }, below: Crumb[] = [], links = catalogueLinks(benchmark.id)): Crumb[] {
  if (links.entry === 'standalone') {
    return [{ label: benchmark.name, to: links.home }, ...below];
  }
  return [
    { label: t('site.nav.benchmarks'), to: BENCHMARKS_PATH },
    { label: stageName(benchmark.stage), to: stagePath(benchmark.stage.id) },
    ...(below.length ? [{ label: benchmark.name, to: links.home }] : []),
    ...below,
  ];
}
