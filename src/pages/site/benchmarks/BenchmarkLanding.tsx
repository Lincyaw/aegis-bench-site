import { clsx } from 'clsx';
import type { MDXComponents, MDXContent } from 'mdx/types';
import { Article } from '../../../articles/Article';
import { BenchmarkCitation, LeaderboardBlock, RecentRunsBlock } from '../../../articles/benchmarkBlocks';
import { HeroBlock, SceneBlock, TaskRunsBlock, TasksBlock, TrajectoryBlock } from '../../../articles/landingBlocks';
import { RunCard, RunNumber } from '../../../articles/runBlocks';
import styles from './BenchmarkSite.module.css';

const LANDING_BLOCKS = {
  Hero: HeroBlock, Scene: SceneBlock, Tasks: TasksBlock, TaskRuns: TaskRunsBlock, Trajectory: TrajectoryBlock,
  Leaderboard: LeaderboardBlock, RecentRuns: RecentRunsBlock, Citation: BenchmarkCitation, RunCard, RunNumber,
};

/** The home document owns the whole page body. Only a reused catalogue introduction needs a default header. */
export function BenchmarkLanding({ Content, introduction, blocks }: {
  Content: MDXContent; introduction?: boolean; blocks?: MDXComponents;
}) {
  return (
    <div className={clsx('page', styles.landing)}>
      {introduction && <HeroBlock><SceneBlock /></HeroBlock>}
      <Article Content={Content} blocks={{ ...LANDING_BLOCKS, ...blocks }} />
    </div>
  );
}
