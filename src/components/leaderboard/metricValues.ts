import type { Currency, MetricFormat, Scorecard } from '../../api/types';
import { NO_VALUE, formatCost, formatRate } from '../result/presentation';

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** Score fractions remain unrounded until rendering. */
export const METRIC_FORMATS: Record<MetricFormat, (value: number, currency: Currency) => string> = {
  percent: formatRate,
  points100: value => (value * 100).toFixed(2),
  number: value => number.format(value),
  currency: (value, currency) => formatCost({ amount: value, currency }),
  tokens: value => number.format(value),
};

export function formatMetric(value: number | undefined, format: MetricFormat, currency: Currency) {
  return value === undefined ? NO_VALUE : METRIC_FORMATS[format](value, currency);
}

/** CSV values are numeric in the displayed unit, with missing measurements and unranked references left blank. */
export function scorecardCsv(card: Scorecard): string {
  const headers = ['dataset', 'scoringVersion', 'group', 'simulated', 'kind', 'modelId', 'model', 'harnessId', 'harness', 'completed', 'expected'];
  const metrics = card.blocks.flatMap(({ metric }) => [
    metric, metric + '.unit', metric + '.rank', metric + '.eligible', metric + '.weight', metric + '.estimated',
  ]);
  const scope = [card.dataset, card.scoringVersion, card.group ?? '', card.simulated];
  const rows = card.entries.map(({ model, harness, completed, results }) => [
    ...scope, 'ranked', model.id, model.name, harness.id, harness.name, completed, card.expected,
    ...card.blocks.flatMap(({ metric, format }) => {
      const { value, rank, eligible, weight, estimated } = results[metric];
      return [displayValue(value, format), format === 'currency' ? card.currency : format, rank, eligible, weight, estimated];
    }),
  ]);
  for (const ref of card.references) {
    rows.push([
      ...scope, 'theoretical', ref.model.id, ref.model.name, '', '', '', '',
      ...card.blocks.flatMap(({ metric, format }) => [displayValue(ref.values[metric], format), format === 'currency' ? card.currency : format, '', '', '', '']),
    ]);
  }
  return '\uFEFF' + [[...headers, ...metrics], ...rows].map(row => row.map(value => {
    if (typeof value !== 'string') {
      return String(value ?? '');
    }
    const safe = /^\s*[=+@-]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
}

export function displayValue(value: number | undefined, format: MetricFormat) {
  return value !== undefined && (format === 'percent' || format === 'points100') ? Number((value * 100).toPrecision(15)) : value;
}
