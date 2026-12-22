import type { ComponentType, ReactNode } from 'react';
import type { GradingBlock, GradingCheck, RunDetail } from '../../api/types';
import { ChecksGrading } from './RunDetail';
import { TrafficGrading } from './TrafficGrading';

/** What every block of a run's grading tab is given: the run, where its task's files open, and the item the tab has open. */
export interface GradingBlockProps {
  run: RunDetail;
  filePath: (path: string) => string;

  /** The check or the traffic class the tab has open */
  check: string | undefined;

  onCheck: (id: string | undefined) => void;
  checkDetail?: (check: GradingCheck) => ReactNode;

  /** Where a traffic class opens in the task's construction; the console gives it, the public site does not */
  constructionPath?: (trafficClass: string) => string;

  /** Opens an input in the Console's traffic view. */
  onTrafficInput?: (trafficClass: string, request: number) => void;
}

/**
 * Every block a run's grading tab can be made of. A benchmark's configuration names the blocks and their order, and
 * the tab looks each one up here; a new way of grading needs one more block here and nothing else.
 */
export const RUN_GRADING_BLOCKS: Record<GradingBlock, ComponentType<GradingBlockProps>> = {
  checks: ChecksGrading,
  traffic: TrafficGrading,
};
