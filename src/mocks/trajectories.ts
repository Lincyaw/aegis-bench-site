import type { RunTrace, StepSpan, SubmissionVerdict, TimelineMark, TimelineStep, TraceSpan, Trajectory, TrajectoryStep } from '../api/types';
import { benchmarkOf } from './benchmarks';
import { openedIndexes, readTrajectory } from './records';

/** The run's trajectory in ATIF-v1.8, a record in its original language, or nothing when there is no such run. */
export async function trajectoryOf(runId: string): Promise<Trajectory | undefined> {
  const located = openedIndexes().runs.get(runId);
  return located && readTrajectory(benchmarkOf(located.benchmarkId).record, runId);
}

/** The server's marking rule for a step: a submission by its verdict, a call to one of the benchmark's change tools as a change, any other step as an action. */
export function markOf(step: TrajectoryStep, changeTools: string[]): TimelineMark {
  const submission = (step.observation?.results[0]?.extra as { submission?: SubmissionVerdict } | undefined)?.submission;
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
 * The server's rule for a run's trace: every step the trajectory times is a span from its timestamp to the next timed
 * step's, or to the end of its last span when none follows; the spans it records under `extra.spans` sit inside it.
 */
export function traceOf(trajectory: Trajectory): RunTrace {
  const timed = trajectory.steps.filter(step => step.timestamp !== undefined);
  const spans = timed.flatMap((step, index): TraceSpan[] => {
    const start = step.timestamp;
    if (start === undefined) {
      throw new Error(`step ${step.step_id} has no timestamp`);
    }
    const recorded = (step.extra as { spans?: StepSpan[] } | undefined)?.spans ?? [];
    const own = `${STEP_SPAN_PREFIX}${step.step_id}`;
    const end = timed[index + 1]?.timestamp ?? [start, ...recorded.map(span => span.end)].reduce((latest, time) => (Date.parse(time) > Date.parse(latest) ? time : latest));
    const failed = step.observation?.results.some(result => (result.extra as { failed?: boolean } | undefined)?.failed === true) ?? false;
    return [
      {
        spanId: own, stepId: step.step_id, name: step.tool_calls?.map(call => call.function_name).join(', ') || step.source, kind: step.source,
        start, end, status: failed ? 'error' : 'ok', attributes: step.metrics ?? {},
      },
      ...recorded.map(span => ({ ...span, parentId: span.parentId ?? own, stepId: step.step_id, attributes: span.attributes ?? {} })),
    ];
  });
  return { spans: spans.toSorted((first, second) => Date.parse(first.start) - Date.parse(second.start)) };
}
