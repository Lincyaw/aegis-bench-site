import type { TFunction } from 'i18next';
import type { StageCall } from '../../api/types';

/*
 * The name a stage tab shows: the file a call opens, or what the scene is when it opens none, in the page's words.
 */

/** The word a signal scene goes by, which the caption over the scene repeats. */
const SIGNAL_WORDS = { logs: 'logs', metrics: 'metrics', traces: 'traces' } as const;

export function tabName(call: StageCall, t: TFunction): string {
  const scene = call.scene;
  switch (scene.type) {
    case 'file':
      return scene.node.replace(/^[a-z]+:/, '').split('/').at(-1) ?? scene.node;
    case 'signals':
      return `${SIGNAL_WORDS[scene.kind]} ${scene.node.replace(/^[a-z]+:/, '').split('/').at(-1) ?? scene.node}`;
    case 'files':
      return t('console.replay.stage.tab.files', { count: scene.reads.length });
    case 'search':
      return scene.pattern;
    case 'changeset':
      return t('console.replay.stage.tab.changeset', { count: scene.files.length });
    case 'plan':
      return t('console.replay.stage.side.plan');
    case 'subagent':
      return t('console.replay.stage.tab.agents', { count: scene.agents.length });
    case 'topology':
      return scene.layer;
    case 'terminal':
      return '';
    case 'record':
      return call.intent ?? call.toolCallId;
  }
}
