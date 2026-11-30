namespace AegisBench;

/** How the trajectory tab shows a run's trajectory: its steps a page at a time, or its trace on one clock. */
enum TrajectoryDisplay {
  steps,
  trace,
}

/**
 * One span of a run's trace. Every step whose `timestamp` the trajectory records is a span: one that records spans
 * under `extra.spans` lasts from the earliest of its timestamp and their starts to the latest of their ends, and holds
 * them, nested as their `parentId` nests them; one that records none lasts until the next such step.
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

/** The running total of a numeric attribute at one moment: the sum over the spans that give it and ended by then. */
model TracePoint {
  at: utcDateTime;
  total: float64;
}

/** An attribute some span of the trace gives a number, with its running total as each such span ends. */
model TraceAttribute {
  key: string;
  totals: TracePoint[];
}

/**
 * A run's trace: the span of every step the trajectory times, in step order, each followed by the spans inside it in
 * the order they start; and the numeric attributes the spans give, in the order they first appear. A trajectory that
 * times no step has no spans.
 */
model RunTrace {
  spans: TraceSpan[];
  attributes: TraceAttribute[];
}
