import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { combinationKey } from '../src/api/constraints';
import type { BenchmarkFile, Catalog, PublishedRelease, RunFact, RunFile, TaskRecord } from '../src/api/types';
import { dataDirectoryPathOf, runDirectoryOf, taskDirectoryOf } from '../src/mocks/records';

function directoryName(value: string) {
  if (!value || value === '.' || value === '..' || /[/\\:]/u.test(value)) {
    throw new Error(`Invalid data directory name: ${value}`);
  }
  return value;
}

/** Read only named files within the dataset. A symlink must not bring other files into the site. */
function dataFiles(source: string, destination: string) {
  const root = realpathSync(source);
  if (existsSync(destination)) {
    throw new Error(`Choose a clean output directory. ${destination} already exists.`);
  }
  mkdirSync(destination);
  function input(path: string) {
    path.split('/').forEach(directoryName);
    const file = join(root, path);
    if (realpathSync(file) !== file) {
      throw new Error(`Unexpected symbolic link in ${path}`);
    }
    return file;
  }
  function output(path: string) {
    const file = join(destination, path);
    mkdirSync(dirname(file), { recursive: true });
    return file;
  }
  return {
    read: <T>(path: string) => JSON.parse(readFileSync(input(path), 'utf8')) as T,
    write: (path: string, data: unknown) => writeFileSync(output(path), JSON.stringify(data, null, 2) + '\n'),
    copy: (path: string) => copyFileSync(input(path), output(path)),
  };
}

/** Both the starter and its production build take just one current public release, including its visible files. */
export function publishBenchmark(source: string, destination: string, selected?: string) {
  const files = dataFiles(source, destination);
  const catalog = files.read<Catalog>('catalog.json');
  if (selected === undefined && catalog.benchmarks.length !== 1) {
    throw new Error('A standalone site needs exactly one benchmark in data/catalog.json');
  }
  const id = directoryName(selected ?? catalog.benchmarks[0]);
  if (!catalog.benchmarks.includes(id)) {
    throw new Error(`Unknown benchmark: ${id}`);
  }
  const path = (file: string) => dataDirectoryPathOf(id, file);
  const record = files.read<BenchmarkFile>(path('benchmark.json'));
  const releases = files.read<PublishedRelease[]>(path('releases.json')).filter(release => release.status === 'current');
  if (record.id !== id || releases.length !== 1) {
    throw new Error(`Expected benchmark ${id} with exactly one current release`);
  }
  const { version, status, updatedAt, content } = releases[0];
  const { summary, entrants, exampleRuns } = content;
  const published = new Set(entrants.map(entry => combinationKey(entry.modelId, entry.harnessId)));
  const runs = files.read<RunFact[]>(path('runs.json')).filter(run => published.has(combinationKey(run.modelId, run.harnessId)));
  const tasks = files.read<TaskRecord[]>(path('tasks.json'));
  const taskIds = new Set(tasks.map(task => directoryName(task.id)));
  const runIds = new Set(runs.map(run => directoryName(run.id)));
  if (taskIds.size !== tasks.length || runIds.size !== runs.length || runs.some(run => !taskIds.has(run.taskId)) || exampleRuns.some(run => !runIds.has(run))) {
    throw new Error(`Check task ids, run ids and published example runs for ${id}`);
  }

  const models = new Set(entrants.map(entry => entry.modelId));
  record.scoring?.references?.forEach(reference => models.add(reference.modelId));
  const harnesses = new Set(entrants.map(entry => entry.harnessId));
  catalog.benchmarks = [id];
  catalog.stages = catalog.stages.filter(stage => stage.id === record.stageId);
  catalog.models = catalog.models.filter(model => models.has(model.id));
  catalog.harnesses = catalog.harnesses.filter(harness => harnesses.has(harness.id));
  const vendors = new Set(catalog.models.map(model => model.vendorId));
  catalog.vendors = catalog.vendors.filter(vendor => vendors.has(vendor.id));
  if (!catalog.stages.length || catalog.models.length !== models.size || catalog.harnesses.length !== harnesses.size || catalog.vendors.length !== vendors.size) {
    throw new Error(`Missing stage, model, vendor or harness for ${id} in catalog.json`);
  }

  for (const task of tasks) {
    delete task.construction;
    delete task.revisionCount;
    task.revisions = [];
    task.validations = [];
    for (const file of task.files) {
      if (file.withheld || record.huggingFace) {
        continue;
      }
      const sourceFile = `${taskDirectoryOf(task.id)}/${file.path}`;
      files.copy(path(sourceFile));
      if (file.table && file.table !== sourceFile) {
        if (!file.table.startsWith(`tables/${task.id}/`)) {
          throw new Error(`Unexpected table path: ${file.table}`);
        }
        files.copy(path(file.table));
      }
    }
  }
  for (const run of runs) {
    delete run.failureClass;
    if (record.huggingFace) {
      continue;
    }
    const directory = runDirectoryOf(run.id);
    const detail = path(`${directory}/run.json`);
    const file = files.read<RunFile>(detail);
    delete file.reviewer;
    delete file.trafficSamples;
    delete file.gradingEvidence;
    if (record.blocks.resultsOnly) {
      file.output = { artifacts: [] };
      delete file.replayUrl;
      delete file.decisions;
      files.write(detail, file);
      continue;
    }
    files.write(detail, file);
    files.copy(path(`${directory}/trajectory.json`));
    if (record.blocks.publicEvidence) {
      files.copy(path(`${directory}/grading-evidence.json`));
    }
    if (record.annotationCategories) {
      files.copy(path(`${directory}/annotations.json`));
    }
  }
  delete record.blocks.constructionMonitor;
  files.write('catalog.json', catalog);
  files.write(path('benchmark.json'), { ...record, summary });
  files.write(path('tasks.json'), tasks);
  files.write(path('runs.json'), runs);
  // The public view does not use the release editor's account or their internal note.
  files.write(path('releases.json'), [{ version, status, updatedAt, content, author: '' } satisfies PublishedRelease]);
  const example = runs.find(run => run.id === exampleRuns[0]) ?? runs[0];
  return { name: record.name, summary, example: { task: example?.taskId ?? tasks[0]?.id, run: example?.id } };
}
