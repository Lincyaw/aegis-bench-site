import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { runOutcomeValues } from '../../api/schema';
import type { IconButtonSize } from '../../ui/controls';
import { Legend, LegendGroup, LegendRow } from '../../ui/legend';
import { OutcomeDot } from './Outcome';

/** Where the browser keeps that the reader has seen the legend of runs' outcomes. */
export const OUTCOME_LEGEND_KEY = 'aegis.legend.outcome';

/**
 * What a run's outcome dot means, and that a run whose execution failed is not counted; `children` adds the groups of
 * the other marks the part shows, such as those of its run timelines.
 */
export function OutcomeLegend({ storageKey, size, className, children, target }: {
  storageKey: string; size?: IconButtonSize; className?: string; children?: ReactNode; target?: HTMLElement | null;
}) {
  const { t } = useTranslation();
  return (
    <Legend storageKey={storageKey} size={size} className={className} target={target}>
      <LegendGroup caption={t('runs.legend.outcome')}>
        {runOutcomeValues.map(outcome => (
          <LegendRow key={outcome} mark={<OutcomeDot outcome={outcome} />}>
            {t(`runs.outcome.${outcome}`)}
            {outcome === 'executionFailed' && <span className="c-faint">{t('runs.notCounted')}</span>}
          </LegendRow>
        ))}
      </LegendGroup>
      {children}
    </Legend>
  );
}
