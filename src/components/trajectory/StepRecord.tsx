import { AtifFields } from './AtifStep';
import type { TrajectorySource } from './TrajectoryView';
import { TRAJECTORY_PAGE_SIZE, trajectoryPageStartOf } from '../../routes/runRecords';

/** A step as the trajectory records it, every field under its own name, read from the page of steps that holds it. */
export function StepRecord({ source, stepId }: { source: TrajectorySource; stepId: number }) {
  const step = source.usePage(trajectoryPageStartOf(stepId), TRAJECTORY_PAGE_SIZE).items.find(item => item.step_id === stepId);
  if (!step) {
    throw new Error(`the trajectory has no step ${stepId}`);
  }
  return <AtifFields record={step} />;
}
