import type { Footprint, RunSignals, StageCall, StageScene, StageSceneType, World } from '../../api/types';
import type { ReplayFrame } from '../replay/frame';

/*
 * What every scene of the stage is given: the call's scene, the world as it stands at the step, the run's footprint
 * and signals, the clock the steps keep, and the ways out of a scene, to a step or to another node.
 */

export interface SceneProps<S extends StageScene = StageScene> {
  scene: S;

  frame: ReplayFrame;
  world: World;
  footprint: Footprint;
  signals: RunSignals;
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

/** The assistant holds plain tool records. The terminal holds commands. */
export type DrawnScene = Exclude<StageSceneType, 'terminal' | 'record'>;

/** Whether a call's scene is drawn above the terminal rather than printed in it. */
export function isDrawn(call: StageCall): call is StageCall & { scene: Extract<StageScene, { type: DrawnScene }> } {
  return call.scene.type !== 'terminal' && call.scene.type !== 'record';
}
