import { cachedAsyncBuffer, parquetMetadataAsync, parquetReadObjects, parquetSchema, toJson, type AsyncBuffer, type FileMetaData, type SchemaTree } from 'hyparquet';
import picomatch from 'picomatch';
import type { BenchmarkFile, TableRowPage, TableShape } from '../api/types';
import { openTable, remembered } from './records';

/*
 * Task files read as tables. A table is a Parquet file read a byte range at a time, so a file of hundreds of megabytes
 * is read only as far as a page of rows needs. A query that keeps some rows reads the columns it tests in full once and
 * keeps which rows passed; a page of them then reads only the row groups that hold it.
 */

/** A table opened with its metadata. */
export interface OpenedTable {
  file: AsyncBuffer;
  metadata: FileMetaData;
}

/** Which rows a query keeps: each pair is a column and its value, or a column and text it holds in any case. */
export interface RowConditions {
  equals: [string, string][];
  contains: [string, string][];
}

const tables = new Map<string, Promise<OpenedTable>>();
const matches = new Map<string, Promise<number[]>>();

/** A table by its path in the benchmark's directory, opened once and kept as long as other reads are. */
export function openedTableOf(record: BenchmarkFile, table: string): Promise<OpenedTable> {
  return remembered(tables, `${record.id}/${table}`, async () => {
    const file = cachedAsyncBuffer(await openTable(record, table));
    return { file, metadata: await parquetMetadataAsync(file) };
  });
}

/** A column's type as the file declares it, with the types a map or a list holds. */
export function columnTypeOf({ element, children }: SchemaTree): string {
  const type = element.logical_type?.type ?? element.converted_type ?? element.type ?? 'GROUP';
  if (type === 'MAP' || type === 'MAP_KEY_VALUE') {
    const [key, value] = children[0].children;
    return `MAP<${columnTypeOf(key)}, ${columnTypeOf(value)}>`;
  }
  return type === 'LIST' ? `LIST<${columnTypeOf(children[0].children[0])}>` : type;
}

/** A task file's table as the API describes it: its columns, its rows, and the views of the benchmark whose pattern matches the file. */
export async function tableShapeOf(record: BenchmarkFile, path: string, table: string): Promise<TableShape> {
  const { file, metadata } = await openedTableOf(record, table);
  return {
    previewBytes: file.byteLength,
    columns: parquetSchema(metadata).children.map(column => ({ name: column.element.name, type: columnTypeOf(column) })),
    rows: Number(metadata.num_rows),
    views: (record.fileViews ?? []).filter(view => picomatch.isMatch(path, view.pattern)).map(view => view.view),
  };
}

/** The conditions of a request's "<column>=<value>" query parameters. */
export function rowConditionsOf(query: { getAll(name: 'equals' | 'contains'): string[] }): RowConditions {
  const pairOf = (condition: string): [string, string] => {
    const at = condition.indexOf('=');
    if (at < 1) {
      throw new Error(`"${condition}" is not <column>=<value>`);
    }
    return [condition.slice(0, at), condition.slice(at + 1)];
  };
  return { equals: query.getAll('equals').map(pairOf), contains: query.getAll('contains').map(pairOf) };
}

/** A cell as a query compares it: text as it is, any other value as JSON. */
export function cellTextOf(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/** The positions of the rows that meet every condition, reading only the columns the conditions test. */
export async function matchingRowsOf({ file, metadata }: OpenedTable, conditions: RowConditions): Promise<number[]> {
  const columns = [...new Set([...conditions.equals, ...conditions.contains].map(([column]) => column))];
  const rows = await parquetReadObjects({ file, metadata, columns });
  return rows.flatMap((row, index) => {
    const meets = conditions.equals.every(([column, value]) => cellTextOf(toJson(row[column])) === value)
      && conditions.contains.every(([column, text]) => cellTextOf(toJson(row[column])).toLowerCase().includes(text.toLowerCase()));
    return meets ? [index] : [];
  });
}

/** A page of the rows that meet the conditions, in the file's order, and how many meet them. */
export async function tableRowsOf(record: BenchmarkFile, table: string, conditions: RowConditions, offset: number, limit: number): Promise<TableRowPage> {
  const opened = await openedTableOf(record, table);
  const { file, metadata } = opened;
  if (conditions.equals.length + conditions.contains.length === 0) {
    const total = Number(metadata.num_rows);
    const rowEnd = Math.min(total, offset + limit);
    const rows = offset < rowEnd ? await parquetReadObjects({ file, metadata, rowStart: offset, rowEnd }) : [];
    return { items: rows.map(row => toJson(row) as Record<string, unknown>), total };
  }
  const key = `${record.id}/${table}?${JSON.stringify(conditions)}`;
  const matching = await remembered(matches, key, () => matchingRowsOf(opened, conditions));
  const page = matching.slice(offset, offset + limit);
  const ends = metadata.row_groups.reduce<number[]>((sums, group) => [...sums, (sums.at(-1) ?? 0) + Number(group.num_rows)], []);
  const byGroup = Map.groupBy(page, index => ends.findIndex(end => index < end));
  const rows = await Promise.all([...byGroup.values()].map(async positions => {
    const [first, last] = [positions[0], positions[positions.length - 1]];
    const read = await parquetReadObjects({ file, metadata, rowStart: first, rowEnd: last + 1 });
    return positions.map(position => read[position - first]);
  }));
  return { items: rows.flat().map(row => toJson(row) as Record<string, unknown>), total: matching.length };
}
