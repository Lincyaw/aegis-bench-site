import { combinationKey, taskVersionKey } from '../api/constraints';
import type {
  CombinationScope, ConsoleTaskDetail, ConsoleTaskEntry, ConsoleTaskRow, EntrantMark, Locale, ReferenceFile, ResultCounts, RevisionComparisonRow, RevisionRecord,
  RevisionRelation, RevisionResult, RunFact, TagCount, TaskCheckResults, TaskGrading, TaskLineage, TaskLineageVersion, TaskOrder, TaskRecord,
  TaskResults, TaskRevision, TaskRevisionComparison, TaskRevisionPatch, TaskSpread, TaskVersionRef,
} from '../api/types';
import { benchmarkOf, benchmarkRef, hasBenchmark, matchesTaskSearch, taskOf } from './benchmarks';
import { harnessRef, isSameCombination, keepsTo, modelRef } from './catalog';
import { runRowOf } from './consoleRuns';
import { huggingFacePageOf, readFromDirectory, readTaskFile, readText, taskDirectoryOf, type BenchmarkIndexes } from './records';
import { byPassRate, isCounted, passRateOf, rankingIn, resultCountsOf } from './results';
import { directoryEntriesOf, entryTagsOf, taskFileOf } from './taskFiles';

/*
 * The console's view of a benchmark's tasks: every run that answered them, how their grading decides, the files the
 * public site withholds, and the versions each task went through.
 */

/** The task a request names, or nothing when the benchmark or the task does not exist. */
export function namedTaskOf(benchmarkId: string, taskId: string): TaskRecord | undefined {
  return hasBenchmark(benchmarkId) ? taskOf(benchmarkId, taskId) : undefined;
}

const factsByTaskCache = new WeakMap<BenchmarkIndexes, Map<string, RunFact[]>>();

/** A benchmark's runs, grouped by the task they answered. */
export function runFactsByTask(benchmarkId: string): Map<string, RunFact[]> {
  const benchmark = benchmarkOf(benchmarkId);
  const cached = factsByTaskCache.get(benchmark);
  if (cached) {
    return cached;
  }
  const grouped = Map.groupBy(benchmark.runs, fact => fact.taskId);
  factsByTaskCache.set(benchmark, grouped);
  return grouped;
}

export function taskResultCountsOf(benchmarkId: string, taskId: string): ResultCounts {
  return resultCountsOf(runFactsByTask(benchmarkId).get(taskId) ?? []);
}

/** The scope that keeps to every combination. */
export const ALL_COMBINATIONS: CombinationScope = {};

/** A task's runs by the combinations a scope keeps to. */
export function taskFactsIn(benchmarkId: string, taskId: string, scope: CombinationScope): RunFact[] {
  return (runFactsByTask(benchmarkId).get(taskId) ?? []).filter(fact => keepsTo(scope, fact.modelId, fact.harnessId));
}

/** How a task's counted runs fall, or nothing while none counts. */
export function spreadOf(result: ResultCounts): TaskSpread | undefined {
  const counted = result.passed + result.failed;
  if (counted === 0) {
    return undefined;
  }
  return result.passed === counted ? 'saturated' : result.passed === 0 ? 'unsolved' : 'discriminating';
}

/** Whether each combination a scope keeps to, in ranking order, passed the task at least once. */
export function entrantMarksOf(benchmarkId: string, taskId: string, scope: CombinationScope, locale: Locale): EntrantMark[] {
  const facts = taskFactsIn(benchmarkId, taskId, scope);
  return rankingIn(benchmarkId, scope).map(({ modelId, harnessId }) => {
    const attempts = facts.filter(fact => isSameCombination(fact, { modelId, harnessId }));
    const counted = attempts.filter(isCounted);
    const passed = counted.filter(fact => fact.outcome === 'passed').length;
    return {
      model: modelRef(modelId, locale), harness: harnessRef(harnessId, locale),
      runs: attempts.length, counted: counted.length, passed, solved: passed > 0,
    };
  });
}

