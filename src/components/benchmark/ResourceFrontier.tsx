import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { combinationKey } from '../../api/constraints';
import { resourceAxisValues } from '../../api/schema';
import type { Metric, ResourceAxis, ResourcePoint } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { LocaleLink } from '../../i18n/LocaleRouting';
import type { BenchmarkLinks } from '../../routes/benchmarkLinks';
import { Select } from '../../ui/controls';
import { InfoHint } from '../../ui/hint';
import { GoArrowIcon } from '../../ui/icons';
import table from '../../ui/table.module.css';
import { useWidth } from '../../ui/useWidth';
import { VendorBadge } from '../model/ModelBadge';
import { formatResource } from '../run/resourceCosts';
import { formatScore } from '../result/presentation';
import styles from './ResourceFrontier.module.css';

interface ChartProps {
  points: ResourcePoint[];
  axis: ResourceAxis;
  metric: Metric;
}

/** The linked rows make every point readable with a keyboard and on a touch screen. */
export function ResourceFrontier({ points, axis, metric, links, onAxis }: ChartProps & {
  links: BenchmarkLinks;
  onAxis: (axis: ResourceAxis) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [active, setActive] = useState<string>();
  const name = t(`console.run.usage.axis.${axis}`);
  if (!points.length) {
    return <p className="t-small c-muted">{t('console.run.usage.chart.noPoints')}</p>;
  }
  return (
    <section className={styles.section} aria-label={t('console.run.usage.chart.title')}>
      <div className={styles.toolbar}>
        <div className={styles.control}>
          <span className="t-small c-muted">{t('console.run.usage.chart.mean')}</span>
          <Select label={t('console.run.usage.chart.cost')} value={axis} onChange={onAxis}
            choices={resourceAxisValues.map(value => ({ value, label: t(`console.run.usage.axis.${value}`) }))} />
          <InfoHint label={t('ui.about', { subject: name })}>{t(`console.run.usage.chart.${axis}`)}</InfoHint>
        </div>
        <div className={clsx(styles.legend, 't-micro c-muted')}>
          <span><i className={clsx(styles.dot, styles.filled)} />{t('console.run.usage.chart.on')}</span>
          <span><i className={styles.dot} />{t('console.run.usage.chart.off')}</span>
        </div>
      </div>
      <div className={styles.body}>
        <FrontierPlot points={points} axis={axis} metric={metric} active={active} onPoint={setActive} />
        <div className={clsx(table.table, styles.entries)} role="table" aria-label={t('console.run.usage.chart.title')}>
          <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
            <span role="columnheader">{t('benchmarks.column.model')}</span>
            <span role="columnheader">{metric.name}</span>
            <span role="columnheader" aria-live="polite">{name}</span>
          </div>
          {points.map(({ model, harness, score, metricLabel, means, runs, frontier }) => {
            const key = combinationKey(model.id, harness.id);
            const best = frontier.includes(axis);
            return (
              <div key={key} role="row" className={clsx(table.row, table.link)} data-highlighted={active === key}
                onPointerEnter={() => setActive(key)} onPointerLeave={() => setActive(undefined)}>
                <div role="cell" className={styles.identity}>
                  <i className={clsx(styles.dot, best && styles.filled)} />
                  <div className={styles.detail}>
                    <LocaleLink to={links.runs({ by: 'model', combination: key })} className={clsx(table.primary, styles.model, 't-label')}
                      onFocus={() => setActive(key)} onBlur={() => setActive(undefined)}>
                      <VendorBadge model={model} />{model.name}
                      <span className="visually-hidden">{harness.name} · {t(best ? 'console.run.usage.chart.on' : 'console.run.usage.chart.off')}</span>
                    </LocaleLink>
                    <span className="t-micro c-muted">{harness.name} · {t('console.runs.lead', { count: runs })}</span>
                  </div>
                </div>
                <span role="cell" className={styles.detail}>
                  <span className="t-numeric">{formatScore(score, metric)}</span>
                  {metricLabel && <span className="t-micro c-muted">{metricLabel}</span>}
                </span>
                <span role="cell" className={clsx(styles.amount, 't-numeric')}>
                  {formatResource(locale, axis, means[axis])}<span className={table.arrow}><GoArrowIcon /></span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const HEIGHT = 286;
const LEFT = 42;
const RIGHT = 22;
const TOP = 34;
const BASE = HEIGHT - 48;
const FRACTIONS = [0, 0.25, 0.5, 0.75, 1];

export function FrontierPlot({ points, axis, metric, active, onPoint }: ChartProps & {
  active?: string;
  onPoint: (key: string | undefined) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [plot, width] = useWidth<HTMLDivElement>();
  const largest = Math.max(...points.map(point => point.means[axis]));
  const time = axis === 'elapsedSeconds' || axis === 'agentSeconds';
  const bytes = axis === 'totalBytes';
  const tokens = axis === 'inputTokens' || axis === 'outputTokens' || axis === 'tokens';
  const [scale, unit] = time ? [60, 'min'] : bytes ? [1024 * 1024, 'MB']
    : tokens && largest >= 1_000_000 ? [1_000_000, 'M'] : tokens && largest >= 1000 ? [1000, 'k'] : [1, ''];
  const step = largest > 0 ? (largest / scale) * 1.05 / (FRACTIONS.length - 1) : 1;
  const magnitude = 10 ** Math.floor(Math.log10(step));
  const maxX = Math.ceil(step / magnitude) * magnitude * (FRACTIONS.length - 1);
  const scores = points.map(point => point.score);
  const percent = metric.unit === 'percent';
  const tick = percent ? 0.2 : 1;
  const minY = Math.min(0, Math.floor(Math.min(...scores) / tick) * tick);
  const maxY = Math.max(tick, Math.ceil(Math.max(...scores) / tick) * tick);
  const scoreTick = (fraction: number) => {
    const score = minY + fraction * (maxY - minY);
    return percent ? `${Math.round(score * 100)}%` : score;
  };
  const right = Math.max(LEFT + 1, width - RIGHT);
  const x = (fraction: number) => LEFT + fraction * (right - LEFT);
  const y = (fraction: number) => BASE - fraction * (BASE - TOP);
  const plotted = points.map(point => ({
    ...point, key: combinationKey(point.model.id, point.harness.id), best: point.frontier.includes(axis),
    x: x(point.means[axis] / scale / maxX), y: y((point.score - minY) / (maxY - minY)),
  }));
  const frontier = plotted.filter(point => point.best).sort((a, b) => a.x - b.x);
  return (
    <div className={styles.plot} ref={plot}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`${metric.name} · ${t(`console.run.usage.axis.${axis}`)}`}>
          <text className={styles.axis} x={LEFT} y={13}>{metric.name}</text>
          {FRACTIONS.map(fraction => (
            <g key={fraction}>
              <line className={styles.grid} x1={LEFT} x2={right} y1={y(fraction)} y2={y(fraction)} />
              <text className={styles.tick} x={LEFT - 8} y={y(fraction)} dominantBaseline="middle" textAnchor="end">
                {scoreTick(fraction)}
              </text>
              <text className={styles.tick} x={x(fraction)} y={BASE + 20} textAnchor="middle">{Number((maxX * fraction).toPrecision(4))}</text>
            </g>
          ))}
          <text className={styles.axis} x={x(0.5)} y={HEIGHT - 4} textAnchor="middle">{t(`console.run.usage.axis.${axis}`)}{unit && ` (${unit})`}</text>
          {frontier.length > 1 && <polyline className={styles.frontier} points={frontier.map(point => `${point.x},${point.y}`).join(' ')} />}
          {plotted.map(point => {
            const left = point.x > x(0.55);
            return (
              <g key={point.key} className={styles.mark} style={{ transform: `translate(${point.x}px, ${point.y}px)` }}
                onPointerEnter={() => onPoint(point.key)} onPointerLeave={() => onPoint(undefined)}>
                <title>{point.model.name} · {point.harness.name} · {formatScore(point.score, metric)} · {formatResource(locale, axis, point.means[axis])}</title>
                {active === point.key && <circle className={styles.halo} r={13} />}
                <circle className={styles.hit} r={12} />
                <circle className={clsx(styles.point, point.best && styles.onFrontier)} r={5} />
                <text className={styles.label} x={left ? -11 : 11} y={4} textAnchor={left ? 'end' : 'start'}>
                  {point.model.name}{width > 480 && ` · ${formatScore(point.score, metric)}`}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
