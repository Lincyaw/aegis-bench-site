import { Suspense, type ReactNode } from 'react';
import { useTaskPages, useTrajectoryPage } from '../api/client';
import type { RunDetail } from '../api/types';
import { Introduction } from '../components/benchmark/Introduction';
import { TaskExamples, TrajectoryExample } from '../components/benchmark/LandingExamples';
import { useBenchmarkLinks } from '../components/benchmark/links';
import { ObservationChain, StageScene } from '../components/lifecycle/StageScene';
import { Loading } from '../ui/content';
import { useCurrentBenchmark } from './benchmarkContext';
import { RunBlock } from './runBlocks';

export function HeroBlock({ title, summary, children }: { title?: string; summary?: string; children?: ReactNode }) {
  const benchmark = useCurrentBenchmark();
  const links = useBenchmarkLinks(benchmark.id);
  return <Introduction benchmark={benchmark} links={links} title={title} summary={summary}>{children}</Introduction>;
}

export function SceneBlock() {
  const benchmark = useCurrentBenchmark();
  return benchmark.observationChain?.length ? <ObservationChain events={benchmark.observationChain} /> : <StageScene stageId={benchmark.stage.id} />;
}

export function TasksBlock({ limit = 4 }: { limit?: number }) {
  const benchmark = useCurrentBenchmark();
  const links = useBenchmarkLinks(benchmark.id);
  const pages = useTaskPages(benchmark.id, '', undefined, undefined, limit);
  return <TaskExamples tasks={pages.data.pages[0].items} links={links} />;
}

/** Read only the excerpt on the landing page. The full viewer loads its own pages on demand. */
export function TrajectoryBlock({ run, from = 1 }: { run: string; from?: number }) {
  return (
    <RunBlock run={run}>
      {detail => <Suspense fallback={<Loading />}><TrajectoryExcerpt run={detail} from={from} /></Suspense>}
    </RunBlock>
  );
}

const EXCERPT_STEPS = 5;

export function TrajectoryExcerpt({ run, from }: { run: RunDetail; from: number }) {
  const links = useBenchmarkLinks(run.benchmark.id);
  const page = useTrajectoryPage(run.id, from - 1, EXCERPT_STEPS);
  return <TrajectoryExample run={run} page={page} links={links} />;
}
