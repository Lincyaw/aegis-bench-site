import { consoleConstructionStageValues } from '../api/schema';
import type { ConstructionList, ConstructionRecord, ConstructionSummary, ConstructionTally, TaskRecord } from '../api/types';

/** How many of a construction's versions and traffic classes are qualified and how many are not. */
export function constructionTallyOf({ versions, trafficClasses }: ConstructionRecord): ConstructionTally {
  const verdicts = [...versions, ...trafficClasses].map(item => item.qualified);
  const qualified = verdicts.filter(Boolean).length;
  return { qualified, unqualified: verdicts.length - qualified };
}

/** Where a task's construction stands: its first stage not yet passed, and each version's verdict. */
function summaryOf(task: TaskRecord, record: ConstructionRecord): ConstructionSummary {
  const stage = consoleConstructionStageValues.find(candidate => record.progress[candidate] !== 'passed') ?? 'inclusion';
  const fix = record.versions.find(version => version.kind === 'fix');
  return {
    task: { id: task.id, title: task.title },
    stage,
    status: record.progress[stage],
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
  const items = tasks.flatMap(task => task.construction ? [summaryOf(task, task.construction)] : []).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { items, included: tasks.filter(task => task.construction?.progress.inclusion === 'passed').length };
}
