import { clsx } from 'clsx';
import { Suspense, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { LogsView, TableRowPage, TableShape, TracesView } from '../../api/types';
import { useLocalizedNavigate } from '../../i18n/localeContext';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { LIST_SEPARATOR } from '../../routes/comparison';
import { TABLE_PAGE_SIZE, type TableReading, type TableReadingView } from '../../routes/tables';
import { Loading } from '../../ui/content';
import { ScopeChip, SearchField, SegmentedControl, Select, TextLink } from '../../ui/controls';
import { Pager } from '../../ui/navigation';
import { TraceWaterfall } from '../replay/TraceWaterfall';
import { cellText, clockText, spansOf } from './tableRows';
import type { TaskFileAddress, TaskFileSource } from './TaskFileBrowser';
import styles from './TableFile.module.css';

/** The longest text a cell shows before it is cut; the whole value is in its title. */
const CELL_TEXT_LENGTH = 160;

/** What a table's parts need: where to read rows, the file, how it is read, and the address of another reading. */
interface TableContext {
  source: TaskFileSource;
  path: string;
  table: TableShape;
  reading: TableReadingView;
  addressOf: TaskFileAddress;
}

/**
 * A task file read as a table, a page of rows at a time: as the plain table, or in a view the benchmark names for it,
 * such as logs or traces. The reader keeps the rows whose column has a value, or searches a column for text; both,
 * and the page, are in the address.
 */
export function TableFile(context: TableContext) {
  const { t } = useTranslation();
  const navigate = useLocalizedNavigate();
  const { table, reading, path, addressOf } = context;
  const readings: TableReading[] = ['table', ...table.views.map(view => view.kind)];
  const go = (next: Partial<TableReadingView>) => navigate(addressOf(path, { ...reading, offset: 0, ...next }));
  return (
    <div className={styles.table}>
      <div className={styles.toolbar}>
        {readings.length > 1 && (
          <SegmentedControl
            label={t('tasks.readings.label')} value={reading.reading} onChange={next => go({ reading: next })}
            choices={readings.map(value => ({ value, label: t(`tasks.readings.${value}`) }))}
          />
        )}
        <ColumnSearch key={reading.reading} context={context} onSearch={(searchIn, search) => go({ searchIn, search: search || undefined })} />
        {reading.equals.map(condition => (
          <ScopeChip key={condition} name={condition} to={addressOf(path, { ...reading, offset: 0, equals: reading.equals.filter(other => other !== condition) })} />
        ))}
      </div>
      <Suspense fallback={<Loading />}>
        <TableReadingRows context={context} />
      </Suspense>
    </div>
  );
}

/** A column to search, at first the text the reading shows, and the text to search it for; the search runs when the reader presses Enter. */
export function ColumnSearch({ context, onSearch }: { context: TableContext; onSearch: (column: string, text: string) => void }) {
  const { t } = useTranslation();
  const { table, reading } = context;
  const view = table.views.find(candidate => candidate.kind === reading.reading);
  const shown = (() => {
    switch (view?.kind) {
      case 'logs': return view.message;
      case 'traces': return view.name;
      case undefined: return table.columns.find(column => column.type === 'STRING')?.name ?? table.columns[0].name;
    }
  })();
  const [column, setColumn] = useState(reading.searchIn ?? shown);
  const [text, setText] = useState(reading.search ?? '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(column, text);
  };
  return (
    <form className={styles.search} onSubmit={submit}>
      <Select label={t('tasks.searchIn')} variant="quiet" value={column} onChange={setColumn} choices={table.columns.map(({ name }) => ({ value: name, label: name }))} />
      <SearchField className={styles.searchField} label={t('tasks.search', { column })} value={text} onChange={setText} />
    </form>
  );
}

/** The rows the address asks for, drawn the way it reads them, and the pager under them. */
export function TableReadingRows({ context }: { context: TableContext }) {
  const { t } = useTranslation();
  const { source, path, reading, table, addressOf } = context;
  const page = source.useRows({
    path, equals: reading.equals, contains: reading.searchIn && reading.search ? [`${reading.searchIn}=${reading.search}`] : [],
    offset: reading.offset, limit: TABLE_PAGE_SIZE,
  });
  const navigate = useLocalizedNavigate();
  const view = table.views.find(candidate => candidate.kind === reading.reading);
  const rows = (() => {
    switch (view?.kind) {
      case 'logs': return <LogRows context={context} view={view} page={page} />;
      case 'traces': return <TraceRows context={context} view={view} page={page} />;
      case undefined: return <PlainRows context={context} page={page} />;
    }
  })();
  return (
    <>
      {page.total === 0 ? <p className="t-small c-faint">{t('tasks.noRows')}</p> : rows}
      {page.total > TABLE_PAGE_SIZE && (
        <Pager
          label={t('tasks.rows', { from: reading.offset + 1, to: reading.offset + page.items.length, total: page.total.toLocaleString() })}
          atStart={reading.offset === 0} atEnd={reading.offset + TABLE_PAGE_SIZE >= page.total}
          onPrevious={() => navigate(addressOf(path, { ...reading, offset: reading.offset - TABLE_PAGE_SIZE }))}
          onNext={() => navigate(addressOf(path, { ...reading, offset: reading.offset + TABLE_PAGE_SIZE }))}
        />
      )}
    </>
  );
}

/** A cell, cut when long; a value the column holds again can keep the rows that have it. */
export function Cell({ context, column, value }: { context: TableContext; column: string; value: unknown }) {
  const { t } = useTranslation();
  const { path, reading, addressOf } = context;
  const text = cellText(value);
  const shown = text.length > CELL_TEXT_LENGTH ? `${text.slice(0, CELL_TEXT_LENGTH)}…` : text;
  const condition = `${column}=${text}`;
  // The address joins conditions with the list separator, so a value holding it cannot be one.
  const keeps = text !== '' && text.length <= CELL_TEXT_LENGTH && !text.includes(LIST_SEPARATOR) && !reading.equals.includes(condition);
  return keeps
    ? <LocaleLink className={clsx(styles.cell, styles.keep)} title={t('tasks.keepValue', { column })} to={addressOf(path, { ...reading, offset: 0, equals: [...reading.equals, condition] })}>{shown}</LocaleLink>
    : <span className={styles.cell} title={text}>{shown}</span>;
}

/** The rows as they are: a column for each of the file's columns, its type under its name. */
export function PlainRows({ context, page }: { context: TableContext; page: TableRowPage }) {
  const { columns } = context.table;
  return (
    <div className={styles.scroll}>
      <table className={styles.grid}>
        <thead>
          <tr>{columns.map(column => <th key={column.name}><span className="t-micro">{column.name}</span><span className="t-mono c-faint">{column.type}</span></th>)}</tr>
        </thead>
        <tbody>
          {page.items.map((row, index) => (
            <tr key={index}>{columns.map(column => <td key={column.name} className="t-mono"><Cell context={context} column={column.name} value={row[column.name]} /></td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Log entries: time, source, level and message on a line, and the entry's other columns when it is opened. */
export function LogRows({ context, view, page }: { context: TableContext; view: LogsView; page: TableRowPage }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<number | undefined>();
  const shown = [view.time, view.source, view.level, view.message];
  return (
    <ol className={styles.logs}>
      {page.items.map((row, index) => {
        const trace = view.trace && cellText(row[view.trace]);
        return (
          <li key={index} className={styles.log} data-open={open === index ? '' : undefined}>
            <button type="button" className={styles.logLine} aria-expanded={open === index} onClick={() => setOpen(open === index ? undefined : index)}>
              <span className="t-mono c-faint" title={cellText(row[view.time])}>{clockText(row[view.time])}</span>
              <span className="t-small">{cellText(row[view.source])}</span>
              <span className={clsx(styles.level, 't-mono')} data-level={cellText(row[view.level]).toLowerCase()}>{cellText(row[view.level])}</span>
              <span className={clsx(styles.message, 't-mono')}>{cellText(row[view.message])}</span>
            </button>
            {open === index && (
              <div className={styles.logDetail}>
                <dl className={styles.fields}>
                  {context.table.columns.filter(column => !shown.includes(column.name)).map(column => (
                    <div key={column.name}><dt className="t-micro c-faint">{column.name}</dt><dd className="t-mono"><Cell context={context} column={column.name} value={row[column.name]} /></dd></div>
                  ))}
                </dl>
                {view.trace && view.traceFile && trace && (
                  <TextLink className="t-small" to={context.addressOf(view.traceFile, { reading: 'traces', equals: [`${view.trace}=${trace}`] })}>{t('tasks.openTrace')}</TextLink>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Spans: with one trace kept, its waterfall, where a source keeps that source's spans; otherwise a span to a line,
 * whose trace opens its waterfall.
 */
export function TraceRows({ context, view, page }: { context: TableContext; view: TracesView; page: TableRowPage }) {
  const { t } = useTranslation();
  const { path, reading, addressOf } = context;
  const navigate = useLocalizedNavigate();
  const traceKept = reading.equals.some(condition => condition.startsWith(`${view.trace}=`));
  if (traceKept) {
    const spans = spansOf(view, page.items);
    return (
      <TraceWaterfall
        spans={spans} node="" later={false}
        onSelect={source => navigate(addressOf(path, { ...reading, reading: 'traces', offset: 0, equals: [`${view.source}=${source}`] }))}
      />
    );
  }
  return (
    <>
      <p className="t-micro c-faint">{t('tasks.pickTrace', { column: view.trace })}</p>
      <ol className={styles.spans}>
        {spansOf(view, page.items).map(span => {
          const milliseconds = Date.parse(span.end) - Date.parse(span.start);
          return (
            <li key={`${span.traceId}:${span.spanId}`} className={styles.span} data-status={span.status}>
              <span className="t-mono c-faint">{clockText(span.start)}</span>
              <span className="t-small">{span.node}</span>
              <span className={clsx(styles.message, 't-mono')}>{span.name}</span>
              <span className="t-mono c-muted">{milliseconds.toFixed(1)} ms</span>
              <LocaleLink className={clsx(styles.cell, styles.keep, 't-mono')} to={addressOf(path, { reading: 'traces', equals: [`${view.trace}=${span.traceId}`] })}>{span.traceId}</LocaleLink>
            </li>
          );
        })}
      </ol>
    </>
  );
}
