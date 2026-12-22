import type { Footprint, RecordedFileChange } from '../../api/types';
import { rangesOf } from '../replay/panel';

export interface LineHistory {
  read?: number;
  write?: number;
}

/** Carry annotations only across surviving lines. A replacement starts its own history. */
function revise(lines: Map<number, LineHistory>, file: RecordedFileChange, step: number | undefined) {
  const next = new Map<number, LineHistory>();
  let offset = 0;
  let index = 0;
  const sorted = [...lines].sort(([a], [b]) => a - b);
  for (const edit of file.edits) {
    while (index < sorted.length && sorted[index][0] < edit.oldStart) {
      const [old, history] = sorted[index++];
      next.set(old + offset, history);
    }
    while (index < sorted.length && sorted[index][0] < edit.oldStart + edit.removed) {
      index++;
    }
    if (step !== undefined) {
      for (let n = edit.newStart; n < edit.newStart + edit.added; n++) {
        next.set(n, { write: step });
      }
    }
    offset += edit.added - edit.removed;
  }
  for (const [old, history] of sorted.slice(index)) {
    next.set(old + offset, history);
  }
  return next;
}

/** Read ranges refer to the end-of-step version. The current read is drawn separately. */
export function lineHistory(footprint: Footprint, node: string, step: number) {
  let lines = new Map<number, LineHistory>();
  const changes = new Map<number, RecordedFileChange>();
  let content: string | undefined;
  for (const set of footprint.changesets ?? []) {
    if (set.step > step) {
      break;
    }
    for (const file of set.files) {
      if (file.node === node) {
        changes.set(file.eventIndex, file);
      }
    }
  }
  const reads = footprint.touches.filter(t => t.node === node && t.kind === 'read' && t.step < step && t.view);
  let cursor = 0;
  function readBefore(limit: number) {
    while (cursor < reads.length && reads[cursor].step < limit) {
      const touch = reads[cursor++];
      for (const range of rangesOf(touch.view)) {
        for (let n = range.from; n <= range.to; n++) {
          lines.set(n, { ...lines.get(n), read: touch.step });
        }
      }
    }
  }
  for (const [index, event] of footprint.events.entries()) {
    if (event.step > step) {
      break;
    }
    const file = changes.get(index);
    const change = event.change;
    if (change.type === 'setNode' && change.node === node && change.content !== undefined) {
      if (!file && change.content === content) {
        continue;
      }
      content = change.content;
    } else if (change.type === 'addNode' && change.node.id === node) {
      content = change.node.content;
    } else if (change.type === 'removeNode' && change.node === node) {
      content = undefined;
    }
    if (file) {
      readBefore(event.step);
      lines = revise(lines, file, event.alignment === 'snapshot' || event.alignment === 'delivery' ? undefined : event.step);
    } else if ((change.type === 'removeNode' && change.node === node)
      || (change.type === 'addNode' && change.node.id === node)
      || (change.type === 'setNode' && change.node === node && change.content !== undefined)) {
      readBefore(event.step);
      lines.clear();
    }
  }
  readBefore(step);
  return lines;
}
