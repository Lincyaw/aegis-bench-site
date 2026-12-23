import type { MDXContent } from 'mdx/types';
import type { ReactElement, ReactNode } from 'react';

export type Locale = 'zh-CN' | 'en';
export type LandingPage = MDXContent;

/** Public options owned by the repository of a single benchmark. */
export interface BenchmarkConfig {
  /** Defaults to the name in benchmark.json. */
  name?: string;
  /** Path in the project's public assets directory. */
  logo?: string;
  /** Ordered tabs. Omitting a tab keeps its shared links working. */
  navigation?: readonly ('home' | 'runs' | 'leaderboard')[];
  /** Where the Aegis Bench mark leads. Omit to run without a catalogue. */
  hubUrl?: string | Partial<Record<Locale, string>>;
  /** By default a shared link uses the current published summary. */
  description?: Partial<Record<Locale, string>>;
}

export function startBenchmark(config: BenchmarkConfig, landing: Partial<Record<Locale, LandingPage>>, base: string): Promise<void>;
export function useLocale(): Locale;
export function useCurrentBenchmark(): {
  id: string;
  name: string;
  version: string;
  summary: string;
  taskCount: number;
  combinationCount: number;
  runsPerTask: number;
  runsPerTaskVariants?: number[];
  resultsOnly?: boolean;
  updatedOn: string;
};

export function Hero(props: { title?: string; summary?: string; children?: ReactNode }): ReactElement;
export function Scene(): ReactElement;
export function Tasks(props: { limit?: number }): ReactElement;
export function TaskRuns(props: { task: string }): ReactElement;
export function Trajectory(props: { run: string; from?: number }): ReactElement;
export function Leaderboard(props: { top?: number }): ReactElement;
export function ResourceFrontier(): ReactElement;
export function RecentRuns(): ReactElement;
export function RunCard(props: { run: string }): ReactElement;
export function RunNumber(props: { run: string; field: 'steps' | 'durationMinutes' | 'outputTokens' | 'cost' }): ReactElement;
