import type { TraceSpan } from '../../api/types';

/* How a trace is read: its spans as a tree, the kinds and attributes the data gives them, and its clock. */

/** One row of a trace's tree: a span, how deep it sits and whether spans sit inside it. */
export interface TraceRow {
  span: TraceSpan;
  depth: number;
  parent: boolean;
}

/** The spans in call order, each followed by the spans inside it unless it is folded. */
export function traceRowsOf(spans: TraceSpan[], folded: ReadonlySet<string>): TraceRow[] {
  const children = Map.groupBy(spans.filter(span => span.parentId !== undefined), span => span.parentId);
  const visit = (span: TraceSpan, depth: number): TraceRow[] => {
    const inside = children.get(span.spanId) ?? [];
    return [{ span, depth, parent: inside.length > 0 }, ...(folded.has(span.spanId) ? [] : inside.flatMap(child => visit(child, depth + 1)))];
  };
  return spans.filter(span => span.parentId === undefined).flatMap(root => visit(root, 0));
}

/** The kinds the spans carry, in the order they first appear; each takes the next categorical colour. */
export function kindsOf(spans: TraceSpan[]): string[] {
  return [...new Set(spans.map(span => span.kind))];
}

/** The categorical colour slots, used in order and again from the first when the kinds outnumber them. */
export const KIND_COLOURS = 7;

/** The attributes some span gives a number, in the order they first appear. */
export function numericAttributesOf(spans: TraceSpan[]): string[] {
  return [...new Set(spans.flatMap(span => Object.entries(span.attributes).filter(([, value]) => typeof value === 'number').map(([key]) => key)))];
}

/** A span's value of an attribute, when it gives the attribute a number. */
export function attributeOf(span: TraceSpan, key: string): number | undefined {
  const value = span.attributes[key];
  return typeof value === 'number' ? value : undefined;
}

/** The running total of an attribute over the spans that give it, as each span ends: the times and totals in order. */
export function cumulativeOf(spans: TraceSpan[], key: string): { time: number; total: number }[] {
  const given = spans.flatMap(span => {
    const value = attributeOf(span, key);
    return value === undefined ? [] : [{ time: Date.parse(span.end), value }];
  }).toSorted((first, second) => first.time - second.time);
  return given.reduce<{ time: number; total: number }[]>((points, { time, value }) => [...points, { time, total: (points.at(-1)?.total ?? 0) + value }], []);
}

/** A stretch of the trace's clock, in milliseconds since the epoch. */
export interface Window {
  from: number;
  to: number;
}

/** The whole trace's stretch: from the first span's start to the last span's end. */
export function extentOf(spans: TraceSpan[]): Window {
  return { from: Math.min(...spans.map(span => Date.parse(span.start))), to: Math.max(...spans.map(span => Date.parse(span.end))) };
}

/** Steps between ticks on the clock, in milliseconds: the first that gives no more ticks than the axis has room for. */
const TICK_STEPS = [100, 200, 500, 1_000, 2_000, 5_000, 10_000, 15_000, 30_000, 60_000, 120_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000];

/** The room a tick's label takes on the axis, in pixels. */
export const TICK_ROOM = 56;

/** Where the axis marks the window, as offsets from the trace's start, and the step between the marks, on an axis that fits this many. */
export function ticksOf(window: Window, start: number, fitting: number): { offsets: number[]; step: number } {
  const length = window.to - window.from;
  const most = Math.max(1, fitting);
  const step = TICK_STEPS.find(candidate => length / candidate <= most) ?? TICK_STEPS[TICK_STEPS.length - 1];
  const first = Math.ceil((window.from - start) / step) * step;
  return { offsets: Array.from({ length: Math.floor((window.to - start - first) / step) + 1 }, (_, index) => first + index * step), step };
}

/** An offset on the axis, written to the precision of the step between marks: minutes and seconds, seconds, or milliseconds. */
export function formatTick(offset: number, step: number): string {
  if (step >= 60_000) {
    const seconds = Math.round(offset / 1_000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
  return step >= 1_000 ? `${offset / 1_000} s` : `${offset} ms`;
}

/** A stretch of time as the trace writes it: milliseconds under a second, seconds under a minute, then minutes and seconds. */
export function formatSpan(milliseconds: number): string {
  if (milliseconds < 1_000) {
    return `${Math.round(milliseconds)} ms`;
  }
  if (milliseconds < 60_000) {
    return `${(milliseconds / 1_000).toFixed(milliseconds < 10_000 ? 2 : 1)} s`;
  }
  const seconds = Math.round(milliseconds / 1_000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
