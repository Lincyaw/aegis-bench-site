import type { TFunction } from 'i18next';
import type { ComparedRun, Locale } from '../../api/types';
import { formatResource } from '../run/resourceCosts';
import { resourceTotals } from '../run/resourceMetrics';

export const RESOURCE_ROWS = ['tokens', 'elapsedSeconds', 'requests', 'grants', 'accesses', 'totalBytes', 'resourceCost', 'tools'] as const;
type Row = (typeof RESOURCE_ROWS)[number];
interface Reading {
  value: number;
  details: [string, string | number][];
}

/** Tool requests include attempts that never reached the ledger. Keep their counts separate. */
export function readingsOf({ resources, resourceRequests, timing, outputTokens }: ComparedRun['metrics'], t: TFunction, locale: Locale): Partial<Record<Row, Reading>> {
  if (!resources) {
    return {};
  }
  const { inputTokens, cachedTokens, grants, totalCost, totalBytes, toolCalls } = resources;
  const { code, ok, refused, failed, accesses, grantCost } = resourceTotals(resources);
  const readings: Partial<Record<Row, Reading>> = {
    grants: { value: grants.length, details: [
      [t('console.run.usage.sourceCount'), code], [t('console.run.usage.handlerCount'), grants.length - code],
    ] },
    accesses: { value: accesses, details: [
      [t('console.run.usage.answered'), ok], [t('console.run.usage.refused'), refused], [t('console.run.usage.failed'), failed],
    ] },
    totalBytes: { value: totalBytes, details: [
      [t('console.run.usage.returned'), t('console.run.usage.bytes', { count: totalBytes })],
      ...grants.filter(grant => grant.bytes !== undefined).map((grant): [string, string] =>
        [grant.name, t('console.run.usage.bytes', { count: grant.bytes })]),
    ] },
    resourceCost: { value: totalCost, details: [
      [t('console.run.usage.grantFees'), grantCost], [t('console.run.usage.accessFees'), totalCost - grantCost],
    ] },
    tools: { value: toolCalls.reduce((sum, call) => sum + call.calls, 0), details: toolCalls.map(call =>
      [call.tool, t('console.run.usage.toolFailures', { total: call.calls, failed: call.failures })]) },
  };
  if (resourceRequests) {
    const details: Reading['details'] = [[t('console.run.usage.grants'), grants.length]];
    if (resourceRequests.failures !== undefined) {
      details.push([t('console.run.usage.unsuccessful'), resourceRequests.failures]);
    }
    readings.requests = { value: resourceRequests.calls, details };
  }
  if (inputTokens !== undefined && outputTokens !== undefined) {
    const details: Reading['details'] = [[t('console.run.usage.inputTokens'), inputTokens]];
    if (cachedTokens !== undefined) {
      details.push([t('console.run.usage.cached'), cachedTokens]);
    }
    details.push([t('console.run.usage.outputTokens'), outputTokens]);
    readings.tokens = { value: inputTokens + outputTokens, details };
  }
  if (timing) {
    readings.elapsedSeconds = { value: timing.elapsedSeconds, details: [
      [t('console.run.usage.axis.agentSeconds'), formatResource(locale, 'agentSeconds', timing.agentSeconds)],
      [t('console.run.usage.otherTime'), formatResource(locale, 'elapsedSeconds', timing.elapsedSeconds - timing.agentSeconds)],
    ] };
  }
  return readings;
}
