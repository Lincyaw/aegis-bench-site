import { diffLines } from 'diff';
import type { Footprint, LineEdit, RecordedFileChange, StageChangeset, World } from '../src/api/types';

/** Advance the source baseline at each event, including successive writes in the same step. */
export function* fileRevisions(world: World, footprint: Footprint) {
  const texts = new Map(world.nodes.filter(node => node.type === 'file').map(node => [node.id, node.content]));
  for (const [eventIndex, { step, toolCallId, change }] of footprint.events.entries()) {
    if (change.type === 'addEdge' || change.type === 'removeEdge') {
      continue;
    }
    const node = change.type === 'addNode' ? change.node.id : change.node;
    if (change.type === 'addNode' ? change.node.type !== 'file' : !texts.has(node)) {
      continue;
    }
    const before = change.type === 'addNode' ? '' : texts.get(node);
    if (change.type === 'removeNode') {
      texts.delete(node);
    } else if (change.type === 'addNode') {
      texts.set(node, change.node.content);
    } else if (change.content !== undefined) {
      texts.set(node, change.content);
    } else {
      continue;
    }
    const after = change.type === 'removeNode' ? '' : texts.get(node);
    if (before === undefined || after === undefined || before === after) {
      continue;
    }
    const kind = ({ addNode: 'added', removeNode: 'deleted', setNode: 'modified' } as const)[change.type];
    yield { step, toolCallId, eventIndex, node, before, after, kind };
  }
}

/** Offline mappers call this after ordering the events. Source text stays in the world and events. */
export function changesetsOf(world: World, footprint: Footprint): StageChangeset[] {
  const sets: StageChangeset[] = [];
  for (const { step, toolCallId, eventIndex, node, before, after, kind } of fileRevisions(world, footprint)) {
    let set = sets.at(-1);
    if (!set || set.step !== step || set.toolCallId !== toolCallId) {
      set = { step, toolCallId, files: [] };
      sets.push(set);
    }
    const edits: LineEdit[] = [];
    let oldStart = 1;
    let newStart = 1;
    let added = 0;
    let removed = 0;
    for (const part of diffLines(before, after)) {
      if (part.added || part.removed) {
        const previous = edits.at(-1);
        const edit = previous && previous.oldStart + previous.removed === oldStart
          ? previous : { oldStart, newStart, removed: 0, added: 0 };
        if (edit !== previous) {
          edits.push(edit);
        }
        if (part.added) {
          added += part.count;
          edit.added += part.count;
        } else {
          removed += part.count;
          edit.removed += part.count;
        }
      }
      oldStart += part.added ? 0 : part.count;
      newStart += part.removed ? 0 : part.count;
    }
    set.files.push({ node, eventIndex, change: kind, added, removed, edits });
  }
  return sets;
}

/** Validate ranges against both snapshots without prescribing how a mapper aligns repeated lines. */
export function matchesRevision(file: RecordedFileChange, before: string, after: string): boolean {
  const oldLines = before === '' ? [] : before.split(/(?<=\n)/);
  const newLines = after === '' ? [] : after.split(/(?<=\n)/);
  let old = 0;
  let next = 0;
  let removed = 0;
  let added = 0;
  for (const edit of file.edits) {
    const gap = edit.oldStart - 1 - old;
    if (gap < 0 || gap !== edit.newStart - 1 - next || edit.removed + edit.added === 0
      || old + gap + edit.removed > oldLines.length || next + gap + edit.added > newLines.length) {
      return false;
    }
    for (let i = 0; i < gap; i += 1) {
      if (oldLines[old + i] !== newLines[next + i]) {
        return false;
      }
    }
    old += gap + edit.removed;
    next += gap + edit.added;
    removed += edit.removed;
    added += edit.added;
  }
  return added === file.added && removed === file.removed && oldLines.slice(old).join('') === newLines.slice(next).join('');
}
