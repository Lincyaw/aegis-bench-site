import type { CollectionModelResult, CollectionSummary, Locale, MatrixRow, ModelRef, TaskOrder, TaskRecord } from '../api/types';
import { benchmarkOf, hasBenchmark } from './benchmarks';
import { modelResultsOver } from './consoleModels';
import { runFactsByTask, sortedTasks, tagCountsOf, taskResultCountsOf } from './consoleTasks';
import { isCounted, resultCountsOf } from './results';

/*
 * Collections: the tasks of a benchmark that carry one tag, compared across models. Nothing about a collection is
 * stored; it is read from the tasks' tags and their runs.
 */

export function hasCollection(benchmarkId: string, tag: string): boolean {
  return hasBenchmark(benchmarkId) && benchmarkOf(benchmarkId).tasks.some(task => task.tags.includes(tag));
}

export function collectionTasksOf(benchmarkId: string, tag: string): TaskRecord[] {
  return benchmarkOf(benchmarkId).tasks.filter(task => task.tags.includes(tag));
}

/** The runs of every model on a collection's tasks. */
export function collectionFactsOf(benchmarkId: string, tag: string) {
  const facts = runFactsByTask(benchmarkId);
  return collectionTasksOf(benchmarkId, tag).flatMap(task => facts.get(task.id) ?? []);
}

/** One collection per tag, the largest first. */
export function collectionsOf(benchmarkId: string): CollectionSummary[] {
  return tagCountsOf(benchmarkId).map(({ tag, tasks }) => {
    const example = collectionTasksOf(benchmarkId, tag).find(task => task.tags.length > 1);
    return {
      tag, taskCount: tasks, result: resultCountsOf(collectionFactsOf(benchmarkId, tag)),
      ...(example && { example: { id: example.id, title: example.title, tags: example.tags } }),
    };
  });
}

/** Every model on a collection, best pass rate first, each marked when no other passes more often for less. */
export function collectionModelsOf(benchmarkId: string, tag: string, locale: Locale): CollectionModelResult[] {
  const models = modelResultsOver(benchmarkId, collectionFactsOf(benchmarkId, tag), locale);
  return models.map(entry => {
    const cost = entry.result.meanCost?.amount;
    const { passRate } = entry.result;
    const dominated = passRate === undefined || cost === undefined || models.some(({ result: other }) => other !== entry.result
      && other.passRate !== undefined && other.meanCost !== undefined
      && other.passRate >= passRate && other.meanCost.amount <= cost && (other.passRate > passRate || other.meanCost.amount < cost));
    return { ...entry, onCostFrontier: !dominated };
  });
}

/** A collection's tasks in the order asked for, each against every model, and the models in their order. */
export function matrixOf(benchmarkId: string, tag: string, order: TaskOrder, locale: Locale): { models: ModelRef[]; rows: MatrixRow[] } {
  const models = collectionModelsOf(benchmarkId, tag, locale).map(entry => entry.model);
  const facts = runFactsByTask(benchmarkId);
  const tasks = sortedTasks(collectionTasksOf(benchmarkId, tag), order, task => task.id, task => taskResultCountsOf(benchmarkId, task.id).passRate);
  return {
    models,
    rows: tasks.map(task => {
      const byModel = Map.groupBy(facts.get(task.id) ?? [], fact => fact.modelId);
      return {
        task: { id: task.id, title: task.title },
        cells: models.map(model => {
          const runs = byModel.get(model.id) ?? [];
          const counted = runs.filter(isCounted);
          const passed = counted.filter(fact => fact.outcome === 'passed').length;
          return { runs: runs.length, passed, counted: counted.length, ...(counted.length > 0 && { passRate: passed / counted.length }) };
        }),
      };
    }),
  };
}