export function taskRowOf(benchmarkId: string, task: TaskRecord, locale: Locale): ConsoleTaskRow {
  const result = taskResultCountsOf(benchmarkId, task.id);
  const spread = spreadOf(result);
  return {
    id: task.id, title: task.title, tags: task.tags, version: task.version, result, ...(spread && { spread }),
    entrants: entrantMarksOf(benchmarkId, task.id, ALL_COMBINATIONS, locale),
  };
}

/** Every tag of a benchmark's tasks and how many tasks carry it, the commonest first. */
export function tagCountsOf(benchmarkId: string): TagCount[] {
  const counts = Map.groupBy(benchmarkOf(benchmarkId).tasks.flatMap(task => task.tags), tag => tag);
  return [...counts].map(([tag, tasks]) => ({ tag, tasks: tasks.length })).sort((a, b) => b.tasks - a.tasks || a.tag.localeCompare(b.tag));
}

export interface TaskFilter {
  q: string;
  tag: string;
  spread?: TaskSpread;
  order: TaskOrder;
}

/** Tasks in an order: by pass rate, a task without a counted run last, or by id. */
export function sortedTasks<Item>(items: Item[], order: TaskOrder, idOf: (item: Item) => string, rateOf: (item: Item) => number | undefined): Item[] {
  switch (order) {
    case 'id': return items.toSorted((a, b) => idOf(a).localeCompare(idOf(b)));
    case 'hardest': return items.toSorted((a, b) => (rateOf(a) ?? Infinity) - (rateOf(b) ?? Infinity));
    case 'easiest': return items.toSorted((a, b) => (rateOf(b) ?? -Infinity) - (rateOf(a) ?? -Infinity));
  }
}

/** The tasks a filter selects, in its order. */
export function filteredTasksOf(benchmarkId: string, filter: TaskFilter): TaskRecord[] {
  const { tasks } = benchmarkOf(benchmarkId);
  const matching = tasks.map(task => ({ task, result: taskResultCountsOf(benchmarkId, task.id) }))
    .filter(({ task, result }) => matchesTaskSearch(task, filter.q) && (!filter.tag || task.tags.includes(filter.tag)) && (!filter.spread || spreadOf(result) === filter.spread));
  return sortedTasks(matching, filter.order, row => row.task.id, row => row.result.passRate).map(row => row.task);
}

/** A task as the console shows it, with what the runs of the combinations a scope keeps to come to. */
export function consoleTaskOf(benchmarkId: string, task: TaskRecord, scope: CombinationScope, locale: Locale): ConsoleTaskDetail {
  const result = resultCountsOf(taskFactsIn(benchmarkId, task.id, scope));
  const spread = spreadOf(result);
  const huggingFaceUrl = huggingFacePageOf(benchmarkOf(benchmarkId).record, taskDirectoryOf(task.id));
  const entrants = entrantMarksOf(benchmarkId, task.id, scope, locale);
  return {
    id: task.id, title: task.title, benchmark: benchmarkRef(benchmarkId), tags: task.tags, version: task.version,
    instruction: task.instruction, reportSchema: task.reportSchema, environment: task.environment, tools: task.tools,
    acceptance: task.checks.map(check => ({ checkId: check.id, requirement: check.title })), result, ...(spread && { spread }),
    entrants, solvedEntrants: entrants.filter(entrant => entrant.solved).length,
    sizes: { checks: task.checks.length, files: task.files.length, revisions: task.revisionCount ?? task.revisions.length, references: task.files.filter(file => file.withheld).length },
    ...(huggingFaceUrl && { huggingFaceUrl }),
  };
}

/** How the task's grading decides, with each check's code as the task's directory holds it. */
export async function taskGradingOf(benchmarkId: string, task: TaskRecord): Promise<TaskGrading> {
  const { record } = benchmarkOf(benchmarkId);
  return {
    passRule: record.passRule,
    checks: await Promise.all(task.checks.map(async check => {
      const { id, title, method, samples } = check;
      if (check.path === undefined) {
        return { id, title, method, samples };
      }
      const file = task.files.find(candidate => candidate.path === check.path);
      if (!file) {
        throw new Error(`check ${check.id} of ${task.id} names ${check.path}, which the task's files do not list`);
      }
      return {
        id, title, method, samples,
        code: { path: check.path, source: await readTaskFile(record, task.id, file) },
      };
    })),
    verifier: task.verifier,
  };
}

