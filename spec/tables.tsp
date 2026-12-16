import "@typespec/http";

using Http;

namespace AegisBench;

/**
 * A task's files as the benchmark marks them and reads them. Tags set files apart, such as the data the agent sees only
 * after requesting it; a benchmark declares its kinds of tag and each task tags its own files. A file can also be read
 * as a table: a Parquet file of the task, or the Parquet copy a benchmark keeps of a file in a format the site cannot
 * read, such as a ClickHouse table dumped in its native format. Besides the plain table, a benchmark's configuration
 * names the views its tables can be read in, each with the columns that hold what the view shows.
 */

/** How a kind of tag looks. */
enum FileTagTone {
  /** Filled in the accent colour, for what changes how the agent reaches a file, such as data it must request */
  accent,

  /** A dashed outline, for a quieter remark */
  dashed,
}

/**
 * A tag on a task's file or directory. A file has its own tags and those of the directories that hold it; the tree
 * shows a tag on the entry it names, and on a directory that holds tagged entries, one partial tag of each kind.
 */
model FileTag {
  /** The kind of tag, as the benchmark names it, such as "On request" */
  name: string;

  /** What sets the entry apart within the kind, such as the source of data it belongs to; for a partial tag, every one the directory holds */
  label: string;

  /** What the tag means for the entry, in the language the task was written in; for a partial tag, the labels it holds, a line each */
  about: string;

  tone: FileTagTone;

  /** Only some of what the directory holds has a tag of the kind */
  partial: boolean;
}

/** The unit of a column of durations. */
enum DurationUnit {
  nanoseconds,
  microseconds,
  milliseconds,
  seconds,
}

/** Log entries, one to a row. */
model LogsView {
  kind: "logs";

  /** When the entry was written */
  time: string;

  /** What wrote it, such as a service */
  source: string;

  /** How loud it is, such as INFO or ERROR */
  level: string;

  message: string;

  /** The trace the entry was written in, when the logs record one */
  trace?: string;

  /** The task's file whose rows are the spans of those traces */
  traceFile?: string;
}

/** Spans, one to a row; the spans of one trace are drawn as a waterfall. */
model TracesView {
  kind: "traces";
  trace: string;
  span: string;

  /** The calling span, empty for a trace's root */
  parent: string;

  name: string;

  /** What ran the span, such as a service */
  source: string;

  start: string;
  duration: string;
  durationUnit: DurationUnit;
  status: string;

  /** The status of a failed span */
  failedStatus: string;
}

/** A way of reading a table beyond the plain table, with the columns it reads. */
@discriminated(#{ envelope: "none", discriminatorPropertyName: "kind" })
union TableView {
  logs: LogsView,
  traces: TracesView,
}

model TableColumn {
  name: string;

  /** The column's type as the file declares it, such as "INT64" or "MAP<STRING, STRING>" */
  type: string;
}

/** A file read as a table: its columns, how many rows it has, and the views the benchmark reads it in. */
model TableShape {
  /** Exact size of the Parquet file used by the viewer. TaskFile.size is the source size. */
  previewBytes: safeint;
  columns: TableColumn[];
  rows: int32;
  views: TableView[];
}

/** Which rows of a table to read: every condition holds at once. */
model TableRowQuery {
  /** Path of the file from the task's root */
  @query(#{ explode: true }) path: string;

  /** "<column>=<value>": rows whose column has the value */
  @query(#{ explode: true }) equals?: string[];

  /** "<column>=<text>": rows whose column holds the text, in any case */
  @query(#{ explode: true }) contains?: string[];
}

/** A page of a table's rows, each by column name, with how many rows match the query. */
model TableRowPage is Page<Record<unknown>>;
