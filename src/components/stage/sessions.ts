import type { StageCall, TerminalScene } from '../../api/types';

/*
 * The sessions terminal calls ran in, in the order they first ran.
 */

/** The sessions the calls ran in, in the order they first ran, the latest of which the panel shows. */
export function sessionsOf(calls: StageCall[]): string[] {
  return [...new Set(calls.map(call => sessionOf(call)))];
}

/** The shell a terminal call ran in. */
export function sessionOf(call: StageCall): string {
  if (call.scene.type !== 'terminal') {
    throw new Error(`call ${call.toolCallId} is not a terminal call`);
  }
  return (call.scene as TerminalScene).session;
}

