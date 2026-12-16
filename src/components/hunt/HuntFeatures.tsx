import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { HuntFeature, HuntMeasurements } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { FactList, Tag } from '../../ui/content';
import { InfoHint } from '../../ui/hint';
import { ArrowIcon } from '../../ui/icons';
import { DetailSplit, DropdownDetail } from '../../ui/split';
import table from '../../ui/table.module.css';
import { formatRate, NO_VALUE } from '../result/presentation';
import styles from './HuntEvidence.module.css';

type Sample = HuntFeature['samples'][number];

function FeatureSamples({ feature, samples, runPath }: { feature: HuntFeature; samples: Sample[]; runPath: (id: string) => string }) {
  const { t } = useTranslation();
  const scored = samples.filter(sample => sample.contribution !== undefined);
  const order = samples.toSorted((a, b) => (b.contribution ?? -Infinity) - (a.contribution ?? -Infinity));
  return (
    <section className={styles.section}>
      <FactList layout="rows" facts={[
        { label: t('console.analysis.feature.input'), value: feature.input, format: 'code' },
        { label: t('console.analysis.feature.operator'), value: feature.operator, format: 'code' },
        { label: t('console.analysis.feature.threshold'), value: feature.threshold ?? t('console.analysis.unknown') },
        { label: t('console.analysis.feature.ranked'), value: feature.ranked === undefined ? t('console.analysis.unknown') : t(feature.ranked ? 'console.analysis.feature.used' : 'console.analysis.feature.unused') },
      ]} />
      <div className={styles.row}>
        <span className="t-label">{t('console.analysis.feature.contributions', { scored: scored.length, total: samples.length })}</span>
        <InfoHint label={t('console.analysis.feature.how')}>{t('console.analysis.feature.explain')}</InfoHint>
      </div>
      <div className={clsx(table.table, styles.values)} role="table" aria-label={feature.name}>
        <div role="row" className={clsx(table.row, table.head, 't-micro c-muted')}>
          <span role="columnheader">{t('console.analysis.column.run')}</span>
          <span role="columnheader">{t('console.analysis.feature.raw')}</span>
          <span role="columnheader">{t('console.analysis.feature.score')}</span>
          <span role="columnheader">{t('console.analysis.feature.contribution')}</span>
        </div>
        {order.map(sample => <div key={sample.runId} role="row" className={clsx(table.row, table.link)}>
          <span role="cell"><LocaleLink className={clsx(table.primary, 't-mono')} to={runPath(sample.runId)}>{sample.runId}</LocaleLink></span>
          {(['raw', 'score', 'contribution'] as const).map(field => <span key={field} role="cell" className="t-small">
            <span className={clsx(styles.metricName, 't-micro c-muted')}>{t(`console.analysis.feature.${field}`)}</span>
            {sample[field] ?? NO_VALUE}
          </span>)}
        </div>)}
      </div>
    </section>
  );
}

export function HuntFeatures({ features, runs, selected, onSelect, runPath }: {
  features: HuntFeature[]; runs: HuntMeasurements['runs']; selected?: string; onSelect: (id?: string) => void; runPath: (id: string) => string;
}) {
  const { t } = useTranslation();
  const rows = features.map(feature => {
    const byRun = new Map(feature.samples.map(sample => [sample.runId, sample]));
    const samples: Sample[] = runs.map(({ runId }) => byRun.get(runId) ?? { runId });
    return { feature, samples, measured: samples.filter(sample => sample.raw !== undefined).length };
  });
  const chosen = rows.find(row => row.feature.id === selected);
  if (!rows.length) {
    return <p className="t-small c-muted">{t('console.analysis.feature.empty')}</p>;
  }
  const detail = chosen && <FeatureSamples feature={chosen.feature} samples={chosen.samples} runPath={runPath} />;
  return (
    <DetailSplit title={chosen?.feature.name} onClose={() => onSelect()} detail={detail} list={
      <div className={clsx(table.table, styles.features)} role="table" aria-label={t('console.analysis.tab.features')}>
        <div role="row" className={clsx(table.row, styles.featureRow, table.head, 't-micro c-muted')}>
          <span role="columnheader">{t('console.analysis.tab.features')}</span>
          <span role="columnheader">{t('console.analysis.feature.operator')}</span>
          <span role="columnheader">{t('console.analysis.feature.coverage')}</span>
          <span role="columnheader">{t('console.analysis.feature.ranked')}</span>
        </div>
        {rows.map(row => {
          const { feature, measured } = row;
          const open = row === chosen;
          return (
            <div role="rowgroup" key={feature.id}>
              <div className={clsx(table.row, styles.featureRow, table.link)} role="row" data-chosen={open}>
                <span role="cell">
                  <button className={clsx(table.primary, 't-mono')} type="button" onClick={() => onSelect(open ? undefined : feature.id)} aria-expanded={open}>
                    {feature.name}<span className={table.arrow}><ArrowIcon direction="right" /></span>
                  </button>
                </span>
                <span role="cell" className="t-mono c-muted">{feature.operator}</span>
                <span role="cell" className="t-small">
                  {runs.length ? formatRate(measured / runs.length) : NO_VALUE}
                  <span className="t-micro c-muted"> · {measured}/{runs.length}</span>
                </span>
                <span role="cell">{feature.ranked === undefined ? <span className="t-micro c-muted">{t('console.analysis.unknown')}</span>
                  : <Tag dashed={!feature.ranked}>{t(feature.ranked ? 'console.analysis.feature.used' : 'console.analysis.feature.unused')}</Tag>}</span>
              </div>
              <DropdownDetail open={open} role="row"><div role="cell">{detail}</div></DropdownDetail>
            </div>
          );
        })}
      </div>
    } />
  );
}
