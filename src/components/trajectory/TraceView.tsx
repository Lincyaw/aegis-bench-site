import { clsx } from 'clsx';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { RunTrace, TraceSpan } from '../../api/types';
import { IconButton, Select } from '../../ui/controls';
import { ChevronIcon, FitIcon } from '../../ui/icons';
import { Legend, LegendGroup, LegendRow } from '../../ui/legend';
import { AtifFields } from './AtifStep';
import {
  KIND_COLOURS, TICK_ROOM, attributeOf, cumulativeOf, extentOf, formatSpan, formatTick, kindsOf, numericAttributesOf, ticksOf, traceRowsOf, type Window,
} from './trace';
import styles from './TraceView.module.css';

/** Where the browser keeps that the reader has seen the legend of a trace's kinds. */
export const TRACE_LEGEND_KEY = 'aegis.legend.trace';

/** The least share of the whole trace a dragged window keeps, so a click does not zoom into nothing. */
const LEAST_WINDOW = 0.005;

/** The overview strip's own width, which the browser stretches to the strip's. */
const OVERVIEW_WIDTH = 1000;

/**
 * A run's trace as a waterfall on one clock: an overview of the whole run with the running total of an attribute the
 * spans give, and below it the spans of the stretch chosen there as a tree, each a bar where it ran. Kinds are coloured
 * in the order the data gives them; a span's fields open as they are. Selecting a span selects its step.
 */
