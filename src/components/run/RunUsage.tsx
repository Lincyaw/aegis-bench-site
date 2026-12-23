import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { ConsoleRunDetail } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { HintedHeading, StatTile, StatTiles } from '../../ui/content';
import table from '../../ui/table.module.css';
import { formatCost } from '../result/presentation';
import { GrantedResources, ResourceSummary } from './ResourceUsage';
import { formatResource } from './resourceCosts';
import styles from './RunUsage.module.css';

/** What the run consumed: tokens, cost and calls, and how often it called each tool. */
export function RunUsageTab({ run, onStep }: { run: Pick<ConsoleRunDetail, 'metrics' | 'usage'>; onStep?: (step: number) => void }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { usage, metrics } = run;
  return (
    <div className={styles.tab}>
      <StatTiles>
        {metrics.resources && <ResourceSummary usage={metrics.resources} />}
        {metrics.timing && (
          <StatTile label={t('console.run.usage.axis.elapsedSeconds')} value={formatResource(locale, 'elapsedSeconds', metrics.timing.elapsedSeconds)}
            about={t('console.run.usage.chart.elapsedSeconds')}
            note={`${t('console.run.usage.axis.agentSeconds')} · ${formatResource(locale, 'agentSeconds', metrics.timing.agentSeconds)}`} />
        )}
        {metrics.resources && usage.inputTokens !== undefined && metrics.outputTokens !== undefined && (
          <StatTile label={t('console.run.usage.axis.tokens')} value={groupedNumber(locale, usage.inputTokens + metrics.outputTokens)}
            about={t('console.run.usage.chart.tokens')} />
        )}
        {usage.inputTokens !== undefined && (
          <StatTile label={t('console.run.usage.inputTokens')} value={groupedNumber(locale, usage.inputTokens)} note={usage.cachedTokens === undefined ? undefined : t('console.run.usage.cachedTokens', { tokens: groupedNumber(locale, usage.cachedTokens) })} />
        )}
        {metrics.outputTokens !== undefined && <StatTile label={t('console.run.usage.outputTokens')} value={groupedNumber(locale, metrics.outputTokens)} />}
        {metrics.cost !== undefined && <StatTile label={t('console.run.usage.cost')} value={formatCost(metrics.cost)} />}
        {usage.modelCalls !== undefined && <StatTile label={t('console.run.usage.modelCalls')} value={groupedNumber(locale, usage.modelCalls)} />}
      </StatTiles>
      <section className={styles.tab}>
        <HintedHeading rank="h2" className="t-heading" title={t('console.run.usage.tools')} about={t('console.run.usage.note')} />
        <div className={clsx(table.table, styles.tools)} role="table" aria-label={t('console.run.usage.tools')}>
          <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
            <span role="columnheader">{t('console.run.usage.column.tool')}</span>
            <span role="columnheader">{t('console.run.usage.column.calls')}</span>
            <span role="columnheader">{t('console.run.usage.column.failures')}</span>
          </div>
          {usage.toolCalls.map(tool => (
            <div key={tool.tool} className={table.row} role="row">
              <span role="cell" className="t-mono">{tool.tool}</span>
              <span role="cell" className="t-numeric">{tool.calls}</span>
              <span role="cell" className={clsx('t-numeric', tool.failures > 0 ? 'c-bad' : 'c-faint')}>{tool.failures}</span>
            </div>
          ))}
        </div>
      </section>
      {metrics.resources && <GrantedResources usage={metrics.resources} onStep={onStep} />}
    </div>
  );
}
