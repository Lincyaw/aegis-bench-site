import type { TFunction } from 'i18next';
import type { RunDetail } from '../../api/types';
import type { Fact } from '../../ui/content';
import { TextLink } from '../../ui/controls';
import { NO_VALUE, formatCost } from '../result/presentation';

/** Use the same rows for a single result and for aligned columns in a comparison. */
export function performanceFacts(t: TFunction, { performance, metrics }: Pick<RunDetail, 'performance' | 'metrics'>): Fact[] {
  const place = performance ? `${performance.rank} / ${performance.participants}` : NO_VALUE;
  const cost = formatCost(metrics.cost);
  return [
    { label: t('scorecard.placement'), value: performance?.tied ? t('scorecard.tied', { place }) : place },
    { label: t('scorecard.pairwise'), value: performance ? (performance.pairwiseScore * 100).toFixed(2) : NO_VALUE },
    { label: t('scorecard.cost'), value: performance?.costEstimated ? `${cost} · ${t('scorecard.estimate')}` : cost },
    { label: t('scorecard.output'), value: metrics.outputTokens?.toLocaleString('en-US') ?? NO_VALUE },
    { label: t('scorecard.calls'), value: performance?.calls ?? NO_VALUE },
    { label: t('scorecard.replay'), value: performance?.replayUrl
      ? <TextLink href={performance.replayUrl} external>{t('scorecard.openReplay')}</TextLink> : NO_VALUE },
  ];
}
