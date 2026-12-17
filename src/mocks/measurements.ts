import type { Performance, Placement, RunFact, RunFile } from '../api/types';

/** Compare the participant with each opponent, including draws at any rank. */
export function pairwiseScore({ rank, opponents }: Placement): number {
  if (opponents.length === 0) {
    throw new Error('a placement must include at least one opponent');
  }
  return opponents.reduce((sum, other) => sum + (rank < other ? 1 : rank === other ? 0.5 : 0), 0) / opponents.length;
}

export function sumOf(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

/** Built-in single-run scorers read index facts only. A missing observation stays absent. */
export interface Measurement {
  read: (fact: RunFact) => number | undefined;
  estimated?: (fact: RunFact) => boolean;
}

export const MEASUREMENTS: Record<string, Measurement> = {
  score: { read: fact => fact.score },
  cost: { read: fact => fact.cost, estimated: fact => fact.costEstimated === true },
  steps: { read: fact => fact.steps },
  firstPlace: { read: ({ placement }) => placement && Number(placement.rank === 1) },
  pairwiseScore: { read: ({ placement }) => placement && pairwiseScore(placement) },
  outputTokens: { read: ({ callOutputs }) => callOutputs?.length ? sumOf(callOutputs) : undefined },
  callCount: { read: ({ callOutputs }) => callOutputs?.length || undefined },
  outputVariance: {
    read: ({ callOutputs }) => {
      if (!callOutputs?.length) {
        return undefined;
      }
      const mean = sumOf(callOutputs) / callOutputs.length;
      return sumOf(callOutputs.map(count => (count - mean) ** 2)) / callOutputs.length;
    },
  },
};

/** An explicit namespace distinguishes an unmetered input from a misspelt scorer id. */
export function measurementOf(source: string): Measurement {
  if (Object.hasOwn(MEASUREMENTS, source)) {
    return MEASUREMENTS[source];
  }
  const prefix = 'measurements.';
  const key = source.slice(prefix.length);
  if (!source.startsWith(prefix) || !key) {
    throw new Error(`unknown scoring source ${source}`);
  }
  return { read: ({ measurements }) => measurements && Object.hasOwn(measurements, key) ? measurements[key] : undefined };
}

/** Only the designated public events, never the trajectory's private fields. */
export function performanceOf(fact: RunFact, run: RunFile): Performance | undefined {
  const { placement, callOutputs, costEstimated } = fact;
  if (!placement) {
    return undefined;
  }
  const { rank, opponents } = placement;
  return {
    rank, participants: opponents.length + 1, tied: opponents.includes(rank), pairwiseScore: pairwiseScore(placement),
    calls: callOutputs?.length || undefined, costEstimated, replayUrl: run.replayUrl,
  };
}
