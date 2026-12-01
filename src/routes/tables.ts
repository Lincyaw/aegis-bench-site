import type { TableView } from '../api/types';
import { parseChoice, parseOffset, type AddressTable } from './address';
import { LIST_SEPARATOR } from './comparison';

/** How a task file read as a table is shown: as the plain table, or in one of the views its benchmark names. */
export const TABLE_READINGS = ['table', 'logs', 'traces'] as const satisfies readonly ('table' | TableView['kind'])[];
export type TableReading = (typeof TABLE_READINGS)[number];

/** Rows a table shows at a time. */
export const TABLE_PAGE_SIZE = 50;

/** What a task's files page keeps in its address about the table it shows. */
export interface TableReadingView {
  reading: TableReading;

  /** "<column>=<value>" conditions every row shown meets */
  equals: string[];

  /** The column searched, and the text its rows hold */
  searchIn?: string;
  search?: string;

  /** The first row shown, of those the conditions keep */
  offset: number;
}

export const TABLE_READING_PARAMS: AddressTable<TableReadingView> = { reading: 'table', equals: [], searchIn: undefined, search: undefined, offset: 0 };

export function parseTableReading(params: URLSearchParams): TableReadingView {
  return {
    reading: parseChoice(params, 'reading', TABLE_READINGS) ?? TABLE_READING_PARAMS.reading, equals: params.get('equals')?.split(LIST_SEPARATOR) ?? [],
    searchIn: params.get('searchIn') ?? undefined, search: params.get('search') ?? undefined, offset: parseOffset(params, TABLE_PAGE_SIZE),
  };
}