/** The files the public site withholds, whole. */
export function referenceFilesOf(benchmarkId: string, task: TaskRecord, locale: Locale): Promise<ReferenceFile[]> {
  return Promise.all(task.files.flatMap(file => (file.withheld ? [{ file, reason: file.withheld }] : []))
    .map(async ({ file, reason }) => ({ reason, file: await taskFileOf(benchmarkId, task, file, locale) })));
}

/** The runs on a task of each combination a scope keeps to, best pass rate first, and the runs that check the task. */
export function taskEntrantRunsOf(benchmarkId: string, task: TaskRecord, scope: CombinationScope, locale: Locale): TaskResults {
  const byEntrant = Map.groupBy(taskFactsIn(benchmarkId, task.id, scope), fact => combinationKey(fact.modelId, fact.harnessId));
  const entrants = [...byEntrant.values()].map(facts => ({
    model: modelRef(facts[0].modelId, locale), harness: harnessRef(facts[0].harnessId, locale),
    runs: facts.toSorted((a, b) => a.attempt - b.attempt).map(fact => runRowOf(benchmarkId, fact, locale)), result: resultCountsOf(facts),
  }));
  return { entrants: entrants.sort((a, b) => byPassRate(a.result, b.result)), validations: task.validations };
}

/** Each check against each combination a scope keeps to: of a combination's counted runs, how many passed the check. */
export function checkResultsOf(benchmarkId: string, task: TaskRecord, scope: CombinationScope, locale: Locale): TaskCheckResults {
  const ranking = rankingIn(benchmarkId, scope);
  const facts = taskFactsIn(benchmarkId, task.id, scope).filter(isCounted);
  return {
    entrants: ranking.map(({ modelId, harnessId }) => ({ model: modelRef(modelId, locale), harness: harnessRef(harnessId, locale) })),
    checks: task.checks.map(check => ({
      id: check.id, title: check.title, method: check.method,
      byEntrant: ranking.map(({ modelId, harnessId }) => {
        const runs = facts.filter(fact => isSameCombination(fact, { modelId, harnessId }));
        const passed = runs.filter(fact => !fact.failedChecks.includes(check.id)).length;
        return { passed, counted: runs.length, ...(runs.length > 0 && { passRate: passed / runs.length }) };
      }),
    })),
  };
}

/** The versions that led to a task's current one, newest first, each with the runs that answered it. */
export function revisionsOf(benchmarkId: string, task: TaskRecord): TaskRevision[] {
  const facts = runFactsByTask(benchmarkId).get(task.id) ?? [];
  return task.revisions.map(({ version, change, note, author, registeredAt }) => {
    const answered = facts.filter(fact => fact.taskVersion === version);
    return {
      version, change, note, author, registeredAt, current: version === task.version,
      runs: answered.length, counted: answered.filter(isCounted).length,
    };
  });
}

/** Older histories record the task's single parent chain in reverse order. Cross-task parents are always explicit. */
export function revisionParent(task: TaskRecord, revision: RevisionRecord, index: number): TaskVersionRef | undefined {
  const previous = task.revisions[index + 1];
  return revision.parent ?? (previous && revision.change !== 'created' ? { taskId: task.id, version: previous.version } : undefined);
}

function revisionRelationOf(taskId: string, parent: TaskVersionRef, revision: RevisionRecord): RevisionRelation {
  return parent.taskId !== taskId ? 'derive' : revision.change === 'reviseGrading' ? 'reviseGrading' : 'edit';
}

