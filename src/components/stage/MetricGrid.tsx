import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { MetricSeries } from '../../api/types';
import { clockTime } from '../replay/panel';
import { useWidth } from '../../ui/useWidth';
import styles from './MetricGrid.module.css';

/*
 * The series a call queried, as a dashboard lays them out: a toolbar naming the node and how many series it shows, a
 * panel for each series with its legend, the window the call asked about shaded on every panel, and the current moment
 * a single line down them all. The values the world has but the call did not return stay in a list below.
 */

/** How tall a panel is and the room its axis takes. */
const PANEL_HEIGHT = 148;
const PLOT_LEFT = 40;
const PLOT_RIGHT = 8;
const PLOT_TOP = 10;
const PLOT_BOTTOM = 16;

function lastOf(series: MetricSeries): number | undefined {
  return series.values.at(-1);
}

function maximumOf(series: MetricSeries): number {
  return Math.max(0, ...series.values);
}

/** A value as a panel reads it: few decimals for small numbers, none for large ones. */
function readout(value: number): string {
  return String(Number(value.toFixed(value < 10 ? 2 : 0)));
}

function Panel({ title, unit, series, from, to, window, pointer }: {
  title: string;
  unit: string;
  series: MetricSeries[];
  from: number;
  to: number;
  window: { from: number; to: number } | undefined;
  pointer: number | undefined;
}) {
  const [plot, width] = useWidth<HTMLDivElement>();
  const [left, right] = [PLOT_LEFT, Math.max(PLOT_LEFT + 1, width - PLOT_RIGHT)];
  const top = Math.max(1, ...series.map(maximumOf)) * 1.1;
  const x = (time: number) => left + ((time - from) / (to - from)) * (right - left);
  const y = (value: number) => PLOT_TOP + (1 - value / top) * (PANEL_HEIGHT - PLOT_TOP - PLOT_BOTTOM);
  return (
    <figure className={styles.panel}>
      <figcaption className={styles.panelHead}>
        <span className={clsx(styles.title, 't-mono')}>{title}</span>
        <span className={clsx(styles.unit, 't-micro c-faint')}>{unit}</span>
        <span className={styles.legend}>
          {series.map((entry, index) => (
            <span key={entry.name} className={styles.legendItem}>
              <span className={styles.swatch} data-series={index} />
              <span className={clsx(styles.legendName, 't-micro c-muted')}>{entry.name}</span>
              {lastOf(entry) !== undefined && <span className={clsx(styles.legendValue, 't-numeric')}>{readout(lastOf(entry) ?? 0)}</span>}
              <span className={clsx(styles.legendMax, 't-micro c-faint')}>max {readout(maximumOf(entry))}</span>
            </span>
          ))}
        </span>
      </figcaption>
      <div ref={plot} className={styles.plot}>
        {width > 0 && (
          <svg width={width} height={PANEL_HEIGHT} aria-hidden="true">
            {[0, 0.5, 1].map(share => (
              <g key={share}>
                <line className={styles.guide} x1={left} x2={right} y1={y(top * share)} y2={y(top * share)} />
                <text className={styles.axis} x={left - 6} y={y(top * share) + 3} textAnchor="end">{readout(top * share)}</text>
              </g>
            ))}
            {window && <rect className={styles.window} x={x(window.from)} y={PLOT_TOP} width={Math.max(1, x(window.to) - x(window.from))} height={PANEL_HEIGHT - PLOT_TOP - PLOT_BOTTOM} />}
            {series.map((entry, index) => {
              const start = Date.parse(entry.start);
              const interval = entry.intervalSeconds * 1000;
              const points = entry.values.map((value, step) => ({ time: start + step * interval, value })).filter(point => point.time >= from && point.time <= to);
              const path = points.map((point, step) => `${step ? 'L' : 'M'} ${x(point.time).toFixed(1)} ${y(point.value).toFixed(1)}`).join(' ');
              return <path key={entry.name} className={styles.line} data-series={index} d={path} />;
            })}
            {pointer !== undefined && pointer >= from && pointer <= to && (
              <line className={styles.pointer} x1={x(pointer)} x2={x(pointer)} y1={PLOT_TOP - 4} y2={PANEL_HEIGHT - PLOT_BOTTOM + 2} />
            )}
            <text className={styles.axis} x={left} y={PANEL_HEIGHT - 2}>{clockTime(from)}</text>
            <text className={styles.axis} x={right} y={PANEL_HEIGHT - 2} textAnchor="end">{clockTime(to)}</text>
          </svg>
        )}
      </div>
    </figure>
  );
}

export function MetricGrid({ node, series, moment, onStep }: {
  /** The node the series belong to, as the panel names it */
  node: string;

  /** The series the call returned, by the name of the metric */
  series: MetricSeries[];

  /** The moment of the current step, which the panels mark */
  moment: number | undefined;
  onStep: (step: number) => void;
}) {
  const { t } = useTranslation();
  const byName = Map.groupBy(series, entry => entry.name);
  const panels = [...byName];
  const spans = series.map(entry => {
    const start = Date.parse(entry.start);
    return { from: start, to: start + (entry.values.length - 1) * entry.intervalSeconds * 1000 };
  });
  const from = Math.min(...spans.map(span => span.from));
  const to = Math.max(...spans.map(span => span.to));
  void onStep;
  return (
    <div className={styles.grid}>
      <div className={styles.toolbar}>
        <span className={clsx(styles.node, 't-mono')}>{node}</span>
        <span className={clsx(styles.series, 't-micro c-faint')}>{t('console.replay.stage.signals.series', { count: series.length })}</span>
        <span className={styles.spacer} />
        <span className={styles.range}>{clockTime(from)} – {clockTime(to)}</span>
      </div>
      <div className={styles.panels}>
        {panels.map(([name, entries]) => (
          <Panel
            key={name} title={name} unit={entries[0].unit} series={entries} from={from} to={to}
            window={moment === undefined ? undefined : { from, to }} pointer={moment}
          />
        ))}
      </div>
    </div>
  );
}
