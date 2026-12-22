import { consoleConstructionStageValues } from '../api/schema';
import type { ArchivedConstructionRecord, ConstructionList, ConstructionRecord, ConstructionSummary, ConstructionTally, TaskRecord } from '../api/types';

/** How many of a construction's versions and traffic classes are qualified and how many are not. */
export function constructionTallyOf({ versions, trafficClasses }: ConstructionRecord): ConstructionTally {
  const versionsQualified = versions.filter(item => item.qualified).length;
  const classesQualified = trafficClasses.filter(item => item.qualified).length;
  const qualified = versionsQualified + classesQualified;
  return { qualified, unqualified: versions.length + trafficClasses.length - qualified, versionsQualified, classesQualified };
}

/** Resolve the test's expectation independently of its recorded outcome and the two verdicts. */
export function withExpectations(record: ConstructionRecord): ConstructionRecord {
  const versions = new Map(record.versions.map(version => [version.id, version]));
  const classes = new Map(record.trafficClasses.map(item => [item.id, item]));
  const cells = record.cells.map((cell): ConstructionRecord['cells'][number] => {
    if (cell.expected !== undefined) {
      return cell;
    }
    const version = versions.get(cell.version);
    const traffic = classes.get(cell.trafficClass);
    if (!version || !traffic) {
      throw new Error(`Unknown version or traffic class in ${cell.version}/${cell.trafficClass}`);
    }
    if (version.kind === 'fix' || traffic.kind === 'passToPass') {
      return { ...cell, expected: 'allPass' };
    }
    if (traffic.visibleToAgent) {
      return { ...cell, expected: version.kind === 'release' ? 'someFail' : 'observe' };
    }
    const target = version.kind === 'release' || (traffic.block !== undefined && version.block === traffic.block);
    return { ...cell, expected: target ? 'allFail' : 'allPass' };
  });
  return { ...record, cells };
}

/** Where a task's construction stands: its first stage not yet passed, and each version's verdict. */
function summaryOf(task: TaskRecord, record: ConstructionRecord | ArchivedConstructionRecord): ConstructionSummary {
  const archived = 'commits' in record;
  const next = consoleConstructionStageValues.find(candidate => {
    const status = record.progress[candidate];
    return status !== undefined && status !== 'passed';
  });
  const stage = (archived ? record.next : undefined) ?? next ?? 'inclusion';
  const summary = { task: { id: task.id, title: task.title }, stage, status: record.progress[stage] ?? 'unrecorded' } as const;
  if (archived) {
    return { ...summary, blocks: (record.defectBlocks ?? []).map(block => ({ code: block.id })) };
  }
  const fix = record.versions.find(version => version.kind === 'fix');
  return {
    ...summary,
    blocks: record.groups.filter(group => group.kind === 'block').map(group => {
      if (group.code === undefined) {
        throw new Error(`defect block ${group.id} of ${task.id} has no code`);
      }
      const version = record.versions.find(candidate => candidate.kind === 'onlyBlock' && candidate.block === group.id);
      return { code: group.code, ...(version && { qualified: version.qualified }) };
    }),
    ...(fix && { fix: fix.qualified }),
    updatedAt: record.updatedAt,
  };
}

/** The constructions of a benchmark's tasks that have one, the latest change first. */
export function constructionListOf(tasks: readonly TaskRecord[]): ConstructionList {
  const items = tasks.flatMap(task => task.construction ? [summaryOf(task, task.construction)] : [])
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '') || a.task.id.localeCompare(b.task.id));
  return { items, included: tasks.filter(task => task.construction?.progress.inclusion === 'passed').length };
}
