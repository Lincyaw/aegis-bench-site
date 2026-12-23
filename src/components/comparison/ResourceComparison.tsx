import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { TextLink } from '../../ui/controls';
import { NO_VALUE } from '../result/presentation';
import { formatResource } from '../run/resourceCosts';
import { RESOURCE_ROWS, readingsOf } from './resourceReadings';
import { rowKeyOf, type BlockProps } from './comparison';
import { BlockHead, Cell, ExpansionRow, ItemRow } from './ComparisonTable';
import styles from './ResourceComparison.module.css';

export function ResourceComparison({ comparison, expanded, onExpand, usagePath }: BlockProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const columns = comparison.runs.map(run => ({
    id: run.id, name: run.model.name, attempt: run.attempt, readings: readingsOf(run.metrics, t, locale),
    path: run.metrics.resources && usagePath?.(run.id),
  }));
  if (columns.every(column => !column.readings.grants)) {
    return null;
  }
  return (
    <>
      <BlockHead title={t('console.run.tab.usage')} hint={t('console.run.usage.compareNote')}>
        {columns.map(column => (
          <Cell key={column.id}>
            <span className={styles.head}>
              <span className="t-small">{column.name} · {t('compare.attempt', { attempt: column.attempt })}</span>
              {column.path && <TextLink className="t-micro" to={column.path}>{t('console.run.usage.openUsage')}</TextLink>}
            </span>
          </Cell>
        ))}
      </BlockHead>
      {RESOURCE_ROWS.map(row => {
        const key = rowKeyOf('usage', row);
        const cells = columns.map(column => ({ id: column.id, reading: column.readings[row] }));
        const values = cells.map(cell => cell.reading?.value);
        const max = Math.max(0, ...values.map(value => value ?? 0));
        const open = expanded === key;
        const label = row === 'grants' || row === 'tools' ? t(`console.run.usage.${row}`) : t(`console.run.usage.axis.${row}`);
        return values.every(value => value === undefined) ? null : (
          <Fragment key={row}>
            <ItemRow label={label} differs={new Set(values).size > 1} expanded={open} onToggle={() => onExpand(key)}>
              {cells.map(({ id, reading }) => (
                <Cell key={id} tone={reading ? undefined : 'empty'}>
                  {reading ? (
                    <span className={styles.value}>
                      <span className="t-numeric">{row === 'grants' || row === 'tools' ? groupedNumber(locale, reading.value) : formatResource(locale, row, reading.value)}</span>
                      <span className={styles.track} aria-hidden="true"><span style={{ width: `${max ? 100 * reading.value / max : 0}%` }} /></span>
                    </span>
                  ) : NO_VALUE}
                </Cell>
              ))}
            </ItemRow>
            {open && (
              <ExpansionRow>
                {cells.map(({ id, reading }) => (
                  <Cell key={id}>
                    {reading ? (
                      <dl className={styles.details}>
                        {reading.details.map(([name, value]) => (
                          <div key={name}><dt className="t-micro c-muted">{name}</dt><dd className="t-small">{typeof value === 'number' ? groupedNumber(locale, value) : value}</dd></div>
                        ))}
                      </dl>
                    ) : NO_VALUE}
                  </Cell>
                ))}
              </ExpansionRow>
            )}
          </Fragment>
        );
      })}
    </>
  );
}
