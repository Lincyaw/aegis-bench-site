import type { ComponentType } from 'react';
import type { RunOutputBlock } from '../../api/types';
import { FinalReply, SubmittedFiles, type OutputBlockProps } from './OutputBlocks';
import { RunDecisions, RunPerformance } from './PerformanceBlocks';

/**
 * Every block a run's output tab can be made of. A benchmark's configuration names the blocks and their order, and
 * the tab looks each one up here; a new kind of output needs one more block here and nothing else.
 */
export const RUN_OUTPUT_BLOCKS: Record<RunOutputBlock, ComponentType<OutputBlockProps>> = {
  performance: RunPerformance,
  decisions: RunDecisions,
  fileChanges: SubmittedFiles,
  reply: FinalReply,
};
