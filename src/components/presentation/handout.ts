import { z } from 'zod';

/** Authored companions to a presentation, keyed by its section ids. Values include the units shown in the report. */
const Label = z.string().trim().min(1);
const FigureTable = z.object({
  caption: Label,
  rowLabel: Label,
  columnLabel: Label,
  columns: z.array(Label).min(1),
  rows: z.array(z.object({ label: Label, values: z.array(z.string()) })).min(1),
}).refine(table => table.rows.every(row => row.values.length === table.columns.length), 'Each row needs one value per column')
  .refine(table => new Set(table.rows.map(row => row.label)).size === table.rows.length, 'Row labels must be unique');

export const Handout = z.record(Label, z.object({ page: Label, summary: Label, table: FigureTable.optional() }));
export type Handout = z.infer<typeof Handout>;
export type FigureTable = z.infer<typeof FigureTable>;
