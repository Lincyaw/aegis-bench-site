import { Suspense, type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { useTaskPages, useTaskRuns, useTrajectoryPage } from '../api/client';
import { ApiError } from '../api/errors';
import type { RunDetail } from '../api/types';
import { Introduction } from '../components/benchmark/Introduction';
import { TaskExamples, TaskRunExamples, TrajectoryExample } from '../components/benchmark/LandingExamples';
import { useBenchmarkLinks } from '../components/benchmark/links';
import { ObservationChain, StageScene } from '../components/lifecycle/StageScene';
import { Loading } from '../ui/content';
import { TextLink } from '../ui/controls';
import { useCurrentBenchmark } from './benchmarkContext';
import { RunBlock, RunSummary } from './runBlocks';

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
  return <Suspense fallback={<Loading />}><FirstTasks limit={limit} /></Suspense>;
}

export function FirstTasks({ limit }: { limit: number }) {
  const benchmark = useCurrentBenchmark();
  const links = useBenchmarkLinks(benchmark.id);
  const pages = useTaskPages(benchmark.id, '', undefined, undefined, limit);
  return <TaskExamples tasks={pages.data.pages[0]} links={links} />;
}

/** A task may leave the benchmark in a later release. Keep the rest of the home page available. */
export function TaskRunsBlock({ task }: { task: string }) {
  const { t } = useTranslation();
  const benchmark = useCurrentBenchmark();
  const links = useBenchmarkLinks(benchmark.id);
  return (
    <ErrorBoundary
      resetKeys={[benchmark.id, task]}
      fallbackRender={({ error }) => {
        if (error instanceof ApiError && error.status === 404) {
          return <p className="t-small c-muted">{t('benchmarkSite.missingTask', { task })} <TextLink to={links.runs()}>{t('benchmarkSite.allTasks')}</TextLink></p>;
        }
        throw error;
      }}
    >
      <Suspense fallback={<Loading />}><FeaturedTask task={task} /></Suspense>
    </ErrorBoundary>
  );
}

export function FeaturedTask({ task }: { task: string }) {
  const benchmark = useCurrentBenchmark();
  const links = useBenchmarkLinks(benchmark.id);
  const records = useTaskRuns(benchmark.id, task, undefined, undefined);
  return <TaskRunExamples records={records} links={links} resultsOnly={benchmark.resultsOnly} />;
}

/** Read only the excerpt on the landing page. The full viewer loads its own pages on demand. */
export function TrajectoryBlock({ run, from = 1 }: { run: string; from?: number }) {
  return <RunBlock run={run}>{detail => detail.resultsOnly ? <RunSummary detail={detail} /> : <TrajectoryExcerpt run={detail} from={from} />}</RunBlock>;
}

const EXCERPT_STEPS = 5;

export function TrajectoryExcerpt({ run, from }: { run: RunDetail; from: number }) {
  const links = useBenchmarkLinks(run.benchmark.id);
  const page = useTrajectoryPage(run.id, from - 1, EXCERPT_STEPS);
  return <TrajectoryExample run={run} page={page} links={links} />;
}
