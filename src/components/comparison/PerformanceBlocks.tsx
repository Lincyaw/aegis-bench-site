import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { NO_VALUE } from '../result/presentation';
import { performanceFacts } from '../run/performanceFacts';
import { rowKeyOf, type BlockProps } from './comparison';
import { BlockHead, Cell, ExpansionRow, ItemRow } from './ComparisonTable';

export function PerformanceComparison({ comparison }: BlockProps) {
  const { t } = useTranslation();
  const columns = comparison.runs.map(run => ({ id: run.id, facts: performanceFacts(t, run) }));
  return (
    <>
      <BlockHead title={columns[0].facts[0].label} hint={t('scorecard.resultHint')}>
        {columns.map(column => <Cell key={column.id}><span className="t-label">{column.facts[0].value}</span></Cell>)}
      </BlockHead>
      {columns[0].facts.slice(1).map(({ label }, index) => (
        <ItemRow key={label} label={label} differs={false}>
          {columns.map(column => <Cell key={column.id}><span className="t-small">{column.facts[index + 1].value}</span></Cell>)}
        </ItemRow>
      ))}
    </>
  );
}

/** Align by decision order, even when one run ended earlier or took extra tool steps. */
export function DecisionComparison({ comparison, expanded, onExpand }: BlockProps) {
  const { t } = useTranslation();
  const { runs } = comparison;
  const length = Math.max(...runs.map(run => run.decisions?.length ?? 0));
  return (
    <>
      <BlockHead title={t('scorecard.decisions')} hint={t('scorecard.decisionHint')}>
        {runs.map(run => <Cell key={run.id}>{run.decisions ? t('scorecard.decisionTotal', { total: run.decisions.length }) : NO_VALUE}</Cell>)}
      </BlockHead>
      {Array.from({ length }, (_, index) => {
        const key = rowKeyOf('decision', String(index + 1));
        const open = expanded === key;
        const cells = runs.map(run => ({ id: run.id, decision: run.decisions?.[index] }));
        const differs = new Set(cells.map(({ decision }) => JSON.stringify([decision?.action, decision?.detail]))).size > 1;
        return (
          <Fragment key={key}>
            <ItemRow label={t('scorecard.decision', { index: index + 1 })} differs={differs} expanded={open} onToggle={() => onExpand(key)}>
              {cells.map(({ id, decision }) => <Cell key={id} tone={decision ? undefined : 'empty'}>{decision?.action ?? NO_VALUE}</Cell>)}
            </ItemRow>
            {open && (
              <ExpansionRow>
                {cells.map(({ id, decision }) => <Cell key={id}><code className="t-mono">{decision?.detail ?? NO_VALUE}</code></Cell>)}
              </ExpansionRow>
            )}
          </Fragment>
        );
      })}
    </>
  );
}
