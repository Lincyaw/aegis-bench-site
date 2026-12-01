import type { Span, TracesView } from '../../api/types';

/** Milliseconds in one of each unit a column of durations may count in. */
export const MILLISECONDS_PER: Record<TracesView['durationUnit'], number> = { nanoseconds: 1e-6, microseconds: 1e-3, milliseconds: 1, seconds: 1000 };

/** A cell's value as text: text as it is, anything else as JSON. */
export function cellText(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value) ?? '';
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