/** The task's recorded versions, their ancestors and directly derived versions. */
export function lineageOf(benchmarkId: string, task: TaskRecord): TaskLineage {
  const nodes = benchmarkOf(benchmarkId).tasks.flatMap(owner => owner.revisions.map((revision, index): TaskLineageVersion => {
    const parent = revisionParent(owner, revision, index);
    return {
      taskId: owner.id, version: revision.version, task: { id: owner.id, title: owner.title }, title: revision.title,
      current: owner.id === task.id && revision.version === task.version,
      ...(parent && { parent, relation: revisionRelationOf(owner.id, parent, revision) }),
    };
  }));
  const byId = new Map(nodes.map(node => [taskVersionKey(node), node]));
  const included = new Map<string, TaskLineageVersion>();
  const visiting = new Set<string>();
  function include(node: TaskLineageVersion) {
    const key = taskVersionKey(node);
    if (!included.has(key)) {
      if (visiting.has(key)) {
        throw new Error(`cyclic lineage at ${key}`);
      }
      visiting.add(key);
      if (node.parent) {
        const parent = byId.get(taskVersionKey(node.parent));
        if (!parent) {
          throw new Error(`unknown lineage parent ${taskVersionKey(node.parent)} of ${key}`);
        }
        include(parent);
      }
      visiting.delete(key);
      included.set(key, node);
    }
  }
  nodes.filter(node => node.taskId === task.id).forEach(include);
  const ancestors = new Set(included.keys());
  nodes.filter(node => node.parent && ancestors.has(taskVersionKey(node.parent))).forEach(include);
  return { versions: [...included.values()] };
}

function revisionResultOf(runs: readonly Pick<RunFact, 'outcome' | 'counted' | 'comparisonKey'>[], independent: boolean): RevisionResult {
  const counted = runs.filter(isCounted);
  return {
    passed: counted.filter(run => run.outcome === 'passed').length, counted: counted.length,
    runs: runs.length, executionFailed: runs.filter(run => run.outcome === 'executionFailed').length, passRate: passRateOf(runs),
    ...(independent && {
      conditions: [...new Set(counted.flatMap(run => run.comparisonKey ? [run.comparisonKey] : []))],
      missingConditions: counted.filter(run => !run.comparisonKey).length,
    }),
  };
}

type Regrade = NonNullable<RevisionRecord['regrades']>[number] & { fact: RunFact };
type PairedRegrade = RevisionComparisonRow['changes'][number] & { fact: RunFact };

function pairedRegrade(entry: Regrade): entry is PairedRegrade {
  return entry.after !== undefined && isCounted({ outcome: entry.before }) && isCounted({ outcome: entry.after });
}

function revisionComparisonRow(entrant: RunFact, before: RunFact[], after: RunFact[], candidates: Regrade[] | undefined, locale: Locale): RevisionComparisonRow {
  const pairs = candidates?.filter(pairedRegrade);
  const previous = revisionResultOf(pairs ? pairs.map(pair => ({ outcome: pair.before })) : before, !pairs);
  const next = revisionResultOf(pairs ? pairs.map(pair => ({ outcome: pair.after })) : after, !pairs);
  const conditions = new Set([...(previous.conditions ?? []), ...(next.conditions ?? [])]);
  const difference = previous.passRate === undefined || next.passRate === undefined ? undefined : next.passRate - previous.passRate;
  const status = difference === undefined ? 'insufficientRuns'
    : pairs ? 'comparable' : previous.missingConditions || next.missingConditions ? 'unknownConditions' : conditions.size === 1 ? 'comparable' : 'differentConditions';
  const { id, name } = modelRef(entrant.modelId, locale);
  return {
    model: { id, name }, harness: harnessRef(entrant.harnessId, locale), before: previous, after: next, status,
    delta: status === 'comparable' ? difference : undefined,
    changes: (pairs ?? []).filter(pair => pair.before !== pair.after).map(({ runId, before, after }) => ({ runId, before, after })),
    ...(pairs && candidates && {
      unchanged: pairs.filter(pair => pair.before === pair.after).map(({ runId, before, after }) => ({ runId, before, after })),
      unpaired: candidates.filter(candidate => !pairedRegrade(candidate)).map(({ runId, before, after }) => ({ runId, before, after })),
    }),
  };
}

