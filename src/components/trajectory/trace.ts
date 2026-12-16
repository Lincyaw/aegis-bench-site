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

/** A span's value of an attribute, when it gives the attribute a number. */
export function attributeOf(span: TraceSpan, key: string): number | undefined {
  const value = span.attributes[key];
  return typeof value === 'number' ? value : undefined;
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

/** The shortest readable interval, also the threshold for distinguishing a drag from a tap. */
export function minimumWindow(extent: Window): number {
  return Math.max(1, Math.ceil((extent.to - extent.from) / 200));
}

/** Centre a window on the selected call or the middle of the old window, keeping it inside the run. */
export function windowAround(extent: Window, centre: number, width: number): Window {
  const duration = Math.min(extent.to - extent.from, Math.max(minimumWindow(extent), Math.round(width)));
  const from = Math.min(extent.to - duration, Math.max(extent.from, Math.round(centre - duration / 2)));
  return { from, to: from + duration };
}

/** A millisecond offset shown as a clock. Keep the fraction when two ends can share a second. */
export function clockOf(offset: number): string {
  const seconds = Math.floor(offset / 1_000);
  const fraction = offset % 1_000;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}${fraction ? `.${String(fraction).padStart(3, '0')}` : ''}`;
}

/** Steps between ticks on the clock, in milliseconds: the first that gives no more ticks than the axis has room for. */
const TICK_STEPS = [
  100, 200, 500, 1_000, 2_000, 5_000, 10_000, 15_000, 30_000, 60_000, 120_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000, 7_200_000, 21_600_000, 43_200_000,
  86_400_000,
];

/** The room a tick's label takes on the axis, in pixels. */
export const TICK_ROOM = 80;

/** Where the axis marks the window, as offsets from the trace's start, with room for the final label. */
export function ticksOf(window: Window, start: number, fitting: number): number[] {
  const length = window.to - window.from;
  if (fitting < 1 || length < TICK_STEPS[0]) {
    return [window.from - start];
  }
  const step = TICK_STEPS.find(candidate => length / candidate <= fitting) ?? Math.ceil(length / fitting);
  const first = Math.ceil((window.from - start) / step) * step;
  const count = Math.floor((window.to - start - first) / step) + 1;
  return count > 0 ? Array.from({ length: count }, (_, index) => first + index * step) : [window.from - start];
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
