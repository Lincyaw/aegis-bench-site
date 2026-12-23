import type { RunTrace, StepSpan, SubmissionVerdict, TimelineMark, TimelineStep, TracePoint, TraceSpan, Trajectory, TrajectoryStep } from '../api/types';
import { benchmarkOf } from './benchmarks';
import { isFailedResult } from './consoleRuns';
import { openedIndexes, readTrajectory } from './records';

/** The run's trajectory in ATIF-v1.8, a record in its original language, or nothing when there is no such run. */
export async function trajectoryOf(runId: string): Promise<Trajectory | undefined> {
  const located = openedIndexes().runs.get(runId);
  const record = located && benchmarkOf(located.benchmarkId).record;
  return record && !record.blocks.resultsOnly ? readTrajectory(record, runId) : undefined;
}

/** The server's marking rule for a step: a submission by its verdict, a call to one of the benchmark's change tools as a change, any other step as an action. */
export function markOf(step: TrajectoryStep, changeTools: string[]): TimelineMark {
  const submission = step.observation?.results
    .map(result => (result.extra as { submission?: SubmissionVerdict } | undefined)?.submission)
    .find(verdict => verdict !== undefined);
  if (submission) {
    return submission.passed ? 'submitPassed' : 'submitFailed';
  }
  const tool = step.tool_calls?.[0]?.function_name;
  return tool !== undefined && changeTools.includes(tool) ? 'change' : 'action';
}

/** Every agent step of a trajectory with its mark, in step order. */
export function timelineOf(trajectory: Trajectory, changeTools: string[]): TimelineStep[] {
  return trajectory.steps.filter(step => step.source === 'agent').map(step => ({ stepId: step.step_id, mark: markOf(step, changeTools) }));
}

/** The prefix of a step's own span id. */
const STEP_SPAN_PREFIX = 'step-';

/**
 * The server's rule for a run's trace: every step the trajectory times is a span. One that records spans under
 * `extra.spans` runs from the earliest of its timestamp and their starts to the latest of their ends, with them inside
 * it; one that records none runs from its timestamp to the next timed step's, or ends where it starts when none follows.
 */
export function traceOf(trajectory: Trajectory): RunTrace {
  const timed = trajectory.steps.filter(step => step.timestamp !== undefined);
  const spans = timed.flatMap((step, index): TraceSpan[] => {
    const at = step.timestamp;
    if (at === undefined) {
      throw new Error(`step ${step.step_id} has no timestamp`);
    }
    const recorded = (step.extra as { spans?: StepSpan[] } | undefined)?.spans ?? [];
    const own = `${STEP_SPAN_PREFIX}${step.step_id}`;
    const byTime = (first: string, second: string) => Date.parse(first) - Date.parse(second);
    const start = [at, ...recorded.map(span => span.start)].toSorted(byTime)[0];
    const end = recorded.length > 0 ? recorded.map(span => span.end).toSorted(byTime).at(-1) ?? at : timed[index + 1]?.timestamp ?? at;
    const failed = step.observation?.results.some(result => isFailedResult(result.extra)) ?? false;
    return [
      {
        spanId: own, stepId: step.step_id, name: step.tool_calls?.map(call => call.function_name).join(', ') || step.source, kind: step.source,
        start, end, status: failed ? 'error' : 'ok', attributes: step.metrics ?? {},
      },
      ...recorded.map(span => ({ ...span, parentId: span.parentId ?? own, stepId: step.step_id, attributes: span.attributes ?? {} }))
        .toSorted((first, second) => Date.parse(first.start) - Date.parse(second.start)),
    ];
  });
  const numeric = (span: TraceSpan, key: string) => (typeof span.attributes[key] === 'number' ? span.attributes[key] : undefined);
  const keys = [...new Set(spans.flatMap(span => Object.keys(span.attributes).filter(key => numeric(span, key) !== undefined)))];
  const attributes = keys.map(key => {
    const given = spans.flatMap(span => {
      const value = numeric(span, key);
      return value === undefined ? [] : [{ at: span.end, value }];
    }).toSorted((first, second) => Date.parse(first.at) - Date.parse(second.at));
    return { key, totals: given.reduce<TracePoint[]>((points, { at, value }) => [...points, { at, total: (points.at(-1)?.total ?? 0) + value }], []) };
  });
  return { spans, attributes };
}
