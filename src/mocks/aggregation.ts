import type { Aggregation, MetricResult, RunFact, ScoringConfig, TaskRecord } from '../api/types';
import { measurementOf, sumOf } from './measurements';

export interface Observation {
  fact: RunFact;
  value: number;
  estimated?: boolean;
  dimensions?: TaskRecord['dimensions'];
}

/** The same evaluator serves a conventional one-score board and a configurable multi-metric one. */
export interface ScoringRules {
  primary: string;
  metrics: Record<string, Pick<ScoringConfig['metrics'][string], 'source' | 'aggregate'>>;
  aggregations?: ScoringConfig['aggregations'];
}

export const DEFAULT_SCORING: ScoringRules = {
  primary: 'score',
  metrics: { score: { source: 'score', aggregate: { type: 'mean' } } },
};

export type Aggregate = (observations: Observation[]) => MetricResult;
type Strategies = { [Config in Aggregation as Config['type']]: Config };

/** Bound both by the config's discriminator and by its parameter type. */
export const AGGREGATORS: { [K in keyof Strategies]: (config: Strategies[K]) => Aggregate } = {
  mean: () => rows => ({ value: balancedMean(rows, []), ...sampleCounts(rows) }),
  sum: () => rows => ({ value: sumOf(rows.map(row => row.value)), ...sampleCounts(rows) }),
  hierarchicalMean: ({ levels }) => rows => ({ value: balancedMean(rows, levels), ...sampleCounts(rows) }),
  weightedMean: ({ weight }) => weightedAggregate(weight, (value, w) => value * w),
  ratioOfSums: ({ denominator }) => weightedAggregate(denominator, value => value),
};

export function sampleCounts(rows: Observation[]) {
  return { eligible: rows.length, estimated: rows[0]?.estimated === undefined ? undefined : rows.filter(row => row.estimated).length };
}

/** Average siblings, not leaves. An unobserved group contributes neither a zero nor an extra denominator. */
export function balancedMean(rows: Observation[], levels: string[]): number {
  const [level, ...remaining] = levels;
  if (level === undefined) {
    return sumOf(rows.map(row => row.value)) / rows.length;
  }
  const groups = Map.groupBy(rows, row => {
    const value = row.dimensions?.[level];
    if (!value) {
      throw new Error(`${row.fact.taskId} is missing dimension ${level}`);
    }
    return value;
  });
  return sumOf([...groups.values()].map(group => balancedMean(group, remaining))) / groups.size;
}

/** Both sums use the same paired observations. A missing or zero weight cannot contribute a numerator. */
export function weightedAggregate(source: string, numerator: (value: number, weight: number) => number): Aggregate {
  const { read } = measurementOf(source);
  return rows => {
    let total = 0;
    let weight = 0;
    const paired: Observation[] = [];
    for (const row of rows) {
      const w = read(row.fact);
      if (w === undefined || w === 0) {
        continue;
      }
      if (w < 0) {
        throw new Error(`${row.fact.id} has a negative weight for ${source}`);
      }
      total += numerator(row.value, w);
      weight += w;
      paired.push(row);
    }
    return weight > 0 ? { value: total / weight, ...sampleCounts(paired), weight } : { eligible: 0 };
  };
}

export function aggregatorOf<K extends keyof Strategies>(config: Strategies[K] & { type: K }): Aggregate {
  if (!Object.hasOwn(AGGREGATORS, config.type)) {
    throw new Error(`unknown aggregation ${config.type}`);
  }
  return AGGREGATORS[config.type](config);
}

/** Compile the dataset's rules once per ranking, independently of the presentation blocks. */
export function metricsOf(config: ScoringRules, tasks: Map<string, TaskRecord>) {
  const metrics = Object.entries(config.metrics).map(([key, metric]) => {
    const { source, aggregate } = metric;
    const rule = typeof aggregate === 'string'
      ? config.aggregations && Object.hasOwn(config.aggregations, aggregate) && config.aggregations[aggregate]
      : aggregate;
    if (!rule) {
      throw new Error(`unknown aggregation ${JSON.stringify(aggregate)} on ${key}`);
    }
    return { key, ...measurementOf(source), combine: aggregatorOf(rule) };
  });
  return (facts: RunFact[]): Record<string, MetricResult> => Object.fromEntries(metrics.map(({ key, read, estimated, combine }) => {
    const rows = facts.flatMap(fact => {
      const value = read(fact);
      return value === undefined ? [] : [{ fact, value, estimated: estimated?.(fact), dimensions: tasks.get(fact.taskId)?.dimensions }];
    });
    return [key, rows.length ? combine(rows) : { eligible: 0 }];
  }));
}