/** Compare independent runs only under one recorded set of conditions, or compare two verdicts on the same recorded run. */
export function revisionComparisonOf(benchmarkId: string, task: TaskRecord, version: string, scope: CombinationScope, locale: Locale): TaskRevisionComparison | undefined {
  const index = task.revisions.findIndex(revision => revision.version === version);
  const revision = task.revisions[index];
  const parent = revision && revisionParent(task, revision, index);
  if (!parent || !taskOf(benchmarkId, parent.taskId)?.revisions.some(candidate => candidate.version === parent.version)) {
    return undefined;
  }
  const relation = revisionRelationOf(task.id, parent, revision);
  const parentFacts = taskFactsIn(benchmarkId, parent.taskId, scope);
  const targetFacts = taskFactsIn(benchmarkId, task.id, scope);
  const before = parentFacts.filter(fact => fact.taskVersion === parent.version);
  const after = targetFacts.filter(fact => fact.taskVersion === version);
  const byId = new Map((runFactsByTask(benchmarkId).get(task.id) ?? []).map(fact => [fact.id, fact]));
  const roster = relation === 'reviseGrading' ? revision.regrades : undefined;
  const regradeIds = new Set<string>();
  const regrades = (roster ?? []).flatMap(entry => {
    const fact = byId.get(entry.runId);
    if (!fact) {
      throw new Error(`regrade of ${task.id}/${version} names unknown run ${entry.runId}`);
    }
    if (regradeIds.has(entry.runId)) {
      throw new Error(`regrade of ${task.id}/${version} names run ${entry.runId} twice`);
    }
    regradeIds.add(entry.runId);
    return keepsTo(scope, fact.modelId, fact.harnessId) ? [{ fact, ...entry }] : [];
  });
  const combinationOf = (fact: RunFact) => combinationKey(fact.modelId, fact.harnessId);
  const beforeByEntrant = Map.groupBy(before, combinationOf);
  const afterByEntrant = Map.groupBy(after, combinationOf);
  const candidatesByEntrant = Map.groupBy(regrades, candidate => combinationOf(candidate.fact));
  const entrants = Map.groupBy([...before, ...after, ...regrades.map(entry => entry.fact)], combinationOf);
  const rows = [...entrants].map(([key, [fact]]) => revisionComparisonRow(fact, beforeByEntrant.get(key) ?? [], afterByEntrant.get(key) ?? [],
    relation === 'reviseGrading' ? candidatesByEntrant.get(key) ?? [] : undefined, locale));
  return {
    parent, target: { taskId: task.id, version }, relation, rows, note: revision.note.trim() ? revision.note : undefined, files: revision.changedFiles ?? [],
    ...(roster && { regrade: { paired: regrades.filter(pairedRegrade).length, eligible: regrades.length } }),
  };
}

/** The registered patch is read only when the reader opens the changed files. */
export async function revisionPatchOf(benchmarkId: string, task: TaskRecord, version: string): Promise<TaskRevisionPatch | undefined> {
  const revision = task.revisions.find(candidate => candidate.version === version);
  if (!revision?.changedFiles?.length) {
    return undefined;
  }
  const patch = await readFromDirectory(benchmarkOf(benchmarkId).record, taskDirectoryOf(task.id), `revisions/revision-${encodeURIComponent(version)}.patch`, readText);
  return { patch };
}

/** A directory's entries as the console lists them: every file with its size, its tags, and what the public site withholds marked. */
export function consoleEntriesOf(benchmarkId: string, task: TaskRecord, directory: string, locale: Locale): ConsoleTaskEntry[] | undefined {
  return directoryEntriesOf(task.files, directory, path => entryTagsOf(benchmarkId, task, path, locale))?.map(entry => {
    const file = task.files.find(candidate => candidate.path === entry.path);
    return {
      path: entry.path, kind: entry.kind, ...(file && { size: file.size }), ...(entry.withheld && { withheldFromPublic: entry.withheld }), tags: entry.tags,
    };
  });
}
