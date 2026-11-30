namespace AegisBench;

/** How the trajectory tab shows a run's trajectory: its steps a page at a time, or its trace on one clock. */
enum TrajectoryDisplay {
  steps,
  trace,
}

/**
 * One span of a run's trace. Every step whose `timestamp` the trajectory records is a span: it starts at that moment
 * and ends where the next such step starts. The spans a step records under `extra.spans` sit inside it, nested as
 * their `parentId` nests them.
 */
model TraceSpan {
  /** Unique in the run */
  spanId: string;

  /** The span this one sits in; absent for a step's span */
  parentId?: string;

  /** The `step_id` of the step the span belongs to */
  stepId: int32;

  /** As the trajectory records it; a step's span is named by its tool calls' `function_name`, or else by its `source` */
  name: string;

  /** What the span is, in the trajectory's own words; a step's span has the step's `source` */
  kind: string;

  start: utcDateTime;
  end: utcDateTime;

  /** A step's span failed when one of its observation results has `extra.failed` set */
  status: SpanStatus;

  /** Everything else the trajectory records about the span, shown as it is; a step's span has the step's `metrics` */
  attributes: Record<unknown>;
}

/** A run's trace: the span of every step the trajectory times, and the spans inside them, in the order they start. */
model RunTrace {
  spans: TraceSpan[];
}
