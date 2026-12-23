import type { ComponentType } from 'react';
import type { ComparisonBlock } from '../../api/types';
import { TrajectoryBlock } from '../trajectory/AnnotatedTrajectory';
import type { BlockProps } from './comparison';
import { Checks, FileChanges, Reply } from './ResultBlocks';
import { DecisionComparison, PerformanceComparison } from './PerformanceBlocks';
import { ResourceComparison } from './ResourceComparison';

/**
 * Every block a comparison of a task's runs can be made of. A benchmark's configuration names the blocks and their
 * order, and the page looks each one up here; a new kind of task needs one more block here and nothing else.
 */
export const COMPARISON_BLOCKS: Record<ComparisonBlock, {
  Component: ComponentType<BlockProps>;
  marks: ('difference' | 'sameAs' | 'verdict')[];
}> = {
  resources: { Component: ResourceComparison, marks: ['difference'] },
  performance: { Component: PerformanceComparison, marks: [] },
  decisions: { Component: DecisionComparison, marks: ['difference'] },
  fileChanges: { Component: FileChanges, marks: ['difference', 'sameAs'] },
  checks: { Component: Checks, marks: ['difference', 'verdict'] },
  reply: { Component: Reply, marks: [] },
  trajectory: { Component: TrajectoryBlock, marks: [] },
};
