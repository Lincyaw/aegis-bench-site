import { FILE_PREVIEW_BYTES, MAX_FILE_TEXT_LENGTH } from '../api/constraints';
import type { FileTag, FileTagKindRecord, Locale, TaskEntry, TaskFile, TaskFileRecord, TaskRecord, WithheldReason } from '../api/types';
import { benchmarkOf } from './benchmarks';
import { openedOpener, readFromDirectory, readTaskFile, taskDirectoryOf } from './records';
import { tableShapeOf } from './tables';

// Keep each spread within the argument limit of String.fromCharCode.
const BINARY_CHUNK_BYTES = 8192;

/*
 * Each task's Harbor directory. The reference solution and the reference answers are part of it: the public site
 * withholds them, the console shows them whole. A benchmark tags files as its tasks declare, and a file it reads as a
 * table is described by its table rather than served as text.
 */

/** Why everything under a directory is withheld, when every file there is withheld for the same reason. */
export function withheldUnder(files: TaskFileRecord[], directory: string): WithheldReason | undefined {
  const reasons = new Set(files.filter(file => file.path.startsWith(`${directory}/`)).map(file => file.withheld));
  const [reason] = reasons;
  return reasons.size === 1 ? reason : undefined;
}

/** The kind of tag a task's tag is of, as its benchmark declares it. */
export function tagKindOf(benchmarkId: string, task: TaskRecord, kind: string): FileTagKindRecord {
  const declared = benchmarkOf(benchmarkId).record.fileTagKinds?.find(candidate => candidate.id === kind);
  if (!declared) {
    throw new Error(`${task.id} tags its files with kind ${kind}, which ${benchmarkId} does not declare`);
  }
  return declared;
}

/** The tags that hold for a file: those naming it or a directory that holds it. */
export function fileTagsOf(benchmarkId: string, task: TaskRecord, path: string, locale: Locale): FileTag[] {
  return (task.fileTags ?? []).filter(tag => tag.paths.some(named => path === named || path.startsWith(`${named}/`))).map(tag => {
    const kind = tagKindOf(benchmarkId, task, tag.kind);
    return { name: kind.name[locale], label: tag.label, about: tag.about, tone: kind.tone, partial: false };
  });
}

/**
 * The tags the tree shows on an entry: those naming the entry itself, since what a tagged directory holds shares its
 * tag, and on a directory that holds tagged entries, one partial tag of each kind, which lists them.
 */
export function entryTagsOf(benchmarkId: string, task: TaskRecord, path: string, locale: Locale): FileTag[] {
  const tags = task.fileTags ?? [];
  const own = tags.filter(tag => tag.paths.includes(path)).map(tag => {
    const kind = tagKindOf(benchmarkId, task, tag.kind);
    return { name: kind.name[locale], label: tag.label, about: tag.about, tone: kind.tone, partial: false };
  });
  const held = Map.groupBy(tags.filter(tag => !tag.paths.includes(path) && tag.paths.some(named => named.startsWith(`${path}/`))), tag => tag.kind);
  const partial = [...held].map(([kindId, kindTags]) => {
    const kind = tagKindOf(benchmarkId, task, kindId);
    const labels = kindTags.map(tag => tag.label);
    return { name: kind.name[locale], label: labels.join(', '), about: labels.join('\n'), tone: kind.tone, partial: true };
  });
  return [...own, ...partial];
}

/** A directory's entries with their tags, directories first and each group by name, or nothing when the task has no such directory. */
export function directoryEntriesOf(files: TaskFileRecord[], directory: string, tagsOf: (path: string) => FileTag[]): TaskEntry[] | undefined {
  const prefix = directory === '' ? '' : `${directory}/`;
  const inside = files.filter(file => file.path.startsWith(prefix));
  if (inside.length === 0) {
    return undefined;
  }
  const entries = new Map<string, TaskEntry>();
  for (const file of inside) {
    const [name, ...rest] = file.path.slice(prefix.length).split('/');
    const path = `${prefix}${name}`;
    // A large subtree shares one row and one tag lookup.
    if (entries.has(path)) {
      continue;
    }
    const tags = tagsOf(path);
    entries.set(path, rest.length > 0
      ? { path, kind: 'directory', withheld: withheldUnder(files, path), tags }
      : file.withheld ? { path, kind: 'file', withheld: file.withheld, tags } : { path, kind: 'file', size: file.size, tags });
  }
  return [...entries.values()].sort((a, b) => (a.kind === b.kind ? a.path.localeCompare(b.path) : a.kind === 'directory' ? -1 : 1));
}

/** A task's published text, binary file or table. */
export async function taskFileOf(benchmarkId: string, task: TaskRecord, file: TaskFileRecord, locale: Locale): Promise<TaskFile> {
  const { record } = benchmarkOf(benchmarkId);
  const described = { path: file.path, tags: fileTagsOf(benchmarkId, task, file.path, locale) };
  if (file.table) {
    return { ...described, size: file.size, truncated: false, table: await tableShapeOf(record, file.path, file.table) };
  }
  if (file.content === 'binary') {
    const buffer = await readFromDirectory(record, taskDirectoryOf(task.id), file.path, openedOpener());
    const bytes = new Uint8Array(await buffer.slice(0, buffer.byteLength));
    let raw = '';
    for (let offset = 0; offset < bytes.length; offset += BINARY_CHUNK_BYTES) {
      raw += String.fromCharCode(...bytes.subarray(offset, offset + BINARY_CHUNK_BYTES));
    }
    return { ...described, size: bytes.length, truncated: false, binary: btoa(raw) };
  }
  const text = await readTaskFile(record, task.id, file);
  const bytes = new TextEncoder().encode(text);
  const limit = file.content === 'fullText' ? MAX_FILE_TEXT_LENGTH : FILE_PREVIEW_BYTES;
  const truncated = bytes.length > limit;
  // Leave a partial UTF-8 character at the boundary out of the preview.
  const preview = truncated ? new TextDecoder().decode(bytes.subarray(0, limit), { stream: true }) : text;
  return { ...described, size: bytes.length, text: preview, truncated };
}
