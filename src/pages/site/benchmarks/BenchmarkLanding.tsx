import { clsx } from 'clsx';
import type { MDXComponents, MDXContent } from 'mdx/types';
import { useEffect } from 'react';
import { Article } from '../../../articles/Article';
import { BenchmarkCitation, LeaderboardBlock, RecentRunsBlock, ResourceFrontierBlock } from '../../../articles/benchmarkBlocks';
import { HeroBlock, SceneBlock, TaskRunsBlock, TasksBlock, TrajectoryBlock } from '../../../articles/landingBlocks';
import { RunCard, RunNumber } from '../../../articles/runBlocks';
import styles from './BenchmarkSite.module.css';

const LANDING_BLOCKS = {
  Hero: HeroBlock, Scene: SceneBlock, Tasks: TasksBlock, TaskRuns: TaskRunsBlock, Trajectory: TrajectoryBlock,
  Leaderboard: LeaderboardBlock, ResourceFrontier: ResourceFrontierBlock, RecentRuns: RecentRunsBlock, Citation: BenchmarkCitation, RunCard, RunNumber,
};

/** The home document owns the whole page body. Only a reused catalogue introduction needs a default header. */
export function BenchmarkLanding({ Content, introduction, blocks }: {
  Content: MDXContent; introduction?: boolean; blocks?: MDXComponents;
}) {
  useEffect(() => {
    // The document can mount after the initial jump to a shared section. Preserve restored history positions.
    const fragment = location.hash.slice(1);
    if (!fragment || window.scrollY) {
      return;
    }
    try {
      document.getElementById(decodeURIComponent(fragment))?.scrollIntoView();
    } catch (error) {
      if (!(error instanceof URIError)) {
        throw error;
      }
      // A heading may contain a literal percent sign.
      document.getElementById(fragment)?.scrollIntoView();
    }
  }, []);
  return (
    <div className={clsx('page', styles.landing)}>
      {introduction && <HeroBlock><SceneBlock /></HeroBlock>}
      <Article Content={Content} blocks={{ ...LANDING_BLOCKS, ...blocks }} />
    </div>
  );
}
