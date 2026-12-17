import type { Footprint, RecordedFileChange, World, WorldNode } from '../../api/types';
import { linesOf } from '../../ui/highlight';
import { aroundRows, type ContentRow } from '../replay/panel';
import { enclosingFile } from './stage';
import { isDrawn } from './scene';

/** Keep a patch in the editor until the run opens a different file or another scene. */
export function changesAtCamera(footprint: Footprint, step: number, nodes: ReadonlyMap<string, WorldNode>) {
  const sets = footprint.changesets;
  const latest = sets?.findLast(set => set.step <= step);
  if (!sets || !latest) {
    return [];
  }
  if (latest.step < step && (
    footprint.calls?.some(call => call.step > latest.step && call.step <= step && isDrawn(call))
    || footprint.touches.some(touch => touch.step > latest.step && touch.step <= step && touch.kind !== 'seen'
      && enclosingFile(nodes, touch.node)?.content !== undefined)
  )) {
    return [];
  }
  return sets.filter(set => set.step === latest.step);
}

/** Look up a version in event order. The end-of-step frame may already contain a later write. */
export function textBefore(world: World, footprint: Footprint, node: string, end: number): string | undefined {
  for (let index = end - 1; index >= 0; index -= 1) {
    const { change } = footprint.events[index];
    if (change.type === 'setNode' && change.node === node && change.content !== undefined) {
      return change.content;
    }
    if (change.type === 'addNode' && change.node.id === node) {
      return change.node.content;
    }
    if (change.type === 'removeNode' && change.node === node) {
      return undefined;
    }
  }
  return world.nodes.find(candidate => candidate.id === node)?.content;
}

/** Use the mapper's line alignment, including old line numbers for deletions. */
export function recordedDiff(file: RecordedFileChange, world: World, footprint: Footprint) {
  const before = file.change === 'added' ? '' : textBefore(world, footprint, file.from ?? file.node, file.eventIndex);
  const after = file.change === 'deleted' ? '' : textBefore(world, footprint, file.node, file.eventIndex + 1);
  if (before === undefined || after === undefined) {
    throw new Error(`missing file version for ${file.node} at event ${file.eventIndex}`);
  }
  const oldLines = linesOf(before);
  const newLines = after === '' ? [] : linesOf(after);
  const rows: ContentRow[] = [];
  let next = 1;
  const contextUntil = (end: number) => {
    while (next < end) {
      rows.push({ kind: 'line', number: next, text: newLines[next - 1], change: 'same', seen: false });
      next += 1;
    }
  };
  for (const edit of file.edits) {
    contextUntil(edit.newStart);
    for (let number = edit.oldStart; number < edit.oldStart + edit.removed; number += 1) {
      rows.push({ kind: 'line', number, text: oldLines[number - 1], change: 'remove', seen: false });
    }
    for (let number = edit.newStart; number < edit.newStart + edit.added; number += 1) {
      rows.push({ kind: 'line', number, text: newLines[number - 1], change: 'add', seen: false });
    }
    next += edit.added;
  }
  contextUntil(newLines.length + 1);
  return { before, after, rows: aroundRows(rows, row => row.kind === 'line' && row.change !== 'same') };
}
