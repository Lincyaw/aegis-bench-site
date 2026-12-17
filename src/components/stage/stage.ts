import type { Footprint, NodeStatus, StageCall, StageScene, StepTotal, SubagentScene, PlanScene, Touch, TouchKind, WorldNode } from '../../api/types';
import type { ReplayFrame } from '../replay/frame';
import { rangesOf } from '../replay/panel';

/*
 * What the stage shows at a step, worked out from the footprint the mapper drew: which calls the step makes, which
 * node the camera follows, what the terminal holds, and how the run's totals and plans stood.
 */

/** The calls a step makes, in the order the mapper listed them. */
export function callsAt(footprint: Footprint, step: number): StageCall[] {
  return (footprint.calls ?? []).filter(call => call.step === step);
}

/** The strongest way the calls given touched a node, which colours a tab. */
export function kindOfCall(call: StageCall, touches: Touch[]): TouchKind | undefined {
  const kinds = touches.filter(touch => touch.toolCallId === call.toolCallId).map(touch => touch.kind);
  return (['write', 'read', 'seen'] as const).find(kind => kinds.includes(kind));
}

/** The nodes a scene names, the first of which the camera follows. */
export function nodesOfScene(scene: StageScene): string[] {
  switch (scene.type) {
    case 'file':
    case 'signals':
      return [scene.node];
    case 'files':
      return scene.reads.map(read => read.node);
    case 'search':
      return scene.hits.map(hit => hit.node);
    case 'changeset':
      return scene.files.map(file => file.node);
    case 'topology':
      return scene.focus;
    case 'terminal':
    case 'plan':
    case 'subagent':
    case 'record':
      return [];
  }
}

/** A symbol belongs to its enclosing file even when it is nested inside a class. */
export function enclosingFile(nodes: ReadonlyMap<string, WorldNode>, id: string): WorldNode | undefined {
  let node = nodes.get(id);
  while (node && node.type !== 'file') {
    node = node.parent === undefined ? undefined : nodes.get(node.parent);
  }
  return node;
}

/** Shell commands leave the editor open. Runs without editor scenes have only the mapper's file reads and writes. */
export function cameraFiles(footprint: Footprint, step: number, nodes: ReadonlyMap<string, WorldNode>): WorldNode[] {
  const reads = new Map<string, WorldNode>();
  const other = new Map<string, WorldNode>();
  for (const touch of footprint.touches) {
    if (touch.step === step && touch.kind === 'read') {
      const file = nodes.get(touch.node);
      if (file?.content !== undefined) {
        (rangesOf(touch.view).length ? reads : other).set(file.id, file);
      }
    }
  }
  if (reads.size || other.size) {
    return [...new Set([...reads.values(), ...other.values()])];
  }
  const opened = footprint.calls?.findLast(call => call.step <= step && (call.scene.type === 'file' || call.scene.type === 'files'));
  if (opened) {
    const available = nodesOfScene(opened.scene).map(id => nodes.get(id)).filter(node => node !== undefined);
    if (available.length > 0) {
      return available;
    }
  }
  const files = new Map<string, WorldNode>();
  let latest = -1;
  for (let index = footprint.touches.length - 1; index >= 0; index -= 1) {
    const touch = footprint.touches[index];
    if (touch.step < latest) {
      break;
    }
    if (touch.step > step || touch.kind === 'seen') {
      continue;
    }
    const file = enclosingFile(nodes, touch.node);
    if (file?.content !== undefined) {
      latest = touch.step;
      files.set(file.id, file);
    }
  }
  return [...files.values()];
}

/** The terminal calls up to a step, the earliest first, which the terminal prints one after another. */
export function terminalsUpTo(footprint: Footprint, step: number): StageCall[] {
  return (footprint.calls ?? []).filter(call => call.step <= step && call.scene.type === 'terminal');
}

/** The latest plan the calls up to a step set. */
export function planUpTo(footprint: Footprint, step: number): PlanScene | undefined {
  return (footprint.calls ?? []).flatMap(call => (call.scene.type === 'plan' && call.step <= step ? [call.scene] : [])).at(-1);
}

/** The agents the latest call up to a step handed work to. */
export function subagentsUpTo(footprint: Footprint, step: number): SubagentScene | undefined {
  return (footprint.calls ?? []).flatMap(call => (call.scene.type === 'subagent' && call.step <= step ? [call.scene] : [])).at(-1);
}

/** The totals at a step, and at the step before it, which the HUD shows as the step's increase. */
export function totalsAt(totals: StepTotal[], step: number): { now?: StepTotal; before?: StepTotal } {
  const index = totals.findIndex(entry => entry.step === step);
  return index < 0 ? {} : { now: totals[index], before: totals[index - 1] };
}

/** The total of each status over the layers that record one, which the HUD shows as the world's health. */
export function statusCounts(entry: StepTotal | undefined): Map<string, number> {
  const counts = new Map<string, number>();
  for (const tally of entry?.statuses ?? []) {
    for (const status of ['healthy', 'degraded', 'down'] as const) {
      counts.set(status, (counts.get(status) ?? 0) + tally[status]);
    }
  }
  return counts;
}

/** How the tests of a layer the world gives status words for stand at a step. */
export function testsOf(entry: StepTotal | undefined, layers: string[]): { passed: number; total: number } | undefined {
  const tallies = entry?.statuses.filter(tally => layers.includes(tally.layer)) ?? [];
  if (tallies.length === 0) {
    return undefined;
  }
  return {
    passed: tallies.reduce((sum, tally) => sum + tally.healthy, 0),
    total: tallies.reduce((sum, tally) => sum + tally.healthy + tally.degraded + tally.down, 0),
  };
}

/** The worst status of a layer at a step, which its dot shows. */
export function worstStatus(entry: StepTotal | undefined, layer: string): NodeStatus | undefined {
  const tally = entry?.statuses.find(candidate => candidate.layer === layer);
  if (!tally || tally.healthy + tally.degraded + tally.down === 0) {
    return undefined;
  }
  return tally.down > 0 ? 'down' : tally.degraded > 0 ? 'degraded' : 'healthy';
}

/** The nodes the world has at a step, the ones its events added included. */
export function frameNode(frame: ReplayFrame, id: string): WorldNode | undefined {
  return frame.nodes.find(node => node.id === id);
}

/** What a call did to a file, as the changeset scene lists it. */
export function changedBy(frame: ReplayFrame, id: string): 'add' | 'remove' | 'set' | undefined {
  return frame.changes.get(id);
}

/** A file's line count, which the stage's caption shows beside a file. */
export function lineCountOf(node: WorldNode | undefined): number | undefined {
  return node?.content === undefined ? undefined : node.content.replace(/\n$/, '').split('\n').length;
}

/** A count of tokens in thousands or millions, as the HUD reads it. */
export function compactTokens(value: number): string {
  return value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1_000 ? `${(value / 1_000).toFixed(1)}k` : String(value);
}

/** A length of time as minutes and seconds. */
export function elapsedClock(seconds: number): string {
  const whole = Math.round(seconds);
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

/** The steps a run stopped at, by their place among the steps: what it submitted, whether the submission passed or failed. */
export function milestonesOf(timeline: { stepId: number; mark: string }[], steps: number[]): number[] {
  const index = new Map(steps.map((step, at) => [step, at]));
  return timeline.flatMap(entry => (entry.mark === 'submitPassed' || entry.mark === 'submitFailed' ? [index.get(entry.stepId) ?? -1] : [])).filter(at => at >= 0);
}
