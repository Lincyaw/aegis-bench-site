import type { Footprint, RunSignals, StageCall, StageScene, StageSceneType, TrajectoryStep, World } from '../../api/types';
import type { ReplayFrame } from '../replay/frame';

/*
 * What every scene of the stage is given: the call's scene, the world as it stands at the step, the run's footprint
 * and signals, the clock the steps keep, and the ways out of a scene, to a step or to another node.
 */

export interface SceneProps<S extends StageScene = StageScene> {
  scene: S;

  /** The call the scene was drawn for, which a scene shown as recorded reads */
  call: StageCall;
  frame: ReplayFrame;
  world: World;
  footprint: Footprint;
  signals: RunSignals;
  steps: TrajectoryStep[];
  step: number;

  /** The moment of the step, on the clock the world's signals keep */
  moment: number | undefined;

  /** The moments of the steps that touched the scene's node, which a chart ticks */
  ticks: number[];

  /** Goes to the step nearest a moment */
  onStep: (step: number) => void;

  /** Opens a node, as browsing to it */
  onBrowse: (node: string) => void;
}

/** The scenes the stage draws: a terminal call prints in the terminal below, and what the mapper gives no scene shows as recorded. */
export type DrawnScene = Exclude<StageSceneType, 'terminal'>;

/** Whether a call's scene is drawn above the terminal rather than printed in it. */
export function isDrawn(call: StageCall): call is StageCall & { scene: Exclude<StageScene, { type: 'terminal' }> } {
  return call.scene.type !== 'terminal';
}
