import { Scene, TaskRuns, Tasks, Trajectory, useCurrentBenchmark } from '@aegis-bench/site';
import example from '../landing/example.json';

const { task, run }: { task?: string; run?: string } = example;

export function FeaturedTrajectory() {
  return run ? <Trajectory run={run} /> : <Scene />;
}

export function FeaturedTask() {
  const { taskCount } = useCurrentBenchmark();
  return (
    <>
      {task && <TaskRuns task={task} />}
      {(!task || taskCount > 1) && <Tasks limit={4} />}
    </>
  );
}
