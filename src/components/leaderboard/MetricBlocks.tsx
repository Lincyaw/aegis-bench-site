import { clsx } from 'clsx';
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { combinationKey } from '../../api/constraints';
import type { Scorecard, ScorecardEntry, ScorecardMetric } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { runRecordsPath } from '../../routes/runRecords';
import { modelPath } from '../../routes/site';
import { FactList, HintedHeading } from '../../ui/content';
import { Hint, InfoHint, ToggleHint } from '../../ui/hint';
import { GoArrowIcon } from '../../ui/icons';
import { VendorBadge } from '../model/ModelBadge';
import { NO_VALUE, combinationName } from '../result/presentation';
import { formatMetric } from './metricValues';
import styles from './MetricBlocks.module.css';

export interface MetricBlockProps {
  benchmarkId: string;
  group?: string;
  card: Scorecard;
  block: ScorecardMetric;
  active?: string;
  pinned?: string;
  onHighlight: (key?: string) => void;
  onPin: (key?: string) => void;
}

/** Each block receives the complete filtered series, even when other blocks sort it differently. */
export function MetricBars(props: MetricBlockProps) {
  const { t } = useTranslation();
  const { block, card } = props;
  const references = card.references.filter(ref => ref.values[block.metric] !== undefined);
  const upper = block.maximum ?? Math.max(0, ...card.entries.map(entry => entry.results[block.metric].value ?? 0), ...references.map(ref => ref.values[block.metric]));
  return (
    <MetricRows {...props} mark={entry => (
      <MetricBar maximum={upper} value={entry.results[block.metric].value} colour={entry.model.vendor.colour} />
    )}>
      {references.map(({ model, values }) => (
        <div key={model.id} className={clsx(styles.row, styles.baseline)} role="row">
          <span role="cell" />
          <span role="cell" className={clsx(styles.identity, 't-micro c-muted')}>
            <VendorBadge model={model} />
            <span className={styles.name}>{t('scorecard.reference')}</span>
          </span>
          <span role="cell" className={styles.reading}>
            <MetricBar maximum={upper} value={values[block.metric]} />
            <span className="t-numeric">{formatMetric(values[block.metric], block.format, card.currency)}</span>
            <span className={clsx(styles.samples, 't-numeric c-muted')}>{NO_VALUE}</span>
          </span>
          <span className={clsx(styles.referenceName, 't-micro c-muted')} role="cell">
            {model.name}<InfoHint label={t('scorecard.reference')}>{t('scorecard.referenceHint')}</InfoHint>
          </span>
        </div>
      ))}
    </MetricRows>
  );
}

export function MetricBar({ value, maximum, colour }: { value?: number; maximum: number; colour?: string }) {
  const size = maximum > 0 && value !== undefined ? Math.min(1, Math.max(0, value / maximum)) : 0;
  return (
    <span className={styles.track} aria-hidden="true">
      <span className={clsx(styles.bar, !colour && styles.dashed)} style={{ '--vendor-colour': colour, width: `${size * 100}%` } as CSSProperties} />
    </span>
  );
}

export function MetricTable(props: MetricBlockProps) {
  return <MetricRows {...props} mark={entry => <span className={clsx(styles.harness, 't-micro c-muted')}>{entry.harness.name}</span>} />;
}

export function MetricRows(props: MetricBlockProps & { mark: (entry: ScorecardEntry) => ReactNode; children?: ReactNode }) {
  const { t } = useTranslation();
  const { block, card, children, mark } = props;
  const rank = (entry: ScorecardEntry) => entry.results[block.metric].rank ?? Infinity;
  const ordered = card.entries.toSorted((a, b) => rank(a) - rank(b));
  return (
    <section className={styles.block}>
      <header className={styles.head}>
        <HintedHeading rank="h3" className="t-heading" title={block.name} about={<><p>{block.about}</p><p>{t(block.sort === 'desc' ? 'leaderboard.descending' : 'leaderboard.ascending', { metric: block.name })}</p></>} />
        <span className="t-micro c-muted">{block.sampleLabel}</span>
      </header>
      <div role="table" aria-label={block.name}>
        {ordered.map(entry => (
          <MetricRow key={combinationKey(entry.model.id, entry.harness.id)} {...props} entry={entry}>
            {mark(entry)}
          </MetricRow>
        ))}
        {children}
      </div>
    </section>
  );
}

export function MetricRow({ entry, block, card, benchmarkId, group, pinned, active, onHighlight, onPin, children }: MetricBlockProps & { entry: ScorecardEntry; children: ReactNode }) {
  const { t } = useTranslation();
  const { model, harness, completed, results } = entry;
  const { rank, value, eligible, estimated, weight } = results[block.metric];
  const key = combinationKey(model.id, harness.id);
  const name = combinationName(model, harness);
  const pressed = pinned === key;
  const shown = formatMetric(value, block.format, card.currency);
  const runs = runRecordsPath(benchmarkId, { by: 'model', combination: key, group });
  const detail = (
    <>
      <span className="t-label">{name}</span>
      <FactList layout="rows" facts={[
        { label: block.name, value: shown },
        { label: card.completedLabel ?? t('scorecard.completed'), value: `${completed} / ${card.expected}` },
        { label: card.eligibleLabel ?? t('scorecard.eligible'), value: eligible },
        ...(estimated === undefined ? [] : [{ label: t('scorecard.estimated'), value: estimated }]),
        ...(weight === undefined ? [] : [{ label: t('scorecard.weight'), value: weight.toLocaleString() }]),
      ]} />
    </>
  );
  return (
    <div className={clsx(styles.row, active && active !== key && styles.dim)} data-highlighted={active === key || undefined}
      role="row" onPointerEnter={() => onHighlight(key)} onPointerLeave={() => onHighlight()} onFocus={() => onHighlight(key)} onBlur={() => onHighlight()}>
      <span role="cell" className={clsx(styles.rank, 't-numeric c-muted')}>{rank ?? NO_VALUE}</span>
      <span role="cell" className={styles.identity}>
        <Hint content={name}>
          <LocaleLink to={modelPath(model.id)} className={clsx(styles.link, 't-label')}>
            <VendorBadge model={model} /><span className={styles.name}>{model.name}</span>
          </LocaleLink>
        </Hint>
      </span>
      <span role="cell" className={styles.values}>
        <ToggleHint content={detail}>
          <button type="button" className={styles.reading} aria-pressed={pressed} onClick={() => onPin(pressed ? undefined : key)}>
            <span className="visually-hidden">{t(pressed ? 'scorecard.unpin' : 'scorecard.pin', { name })} · {block.name}</span>
            {children}<span className="t-numeric">{shown}</span>
            <span className={clsx(styles.samples, 't-numeric c-muted')}>{eligible}</span>
          </button>
        </ToggleHint>
      </span>
      <span role="cell">
        <LocaleLink className={styles.records} to={runs} aria-label={t('leaderboard.runsOf', { model: model.name, harness: harness.name })}><GoArrowIcon /></LocaleLink>
      </span>
    </div>
  );
}