export function TraceView({ trace, selected, onSelect }: { trace: RunTrace; selected: number | undefined; onSelect: (stepId: number | undefined) => void }) {
  const { t } = useTranslation();
  const { spans } = trace;
  const extent = useMemo(() => extentOf(spans), [spans]);
  const kinds = useMemo(() => kindsOf(spans), [spans]);
  const attributes = useMemo(() => numericAttributesOf(spans), [spans]);
  const [attribute, setAttribute] = useState(attributes[0]);
  const [view, setView] = useState<Window>(extent);
  const stepSpanOf = (stepId: number | undefined) => spans.find(span => span.stepId === stepId && span.parentId === undefined);
  // Every step starts folded but the selected one, whose span is the one shown open.
  const [folded, setFolded] = useState(() => new Set(spans.filter(span => span.parentId === undefined && span.stepId !== selected).map(span => span.spanId)));
  const [chosen, setChosen] = useState(() => stepSpanOf(selected)?.spanId);
  const rows = traceRowsOf(spans, folded);
  const colourOf = (kind: string) => `var(--data-cat-${(kinds.indexOf(kind) % KIND_COLOURS) + 1})`;
  const choose = (span: TraceSpan) => {
    setChosen(span.spanId);
    onSelect(span.stepId);
  };
  const toggle = (spanId: string) => setFolded(current => {
    const next = new Set(current);
    if (!next.delete(spanId)) {
      next.add(spanId);
    }
    return next;
  });
  const chosenSpan = spans.find(span => span.spanId === chosen);
  const length = view.to - view.from;
  const axis = useRef<HTMLSpanElement>(null);
  const [axisWidth, setAxisWidth] = useState(0);
  useLayoutEffect(() => {
    const element = axis.current;
    if (!element) {
      throw new Error('The trace renders its axis before its layout effect runs');
    }
    const observer = new ResizeObserver(() => setAxisWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const ticks = ticksOf(view, extent.from, Math.floor(axisWidth / TICK_ROOM));
  return (
    <div className={styles.trace}>
      <div className={styles.toolbar}>
        {attributes.length > 0 && attribute !== undefined && (
          <Select label={t('runs.trace.attribute')} choices={attributes.map(key => ({ value: key, label: key }))} value={attribute} onChange={setAttribute} variant="quiet" />
        )}
        <IconButton label={t('runs.trace.fit')} variant="quiet" disabled={view.from === extent.from && view.to === extent.to} onClick={() => setView(extent)}>
          <FitIcon />
        </IconButton>
        <Legend storageKey={TRACE_LEGEND_KEY} className={styles.legend}>
          <LegendGroup caption={t('runs.trace.kinds')}>
            {kinds.map(kind => (
              <LegendRow key={kind} mark={<span className={styles.swatch} style={{ '--kind': colourOf(kind) } as CSSProperties} />}><span className="t-mono">{kind}</span></LegendRow>
            ))}
            <LegendRow mark={<span className={clsx(styles.swatch, styles.failed)} />}><span className="t-mono">error</span></LegendRow>
          </LegendGroup>
        </Legend>
      </div>
      <TraceOverview spans={spans} extent={extent} view={view} attribute={attribute} colourOf={colourOf} onView={setView} label={t('runs.trace.overview')} />
      <div className={styles.table} role="table" aria-label={t('runs.tab.trajectory')}>
        <div className={clsx(styles.row, styles.head, 't-mono c-faint')} role="row">
          <span role="columnheader">span</span>
          <span ref={axis} className={styles.axis} role="columnheader">
            {ticks.offsets.map(tick => (
              <span key={tick} className={styles.tick} style={{ '--at': (extent.from + tick - view.from) / length } as CSSProperties}>{formatTick(tick, ticks.step)}</span>
            ))}
          </span>
          <span className={styles.number} role="columnheader">{t('runs.trace.duration')}</span>
          <span className={styles.number} role="columnheader">{attribute}</span>
        </div>
        {rows.map(({ span, depth, parent }) => {
          const start = Date.parse(span.start);
          const end = Date.parse(span.end);
          const value = attribute === undefined ? undefined : attributeOf(span, attribute);
          return (
            <div
              key={span.spanId} role="row" aria-selected={span.spanId === chosen}
              className={clsx(styles.row, styles.span, span.stepId === selected && styles.inStep)}
              data-status={span.status} style={{ '--depth': depth, '--kind': colourOf(span.kind) } as CSSProperties}
            >
              <span className={styles.name} role="cell">
                {parent ? (
                  <button type="button" className={styles.fold} aria-expanded={!folded.has(span.spanId)} aria-label={t('runs.trace.fold')} onClick={() => toggle(span.spanId)}>
                    <ChevronIcon />
                  </button>
                ) : <span className={styles.fold} />}
                <button type="button" className={clsx(styles.label, 't-mono')} onClick={() => choose(span)}>
                  {depth === 0 && <span className="c-faint">{span.stepId}</span>}
                  {span.name}
                </button>
              </span>
              <span className={styles.track} role="cell">
                <span className={styles.bar} style={{ '--from': (start - view.from) / length, '--share': (end - start) / length } as CSSProperties} />
              </span>
              <span className={clsx(styles.number, 't-mono')} role="cell">{formatSpan(end - start)}</span>
              <span className={clsx(styles.number, 't-mono', value === undefined && 'c-faint')} role="cell">{value?.toLocaleString() ?? '–'}</span>
            </div>
          );
        })}
      </div>
      {chosenSpan && <div className={styles.detail}><AtifFields record={chosenSpan} /></div>}
    </div>
  );
}

/**
 * The whole run in a strip: a mark for each step's span, the running total of the attribute in view, and the window
 * the waterfall shows. Dragging across the strip chooses a new window.
 */
export function TraceOverview({ spans, extent, view, attribute, colourOf, onView, label }: {
  spans: TraceSpan[]; extent: Window; view: Window; attribute: string | undefined; colourOf: (kind: string) => string;
  onView: (view: Window) => void; label: string;
}) {
  const [drag, setDrag] = useState<{ anchor: number; at: number }>();
  const length = extent.to - extent.from;
  const x = (time: number) => ((time - extent.from) / length) * OVERVIEW_WIDTH;
  const timeAt = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return extent.from + Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * length;
  };
  const totals = attribute === undefined ? [] : cumulativeOf(spans, attribute);
  const most = totals.at(-1)?.total ?? 0;
  const shown = drag ? { from: Math.min(drag.anchor, drag.at), to: Math.max(drag.anchor, drag.at) } : view;
  return (
    <svg
      className={styles.overview} viewBox={`0 0 ${OVERVIEW_WIDTH} 48`} preserveAspectRatio="none" role="img" aria-label={label}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const time = timeAt(event);
        setDrag({ anchor: time, at: time });
      }}
      onPointerMove={event => drag && setDrag({ ...drag, at: timeAt(event) })}
      onPointerUp={() => {
        if (drag && Math.abs(drag.at - drag.anchor) > length * LEAST_WINDOW) {
          onView({ from: Math.min(drag.anchor, drag.at), to: Math.max(drag.anchor, drag.at) });
        }
        setDrag(undefined);
      }}
    >
      {spans.filter(span => span.parentId === undefined).map(span => (
        <rect key={span.spanId} x={x(Date.parse(span.start))} y={34} width={Math.max(1, x(Date.parse(span.end)) - x(Date.parse(span.start)) - 1)} height={10} style={{ fill: colourOf(span.kind) }} />
      ))}
      {most > 0 && (
        <polyline className={styles.total} points={[`${x(extent.from)},30`, ...totals.map(point => `${x(point.time)},${30 - (point.total / most) * 26}`)].join(' ')} />
      )}
      <rect className={styles.window} x={x(shown.from)} y={1} width={Math.max(1, x(shown.to) - x(shown.from))} height={46} />
    </svg>
  );
}
