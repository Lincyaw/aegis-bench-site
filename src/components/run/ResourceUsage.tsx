import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { HintedHeading, StatTile } from '../../ui/content';
import { TextLink } from '../../ui/controls';
import table from '../../ui/table.module.css';
import { formatSize } from '../task/files';
import { resourceTotals, type Usage } from './resourceMetrics';
import styles from './ResourceUsage.module.css';

/** A tool invocation can stop before it reaches the data handler. The ledger counts actual accesses. */
export function ResourceSummary({ usage }: { usage: Usage }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { grants } = usage;
  const { code, ok, refused, failed, grantCost, accesses } = resourceTotals(usage);
  return (
    <>
      <StatTile label={t('console.run.usage.grants')} value={grants.length}
        note={t('console.run.usage.grantedKinds', { code, data: grants.length - code })} />
      <StatTile label={t('console.run.usage.accesses')} value={groupedNumber(locale, accesses)}
        note={t('console.run.usage.outcomes', { ok, refused, failed })} about={t('console.run.usage.accessNote')} />
      <StatTile label={t('console.run.usage.returned')} value={formatSize(usage.totalBytes)}
        note={t('console.run.usage.bytes', { count: usage.totalBytes })} />
      <StatTile label={t('console.run.usage.resourceCost')} value={groupedNumber(locale, usage.totalCost)}
        about={t('console.run.usage.costsNote')}
        note={t('console.run.usage.splitCost', { grant: groupedNumber(locale, grantCost), access: groupedNumber(locale, usage.totalCost - grantCost) })} />
    </>
  );
}

export function GrantedResources({ usage, onStep }: { usage: Usage; onStep?: (step: number) => void }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const title = t('console.run.usage.resourceList');
  return (
    <section className={styles.section}>
      <HintedHeading rank="h2" className="t-heading" title={title} about={t('console.run.usage.grantNote')} />
      <div className={clsx(table.table, styles.resources)} role="table" aria-label={title}>
        <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
          <span role="columnheader">{t('console.run.usage.resource')}</span>
          <span role="columnheader">{t('console.run.usage.visits')}</span>
          <span role="columnheader">{t('console.run.usage.volume')}</span>
          <span role="columnheader">{t('console.run.usage.fees')}</span>
        </div>
        {usage.grants.map(grant => {
          const { step, kind, refused = 0, failed = 0 } = grant;
          const handler = kind === 'handler';
          return (
            <div key={grant.name} className={table.row} role="row">
              <div className={styles.resource} role="cell">
                <span className="t-mono">{grant.name}</span>
                <div className={clsx(styles.meta, 't-micro c-muted')}>
                  <span>{t(handler ? 'console.run.usage.handler' : 'console.run.usage.source')}</span>
                  {onStep && step !== undefined && <TextLink onClick={() => onStep(step)}>{t('console.run.usage.step', { step })}</TextLink>}
                  {(refused > 0 || failed > 0) && <span className="c-bad">{t('console.run.usage.issues', { refused, failed })}</span>}
                </div>
              </div>
              <span role="cell" className="t-numeric">{handler ? (grant.answered ?? 0) + refused + failed : '—'}</span>
              <span role="cell" className="t-numeric" title={grant.bytes === undefined ? undefined : t('console.run.usage.bytes', { count: grant.bytes })}>
                {grant.bytes === undefined ? '—' : formatSize(grant.bytes)}
              </span>
              <span role="cell" className="t-numeric">{groupedNumber(locale, grant.grantCost + (grant.accessCost ?? 0))}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
