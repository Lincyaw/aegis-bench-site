import { useTranslation } from 'react-i18next';
import type { AnnotationCategory, ModelRef } from '../../api/types';
import { Legend, LegendGroup, LegendRow } from '../../ui/legend';
import { VendorBadge } from '../model/ModelBadge';
import { OutcomeText } from '../run/Outcome';
import { AnnotationTag } from '../trajectory/AnnotatedTrajectory';
import { numeralAt } from './comparison';
import { DifferenceDot, FailedTint, RunNumeral } from './ComparisonTable';
import { SameAsTag } from './ResultBlocks';

/** Where the browser keeps that the reader has seen the comparison's legend. */
export const COMPARISON_LEGEND_KEY = 'aegis.legend.comparison';

/**
 * What the comparison's marks mean, each drawn as the comparison draws it: a run's numeral and its model's vendor,
 * shown with the vendor of `model`; the marks of the changes and the checks; and the labels annotators give the
 * trajectories' steps, when the benchmark declares any.
 */
export function ComparisonLegend({ storageKey, model, categories, target }: {
  storageKey: string; model: ModelRef; categories: AnnotationCategory[]; target: HTMLElement | null;
}) {
  const { t } = useTranslation();
  const first = numeralAt(0);
  return (
    <Legend storageKey={storageKey} size="small" target={target}>
      <LegendGroup caption={t('compare.legend.runs')}>
        <LegendRow mark={<RunNumeral numeral={first} />}>{t('compare.legend.numeral')}</LegendRow>
        <LegendRow mark={<VendorBadge model={model} />}>{t('compare.legend.vendor')}</LegendRow>
      </LegendGroup>
      <LegendGroup caption={t('compare.legend.items')}>
        <LegendRow mark={<DifferenceDot />}>{t('compare.legend.differs')}</LegendRow>
        <LegendRow mark={<SameAsTag numeral={first} />}>{t('compare.legend.sameAs', { run: first })}</LegendRow>
        <LegendRow mark={<OutcomeText outcome="passed">{t('runs.outcome.passed')}</OutcomeText>}>{t('compare.legend.passed')}</LegendRow>
        <LegendRow mark={<FailedTint><OutcomeText outcome="failed">{t('runs.outcome.failed')}</OutcomeText></FailedTint>}>{t('compare.legend.failed')}</LegendRow>
      </LegendGroup>
      {categories.length > 0 && (
        <LegendGroup caption={t('compare.legend.annotations')}>
          {categories.map(category => <LegendRow key={category.id} mark={<AnnotationTag category={category} />}>{category.description}</LegendRow>)}
        </LegendGroup>
      )}
    </Legend>
  );
}
