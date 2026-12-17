import { useTranslation } from 'react-i18next';
import type { TaskComparison } from '../../api/types';
import { Legend, LegendGroup, LegendRow } from '../../ui/legend';
import { VendorBadge } from '../model/ModelBadge';
import { OutcomeText } from '../run/Outcome';
import { AnnotationTag } from '../trajectory/AnnotatedTrajectory';
import { COMPARISON_BLOCKS } from './blocks';
import { numeralAt } from './comparison';
import { DifferenceDot, FailedTint, RunNumeral } from './ComparisonTable';
import { SameAsTag } from './ResultBlocks';

/** Where the browser keeps that the reader has seen the comparison's legend. */
export const COMPARISON_LEGEND_KEY = 'aegis.legend.comparison';

/** Only explain marks used by the blocks in this comparison. */
export function ComparisonLegend({ storageKey, comparison, target }: {
  storageKey: string; comparison: TaskComparison; target: HTMLElement | null;
}) {
  const { t } = useTranslation();
  const first = numeralAt(0);
  const { categories, blocks, runs } = comparison;
  const marks = new Set(blocks.flatMap(block => COMPARISON_BLOCKS[block].marks));
  return (
    <Legend storageKey={storageKey} size="small" target={target}>
      <LegendGroup caption={t('compare.legend.runs')}>
        <LegendRow mark={<RunNumeral numeral={first} />}>{t('compare.legend.numeral')}</LegendRow>
        <LegendRow mark={<VendorBadge model={runs[0].model} />}>{t('compare.legend.vendor')}</LegendRow>
      </LegendGroup>
      {marks.size > 0 && (
        <LegendGroup caption={t('compare.legend.items')}>
          {marks.has('difference') && <LegendRow mark={<DifferenceDot />}>{t('compare.legend.differs')}</LegendRow>}
          {marks.has('sameAs') && <LegendRow mark={<SameAsTag numeral={first} />}>{t('compare.legend.sameAs', { run: first })}</LegendRow>}
          {marks.has('verdict') && (
            <>
              <LegendRow mark={<OutcomeText outcome="passed">{t('runs.outcome.passed')}</OutcomeText>}>{t('compare.legend.passed')}</LegendRow>
              <LegendRow mark={<FailedTint><OutcomeText outcome="failed">{t('runs.outcome.failed')}</OutcomeText></FailedTint>}>{t('compare.legend.failed')}</LegendRow>
            </>
          )}
        </LegendGroup>
      )}
      {categories.length > 0 && (
        <LegendGroup caption={t('compare.legend.annotations')}>
          {categories.map(category => <LegendRow key={category.id} mark={<AnnotationTag category={category} />}>{category.description}</LegendRow>)}
        </LegendGroup>
      )}
    </Legend>
  );
}
