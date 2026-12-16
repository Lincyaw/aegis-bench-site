import type { Span, TracesView } from '../../api/types';

/** Milliseconds in one of each unit a column of durations may count in. */
export const MILLISECONDS_PER: Record<TracesView['durationUnit'], number> = { nanoseconds: 1e-6, microseconds: 1e-3, milliseconds: 1, seconds: 1000 };
export const UNIT_SYMBOL: Record<TracesView['durationUnit'], string> = { nanoseconds: 'ns', microseconds: 'µs', milliseconds: 'ms', seconds: 's' };

/** Preserve precision below a millisecond instead of subtracting two truncated Date objects. */
export function durationText(value: unknown, unit: TracesView['durationUnit']): string {
  const raw = cellText(value);
  const ms = Number(raw) * MILLISECONDS_PER[unit];
  if (!raw || !Number.isFinite(ms)) {
    return raw;
  }
  if (ms > 0 && ms < 0.001) {
    return '<0.001 ms';
  }
  return ms >= 1000 ? `${Number((ms / 1000).toFixed(3))} s` : `${Number(ms.toFixed(3))} ms`;
}

/** A cell's value as text: text as it is, anything else as JSON. */
export function cellText(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value) ?? '';
}

/** A moment a cell holds, as a clock reads it to the millisecond; the cell's text when it holds none. */
export function clockText(value: unknown): string {
  const text = cellText(value);
  const time = Date.parse(text);
  return Number.isNaN(time) ? text : new Date(time).toISOString().slice(11, 23);
}

/** Rows of spans as the replay draws spans: a span whose parent the rows do not hold starts a branch of its own. */
export function spansOf(view: TracesView, rows: Record<string, unknown>[]): Span[] {
  const ids = new Set(rows.map(row => cellText(row[view.span])));
  return rows.map(row => {
    const start = Date.parse(cellText(row[view.start]));
    const parent = cellText(row[view.parent]);
    return {
      traceId: cellText(row[view.trace]), spanId: cellText(row[view.span]), ...(ids.has(parent) && { parentId: parent }),
      node: cellText(row[view.source]), name: cellText(row[view.name]),
      start: new Date(start).toISOString(), end: new Date(start + Number(row[view.duration]) * MILLISECONDS_PER[view.durationUnit]).toISOString(),
      status: cellText(row[view.status]) === view.failedStatus ? 'error' : 'ok',
    };
  });
}
