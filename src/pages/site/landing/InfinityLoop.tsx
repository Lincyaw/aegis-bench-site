import { type ReactNode, useState } from 'react';
import { useBenchmarks, useStages } from '../../../api/client';
import { LifecycleIntro, LoopContent, StagePanel } from '../../../components/landing/LandingSections';
import { benchmarksAt } from '../../../components/lifecycle/stages';
import { SiteLayout } from '../SiteLayout';

export { Hero, Panel, Pair, Closing } from '../../../components/landing/LandingSections';

export function Layout({ children }: { children: ReactNode }) {
  return <SiteLayout><LoopContent>{children}</LoopContent></SiteLayout>;
}

/** Start on a stage with published results. The tour still visits every stage in catalogue order. */
export function Lifecycle({ title, edition }: { title: string; edition?: string }) {
  const stages = useStages();
  const benchmarks = useBenchmarks();
  const [selected, setSelected] = useState<string>();
  const current = stages.find(stage => stage.id === selected) ?? stages.find(stage => stage.benchmarks.length) ?? stages[0];
  if (!current) {
    return null;
  }
  const updatedOn = benchmarks.reduce<string | undefined>((latest, benchmark) => !latest || benchmark.updatedOn > latest ? benchmark.updatedOn : latest, undefined);
  return (
    <>
      <LifecycleIntro title={title} stages={stages} current={current} onSelect={stage => setSelected(stage.id)} />
      <StagePanel stage={current} benchmarks={benchmarksAt(current, benchmarks)} edition={edition} updatedOn={updatedOn} />
    </>
  );
}
