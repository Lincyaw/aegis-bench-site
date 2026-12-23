import type { RunDetail } from '../../api/types';

export type Usage = NonNullable<RunDetail['metrics']['resources']>;

export function resourceTotals(usage: Usage) {
  const totals = { code: 0, ok: 0, refused: 0, failed: 0, grantCost: 0 };
  for (const grant of usage.grants) {
    totals.code += Number(grant.kind === 'code');
    totals.ok += grant.answered ?? 0;
    totals.refused += grant.refused ?? 0;
    totals.failed += grant.failed ?? 0;
    totals.grantCost += grant.grantCost;
  }
  return { ...totals, accesses: totals.ok + totals.refused + totals.failed };
}
