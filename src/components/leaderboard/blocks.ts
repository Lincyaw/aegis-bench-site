import type { ComponentType } from 'react';
import type { LeaderboardBlockType } from '../../api/types';
import { MetricBars, MetricTable, type MetricBlockProps } from './MetricBlocks';

export const LEADERBOARD_BLOCKS: Record<LeaderboardBlockType, ComponentType<MetricBlockProps>> = {
  metricBars: MetricBars,
  metricTable: MetricTable,
};
