import { clsx } from 'clsx';
import { Document } from '../../../articles/Document';
import { BenchmarkCitation, LeaderboardBlock, RecentRunsBlock } from '../../../articles/benchmarkBlocks';
import { useCurrentBenchmark } from '../../../articles/benchmarkContext';
import { HeroBlock, SceneBlock, TaskRunsBlock, TasksBlock, TrajectoryBlock } from '../../../articles/landingBlocks';
import { benchmarkDocumentPath, benchmarkLandingPath } from '../../../articles/library';
import { RunCard, RunNumber } from '../../../articles/runBlocks';
import { useLocale } from '../../../i18n/localeContext';
import styles from './BenchmarkSite.module.css';

const LANDING_BLOCKS = {
  Hero: HeroBlock, Scene: SceneBlock, Tasks: TasksBlock, TaskRuns: TaskRunsBlock, Trajectory: TrajectoryBlock,
  Leaderboard: LeaderboardBlock, RecentRuns: RecentRunsBlock, Citation: BenchmarkCitation, RunCard, RunNumber,
};

/** With no custom landing document, the existing introduction remains available in its own navigation. */
export function BenchmarkHomePage() {
  const benchmark = useCurrentBenchmark();
  const locale = useLocale();
  const landing = benchmarkLandingPath(benchmark.id, locale);
  return (
    <div className={clsx('page', styles.landing)}>
      {!landing && <HeroBlock><SceneBlock /></HeroBlock>}
      <Document path={landing ?? benchmarkDocumentPath(benchmark.id, locale)} blocks={LANDING_BLOCKS} />
    </div>
  );
}
