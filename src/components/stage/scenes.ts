import type { ComponentType } from 'react';
import type { DrawnScene, SceneProps } from './scene';
import { SceneChangeset } from './ChangesetScene';
import { SceneFile, SceneFiles } from './FileScenes';
import { ScenePlan, SceneSubagent } from './AgentScenes';
import { SceneSearch } from './SearchScene';
import { SceneSignals } from './SignalScenes';
import { SceneRecord, SceneTopology } from './WorldScenes';

/*
 * The scene each kind of call shows as. A call whose scene the mapper left out shows as recorded, and a shell's call
 * prints in the terminal below; the stage never works out a scene of its own from a call's name or arguments.
 */

type SceneOf<T extends DrawnScene> = Extract<SceneProps['scene'], { type: T }>;

export const SCENES: { [T in DrawnScene]: ComponentType<SceneProps<SceneOf<T>>> } = {
  file: SceneFile,
  files: SceneFiles,
  search: SceneSearch,
  changeset: SceneChangeset,
  plan: ScenePlan,
  subagent: SceneSubagent,
  signals: SceneSignals,
  topology: SceneTopology,
  record: SceneRecord,
};
