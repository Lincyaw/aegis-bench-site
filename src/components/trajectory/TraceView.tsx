import { clsx } from 'clsx';
import { Suspense, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { TraceAttribute, TraceSpan } from '../../api/types';
import type { TracePosition } from '../../routes/runRecords';
import { Loading } from '../../ui/content';
import { IconButton, Select, SmallPill } from '../../ui/controls';
import { Dialog } from '../../ui/dialog';
import { InfoHint } from '../../ui/hint';
import { ChevronIcon, FitIcon, ZoomIcon } from '../../ui/icons';
import { Legend, LegendGroup, LegendRow } from '../../ui/legend';
import { useLegendPanel } from '../../ui/legendPanel';
import { DetailSplit, DropdownDetail } from '../../ui/split';
import { AtifFields } from './AtifStep';
import { StepCalls, StepRecord } from './StepRecord';
import { toolLabels } from './steps';
import { KIND_COLOURS, TICK_ROOM, attributeOf, clockOf, extentOf, formatSpan, kindsOf, minimumWindow, ticksOf, traceRowsOf, windowAround, type Window } from './trace';
import type { TrajectorySource } from './TrajectoryView';
import styles from './TraceView.module.css';

/** Where the browser keeps that the reader has seen the legend of a trace's kinds. */
export const TRACE_LEGEND_KEY = 'aegis.legend.trace';

/** The overview strip's own drawing box, which the browser stretches to the strip, and the rows drawn in it. */
const OVERVIEW = { width: 1000, height: 48, stepTop: 34, stepHeight: 10, curveBase: 30, curveHeight: 26, inset: 1 };

/**
 * A run's trace, read when the reader turns to it, as a waterfall on one clock: an overview of the whole run with the
 * running total of an attribute the server lists, and below it every span as a tree, each a bar where it ran within
 * the stretch chosen in the overview. Kinds are coloured in the order the data gives them. A step opens as the
 * trajectory records it, a span inside it as the trace records the span. Selecting a span selects its step, and a step
 * selected elsewhere opens in the tree.
 */
export function TraceView({ source, position, onView, onSteps }: {
  source: TrajectorySource; position: TracePosition; onView: (position: TracePosition) => void; onSteps: () => void;
}) {
  const { t } = useTranslation();
  const { spans, attributes } = source.useTrace();
  const [target, panel] = useLegendPanel();
  const extent = useMemo(() => extentOf(spans), [spans]);
  const kinds = useMemo(() => kindsOf(spans), [spans]);
  const [attribute, setAttribute] = useState(attributes[0]?.key);
  const [showCalls, setShowCalls] = useState(false);
  const selected = position.step;
  const chosenSpan = spans.find(span => span.stepId === selected && (position.span === undefined ? span.parentId === undefined : span.spanId === position.span));
  const chosen = chosenSpan?.spanId;
  // Open the chosen step on entry, even for a link to a nested span.
  const [folded, setFolded] = useState(() => new Set(spans.filter(span => span.parentId === undefined && span.stepId !== selected).map(span => span.spanId)));
  const axis = useRef<HTMLSpanElement>(null);
  const [axisWidth, setAxisWidth] = useState(0);
  useLayoutEffect(() => {
    const element = axis.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => setAxisWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  if (spans.length === 0) {
    return <p className="t-small c-muted">{t('runs.trace.untimed')}</p>;
  }
  const view = position.traceFrom !== undefined && position.traceTo !== undefined
    ? windowAround(extent, extent.from + (position.traceFrom + position.traceTo) / 2, position.traceTo - position.traceFrom)
    : extent;
  const whole = view.from === extent.from && view.to === extent.to;
  const setView = (window: Window) => {
    const reset = window.from === extent.from && window.to === extent.to;
    onView({ ...position, traceFrom: reset ? undefined : window.from - extent.from, traceTo: reset ? undefined : window.to - extent.from });
  };
  const choose = (span: TraceSpan | undefined) => {
    onView({ ...position, step: span?.stepId, span: span?.parentId !== undefined ? span.spanId : undefined });
  };
  const length = Math.max(1, view.to - view.from);
  const focus = chosenSpan ? (Date.parse(chosenSpan.start) + Date.parse(chosenSpan.end)) / 2 : undefined;
  const centre = focus !== undefined && focus >= view.from && focus <= view.to ? focus : (view.from + view.to) / 2;
  const ticks = ticksOf(view, extent.from, Math.floor(axisWidth / TICK_ROOM) - 1);
  const colourOf = (kind: string) => `var(--data-cat-${(kinds.indexOf(kind) % KIND_COLOURS) + 1})`;
  const chosenDetail = chosenSpan && (
    <div className={styles.detail}>
      <div className={styles.toolbar}>
        <SmallPill onClick={() => setShowCalls(true)}>{t('runs.trace.full')}</SmallPill>
        <SmallPill onClick={onSteps}>{t('runs.trace.steps', { step: chosenSpan.stepId })}</SmallPill>
      </div>
      {chosenSpan.parentId === undefined
        ? <Suspense fallback={<Loading />}><StepRecord source={source} stepId={chosenSpan.stepId} /></Suspense>
        : <AtifFields record={chosenSpan} />}
    </div>
  );
  // Only step spans have names assembled from a list of tools. Nested span names are recorded verbatim.
  const spanName = (span: TraceSpan) => span.parentId === undefined && span.name.includes(', ')
    ? toolLabels(span.name.split(', ')).map(tool => tool.label).join(', ') : span.name;
  const spanTitle = (span: TraceSpan) => t('runs.trace.forStep', { step: span.stepId, name: spanName(span) });
  return (
    <div className={styles.trace}>
      <div className={styles.toolbar}>
        {attribute !== undefined && (
          <Select label={t('runs.trace.attribute')} choices={attributes.map(({ key }) => ({ value: key, label: key }))} value={attribute} onChange={setAttribute} variant="quiet" />
        )}
        <IconButton label={t('runs.trace.zoomIn')} variant="quiet" disabled={length <= minimumWindow(extent)} onClick={() => setView(windowAround(extent, centre, length / 2))}>
          <ZoomIcon direction="in" />
        </IconButton>
        <IconButton label={t('runs.trace.zoomOut')} variant="quiet" disabled={whole} onClick={() => setView(windowAround(extent, centre, length * 2))}>
          <ZoomIcon direction="out" />
        </IconButton>
        <IconButton label={t('runs.trace.fit')} variant="quiet" disabled={whole} onClick={() => setView(extent)}>
          <FitIcon />
        </IconButton>
        {chosenSpan && focus !== undefined && (
          <SmallPill onClick={() => {
            const duration = Date.parse(chosenSpan.end) - Date.parse(chosenSpan.start);
            setView(windowAround(extent, focus, duration * 2));
          }}>{t('runs.trace.locate', { step: chosenSpan.stepId })}</SmallPill>
        )}
        <InfoHint label={t('runs.trace.positioning')}>{t('runs.trace.overview')}</InfoHint>
        <Legend storageKey={TRACE_LEGEND_KEY} className={styles.legend} target={target}>
          <LegendGroup caption={t('runs.trace.kinds')}>
            {kinds.map(kind => (
              <LegendRow key={kind} mark={<span className={styles.swatch} style={{ '--kind': colourOf(kind) } as CSSProperties} />}><span className="t-mono">{kind}</span></LegendRow>
            ))}
            <LegendRow mark={<span className={clsx(styles.swatch, styles.failed)} />}><span className="t-mono">error</span></LegendRow>
          </LegendGroup>
        </Legend>
      </div>
      <span className="t-micro c-muted" role="status">
        {t('runs.trace.window', { from: clockOf(view.from - extent.from), to: clockOf(view.to - extent.from), total: clockOf(extent.to - extent.from) })}
      </span>
      {panel}
      <TraceOverview
        spans={spans} extent={extent} view={view} totals={attributes.find(({ key }) => key === attribute)} colourOf={colourOf} onView={setView}
        label={t('runs.trace.overview')}
      />
      <DetailSplit
        onClose={() => choose(undefined)}
        title={chosenSpan && spanTitle(chosenSpan)}
        detail={chosenDetail}
        list={(
          <div className={styles.table} role="table" aria-label={t('runs.display.trace')}>
            <div className={clsx(styles.row, styles.head, 't-mono c-faint')} role="row">
              <span role="columnheader">{t('runs.trace.span')}</span>
              <span ref={axis} className={styles.axis} role="columnheader">
                {axisWidth >= TICK_ROOM && ticks.map(tick => (
                  <span key={tick} className={styles.tick} style={{ '--at': (extent.from + tick - view.from) / length } as CSSProperties}>{clockOf(tick)}</span>
                ))}
              </span>
              <span className={styles.number} role="columnheader">{t('runs.trace.duration')}</span>
              <span className={styles.number} role="columnheader">{attribute}</span>
            </div>
            {traceRowsOf(spans, folded).map(({ span, depth, parent }) => {
              const start = Date.parse(span.start);
              const end = Date.parse(span.end);
              const value = attribute === undefined ? undefined : attributeOf(span, attribute);
              return (
                <div key={span.spanId} role="rowgroup">
                  <div
                    role="row" aria-selected={span.spanId === chosen}
                    className={clsx(styles.row, styles.span, span.stepId === selected && styles.inStep)}
                    data-status={span.status} style={{ '--depth': depth, '--kind': colourOf(span.kind) } as CSSProperties}
                  >
                    <span className={styles.name} role="cell">
                      {parent ? (
                        <button
                          type="button" className={styles.fold} aria-expanded={!folded.has(span.spanId)} aria-label={t('runs.trace.fold', { name: spanTitle(span) })}
                          onClick={() => {
                            const next = new Set(folded);
                            if (!next.delete(span.spanId)) {
                              next.add(span.spanId);
                              if (chosenSpan && chosenSpan.stepId === span.stepId && !traceRowsOf(spans, next).some(row => row.span.spanId === chosen)) {
                                choose(span);
                              }
                            }
                            setFolded(next);
                          }}
                        >
                          <ChevronIcon />
                        </button>
                      ) : <span className={styles.fold} />}
                      <button type="button" className={clsx(styles.label, 't-mono')} aria-label={spanTitle(span)}
                        onClick={() => choose(span.spanId === chosen ? undefined : span)}>
                        <span className="c-faint">{span.stepId}</span>
                        <span>{spanName(span)}</span>
                      </button>
                    </span>
                    <span className={styles.track} role="cell">
                      <span className={styles.bar} style={{ '--from': (start - view.from) / length, '--share': (end - start) / length } as CSSProperties} />
                    </span>
                    <span className={clsx(styles.number, 't-mono')} role="cell">{formatSpan(end - start)}</span>
                    <span className={clsx(styles.number, 't-mono', value === undefined && 'c-faint')} role="cell">{value?.toLocaleString() ?? '–'}</span>
                  </div>
                  <DropdownDetail open={span.spanId === chosen} role="row">{chosenDetail}</DropdownDetail>
                </div>
              );
            })}
          </div>
        )}
      />
      {chosenSpan && showCalls && (
        <Dialog title={t('runs.trace.callTitle', { step: chosenSpan.stepId })} wide onClose={() => setShowCalls(false)}>
          <Suspense fallback={<Loading />}><StepCalls source={source} stepId={chosenSpan.stepId} /></Suspense>
        </Dialog>
      )}
    </div>
  );
}

/**
 * The whole run in a strip: a mark for each step's span, the running total of the attribute in view, and the window
 * the waterfall shows. Dragging across the strip chooses a new window.
 */
export function TraceOverview({ spans, extent, view, totals, colourOf, onView, label }: {
  spans: TraceSpan[]; extent: Window; view: Window; totals: TraceAttribute | undefined; colourOf: (kind: string) => string;
  onView: (view: Window) => void; label: string;
}) {
  const [drag, setDrag] = useState<{ anchor: number; at: number }>();
  const length = Math.max(1, extent.to - extent.from);
  const x = (time: number) => ((time - extent.from) / length) * OVERVIEW.width;
  const timeAt = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return extent.from + Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * length;
  };
  const points = totals?.totals ?? [];
  const most = points.at(-1)?.total ?? 0;
  const shown = drag ? { from: Math.min(drag.anchor, drag.at), to: Math.max(drag.anchor, drag.at) } : view;
  return (
    <svg
      className={styles.overview} viewBox={`0 0 ${OVERVIEW.width} ${OVERVIEW.height}`} preserveAspectRatio="none" role="img" aria-label={label}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const time = timeAt(event);
        setDrag({ anchor: time, at: time });
      }}
      onPointerMove={event => drag && setDrag({ ...drag, at: timeAt(event) })}
      onPointerUp={() => {
        if (drag && Math.abs(drag.at - drag.anchor) >= minimumWindow(extent)) {
          onView(windowAround(extent, (drag.anchor + drag.at) / 2, Math.abs(drag.at - drag.anchor)));
        }
        setDrag(undefined);
      }}
      onPointerCancel={() => setDrag(undefined)}
    >
      {spans.filter(span => span.parentId === undefined).map(span => (
        <rect
          key={span.spanId} x={x(Date.parse(span.start))} y={OVERVIEW.stepTop} height={OVERVIEW.stepHeight}
          width={Math.max(1, x(Date.parse(span.end)) - x(Date.parse(span.start)) - 1)} style={{ fill: colourOf(span.kind) }}
        />
      ))}
      {most > 0 && (
        <polyline
          className={styles.total}
          points={[`${x(extent.from)},${OVERVIEW.curveBase}`, ...points.map(point => `${x(Date.parse(point.at))},${OVERVIEW.curveBase - (point.total / most) * OVERVIEW.curveHeight}`)].join(' ')}
        />
      )}
      <rect className={styles.window} x={x(shown.from)} y={OVERVIEW.inset} width={Math.max(1, x(shown.to) - x(shown.from))} height={OVERVIEW.height - 2 * OVERVIEW.inset} />
    </svg>
  );
}
