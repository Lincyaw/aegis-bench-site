import type { StageCall, TerminalCommand } from '../../api/types';

/** Keep the ATIF call as the unit of playback even when it ran several commands. */
export function commandsOf(call: StageCall): TerminalCommand[] {
  if (call.scene.type !== 'terminal') {
    throw new Error(`call ${call.toolCallId} is not a terminal call`);
  }
  return [call.scene, ...(call.scene.following ?? [])];
}

