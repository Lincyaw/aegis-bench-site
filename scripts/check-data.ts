import { compile } from '@mdx-js/mdx';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import remarkFrontmatter from 'remark-frontmatter';
import { MAX_FILE_TEXT_LENGTH } from '../src/api/constraints';
import type {
  BenchmarkFile, Catalog, Currency, FootprintFile, Member, ReportDraftRecord, RunFact, RunFile, Settings, SignalsFile, StageScene, TableView, TaskFileRecord, TaskRecord,
  TraceSpan, Trajectory, WorldFile,
} from '../src/api/types';
import { isSameCombination } from '../src/mocks/catalog';
import { metricsOf } from '../src/mocks/aggregation';
import { sumOf } from '../src/mocks/measurements';
import { sourcesProblemOf } from '../src/mocks/reports';
import { isCounted } from '../src/mocks/results';
import { tableShapeOf } from '../src/mocks/tables';
import { traceOf } from '../src/mocks/trajectories';
import {
  DATA_DIRECTORY, WORLD_DIRECTORY, dataDirectoryPathOf, keepsSignals, openRecords, openedIndexes, openedOpener, readAnnotations, readFootprint, readFromDirectory, readRunFile,
  readPublicEvidence, readSignals, readTaskFile, readTrajectory, readWorld, runDirectoryOf, taskDirectoryOf, type BenchmarkIndexes,
} from '../src/mocks/records';
import { dataReaderAt, fileOpenerAt } from './dataReader';
import { fileRevisions, matchesRevision } from './replayChanges';

/*
 * Checks a data directory against spec/data.tsp: every file against the JSON Schema of its kind, and what files say of
 * each other. The runs and task files a benchmark keeps on Hugging Face are checked too when --hugging-face is given.
 *
 *   npm run check:data                                  the site's own data directory, public/data
 *   npm run check:data -- path/to/data                  another directory laid out the same way
 *   npm run check:data -- --hugging-face                and the files kept on Hugging Face
 */

/** The JSON Schema npm run gen emits from spec/data.tsp. */
export const SCHEMA_URL = new URL('../public/schema/data-files.json', import.meta.url);

/** The flag that adds the files kept on Hugging Face. */
export const HUGGING_FACE_FLAG = '--hugging-face';

/** Files are read this many at a time, which keeps reads from Hugging Face within its rate limit. */
export const READS_AT_ONCE = 16;

const args = process.argv.slice(2);
const withHuggingFace = args.includes(HUGGING_FACE_FLAG);
const directoryArgument = args.find(arg => !arg.startsWith('--'));
const directory = directoryArgument ? pathToFileURL(`${resolve(directoryArgument)}/`) : new URL(`../public/${DATA_DIRECTORY}/`, import.meta.url);

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
ajv.addSchema(JSON.parse(await readFile(SCHEMA_URL, 'utf8')) as object);

const problems: string[] = [];

/** Notes every way a file's value departs from the schema of its kind, the model of that name in spec/data.tsp. */
export function checkAgainst(kind: string, file: string, value: unknown) {
  const validate = ajv.getSchema(`${kind}.json`);
  if (!validate) {
    throw new Error(`spec/data.tsp declares no ${kind}`);
  }
  if (!validate(value)) {
    problems.push(...(validate.errors ?? []).map(error => `${file}#${error.instancePath}: ${error.message}`));
  }
}

/** Notes a problem of a file when a condition between files does not hold. */
export function expect(holds: boolean, file: string, problem: string) {
  if (!holds) {
    problems.push(`${file}: ${problem}`);
  }
}

/** What one benchmark's indexes say of each other and of the catalog. */
export function checkIndexes(catalog: Catalog, benchmark: BenchmarkIndexes, directoryName: string) {
  const { record, tasks, runs, hunts, releases } = benchmark;
  const at = (file: string) => dataDirectoryPathOf(directoryName, file);
  checkAgainst('BenchmarkFile', at('benchmark.json'), record);
  checkAgainst('TaskListFile', at('tasks.json'), tasks);
  checkAgainst('RunIndexFile', at('runs.json'), runs);
  checkAgainst('HuntListFile', at('hunts.json'), hunts);
  checkAgainst('ReleaseListFile', at('releases.json'), releases);
  const { monitor } = benchmark;
  if (monitor && monitor !== 'live') {
    const file = at('construction.json');
    checkAgainst('ConstructionMonitorFile', file, monitor);
    for (const { id } of monitor.board.runs) {
      const snapshot = monitor.details[id];
      expect(snapshot?.run.id === id, file, `missing or mismatched construction ${id}`);
      for (const [attempt, log] of Object.entries(snapshot?.logs ?? {})) {
        expect(log.events.every((event, i) => !i || event.index > log.events[i - 1].index), file, `unordered events in ${id}/${attempt}`);
        const index = log.submission?.eventIndex;
        expect(index === undefined || log.events.some(event => event.index === index), file, `missing submission event in ${id}/${attempt}`);
      }
    }
  }
  expect(record.id === directoryName, at('benchmark.json'), `id ${record.id} is not the directory's name`);
  expect(catalog.stages.some(stage => stage.id === record.stageId), at('benchmark.json'), `stage ${record.stageId} is not in catalog.json`);
  const { scoring, blocks } = record;
  const config = at('benchmark.json');
  expect(!blocks.leaderboard || scoring !== undefined, config, 'leaderboard blocks need scoring rules');
  if (scoring) {
    const { metrics, primary, filter } = scoring;
    const listed = blocks.leaderboard?.map(block => block.metric) ?? [];
    expect(Object.hasOwn(metrics, primary), config, `unknown primary metric ${primary}`);
    expect(!blocks.leaderboard || listed.includes(primary), config, `primary metric ${primary} is not displayed`);
    expect(new Set(listed).size === listed.length, config, 'a leaderboard metric appears twice');
    listed.forEach(key => expect(Object.hasOwn(metrics, key), config, `unknown leaderboard metric ${key}`));
    if (filter) {
      const groups = new Set(tasks.map(task => task.dimensions?.[filter.dimension]));
      expect([...groups].every(key => key !== undefined && Object.hasOwn(filter.values, key)), config, `tasks have undefined groups for ${filter.dimension}`);
      expect(Object.keys(filter.values).every(key => key && groups.has(key)), config, `empty group in ${filter.dimension}`);
    }
    const referenceIds = (scoring.references ?? []).map(ref => ref.modelId);
    expect(new Set(referenceIds).size === referenceIds.length, config, 'a reference model appears twice');
    for (const ref of scoring.references ?? []) {
      expect(catalog.models.some(model => model.id === ref.modelId), config, `unknown reference model ${ref.modelId}`);
      for (const values of [ref.values, ...Object.values(ref.groups ?? {})]) {
        expect(Object.keys(values).every(key => listed.includes(key)), config, 'reference names an unlisted metric');
      }
      expect(Object.keys(ref.groups ?? {}).every(key => filter && Object.hasOwn(filter.values, key)), config, 'reference names an unknown group');
    }
    const evaluate = metricsOf(scoring, new Map(tasks.map(task => [task.id, task])));
    for (const facts of Map.groupBy(runs.filter(isCounted), fact => JSON.stringify([fact.modelId, fact.harnessId])).values()) {
      const results = evaluate(facts);
      expect(results[primary]?.eligible === facts.length, config, `missing primary observation for combination containing ${facts[0].id}`);
    }
  }
  const categoryIds = record.annotationCategories?.map(category => category.id) ?? [];
  expect(new Set(categoryIds).size === categoryIds.length, at('benchmark.json'), 'an annotation category id appears twice');
  const layerIds = record.worldLayers?.map(layer => layer.id) ?? [];
  expect(new Set(layerIds).size === layerIds.length, at('benchmark.json'), 'a world layer id appears twice');
  expect(!record.worldLayers || record.blocks.replayPanel !== undefined, at('benchmark.json'), 'declares world layers but no blocks for the replay\'s panel');
  if (record.blocks.resultsOnly) {
    expect(!record.blocks.publicEvidence, at('benchmark.json'), 'results-only releases cannot publish grading evidence');
    expect(record.blocks.runOutput.length === 0 && record.blocks.initialRunTab === 'grading'
      && record.blocks.comparison.every(block => block === 'checks') && !record.annotationCategories,
    at('benchmark.json'), 'results-only releases open on grading and omit output, annotations and trajectory comparisons');
  } else {
    expect(record.blocks.runOutput.length > 0, at('benchmark.json'), 'a release with outputs needs at least one output block');
  }
  const taskIds = new Set(tasks.map(task => task.id));
  expect(taskIds.size === tasks.length, at('tasks.json'), 'a task id appears twice');
  const tagKinds = new Set(record.fileTagKinds?.map(kind => kind.id));
  expect(tagKinds.size === (record.fileTagKinds?.length ?? 0), at('benchmark.json'), 'a file tag kind id appears twice');
  for (const task of tasks) {
    const paths = new Set(task.files.map(file => file.path));
    task.checks.filter(check => check.path !== undefined && !paths.has(check.path))
      .forEach(check => expect(false, at('tasks.json'), `${task.id} check ${check.id} names ${check.path}, which its files do not list`));
    expect(task.revisions[0]?.version === task.version, at('tasks.json'), `${task.id} is at version ${task.version}, which is not the first of its revisions`);
    expect(task.revisionCount === undefined || task.revisionCount >= task.revisions.length, at('tasks.json'), `${task.id} records more revisions than its total`);
    for (const tag of task.fileTags ?? []) {
      expect(tagKinds.has(tag.kind), at('tasks.json'), `${task.id} tags its files with kind ${tag.kind}, which benchmark.json does not declare`);
      tag.paths.filter(named => !paths.has(named) && !task.files.some(file => file.path.startsWith(`${named}/`)))
        .forEach(named => expect(false, at('tasks.json'), `${task.id} tags ${named}, which its files do not hold`));
    }
  }
  const runIds = new Set(runs.map(fact => fact.id));
  if (record.binaryPassRate) {
    expect(!record.scoring && record.metric.unit === 'percent', at('benchmark.json'), 'binary pass rate requires a percentage and the mean of counted outcomes');
    expect(runs.every(fact => !isCounted(fact) || fact.score === Number(fact.outcome === 'passed')), at('runs.json'), 'a counted run must score 1 for a pass and 0 otherwise');
  }
  expect(runIds.size === runs.length, at('runs.json'), 'a run id appears twice');
  for (const fact of runs) {
    const task = tasks.find(candidate => candidate.id === fact.taskId);
    expect(task !== undefined, at('runs.json'), `${fact.id} answers task ${fact.taskId}, which tasks.json does not list`);
    expect(catalog.models.some(model => model.id === fact.modelId), at('runs.json'), `${fact.id} names model ${fact.modelId}, which catalog.json does not list`);
    expect(catalog.harnesses.some(harness => harness.id === fact.harnessId), at('runs.json'), `${fact.id} names harness ${fact.harnessId}, which catalog.json does not list`);
    expect(!task || fact.failedChecks.every(id => task.checks.some(check => check.id === id)), at('runs.json'), `${fact.id} failed a check its task does not have`);
    expect(!task || task.revisions.some(revision => revision.version === fact.taskVersion), at('runs.json'), `${fact.id} answered version ${fact.taskVersion}, which its task never had`);
    expect(fact.failureClass === undefined || fact.outcome === 'failed', at('runs.json'), `${fact.id} has a failure class but did not fail`);
    if (fact.placement) {
      const ranks = [fact.placement.rank, ...fact.placement.opponents];
      expect(ranks.every(rank => rank >= 1 && rank <= ranks.length) && ranks.includes(1), at('runs.json'), `invalid ranks in ${fact.id}`);
    }
    expect(!fact.costEstimated || fact.cost !== undefined, at('runs.json'), `${fact.id} lacks the estimated cost`);
  }
  for (const hunt of hunts) {
    const facetIds = new Set(hunt.facets.map(facet => facet.id));
    const features = hunt.features ?? [];
    const trialIds = new Set(hunt.trials.map(trial => trial.runId));
    expect(features.length === new Set(features.map(feature => feature.id)).size, at('hunts.json'), `hunt ${hunt.id} repeats a feature id`);
    for (const feature of features) {
      const ids = feature.samples.map(sample => sample.runId);
      expect(ids.length === new Set(ids).size && ids.every(id => trialIds.has(id)), at('hunts.json'), `hunt ${hunt.id} feature ${feature.id} repeats a run or names a run outside its trials`);
    }
    for (const trial of hunt.trials) {
      const fact = runs.find(candidate => candidate.id === trial.runId);
      expect(trial.read || trial.markedFacets.length > 0, at('hunts.json'), `hunt ${hunt.id} lists ${trial.runId}, which no probe marked and no reader read`);
      trial.marks.forEach(mark => expect(
        mark.probes.every(name => hunt.facets.find(facet => facet.id === mark.facetId)?.probes.some(probe => probe.name === name)), at('hunts.json'),
        `hunt ${hunt.id} marks ${trial.runId} with a probe facet ${mark.facetId} does not declare`,
      ));
      expect(fact !== undefined, at('hunts.json'), `hunt ${hunt.id} names run ${trial.runId}, which runs.json does not list`);
      expect([...trial.markedFacets, ...trial.confirmedFacets, ...trial.marks.map(mark => mark.facetId)].every(id => facetIds.has(id)), at('hunts.json'), `hunt ${hunt.id} names a facet it does not have in ${trial.runId}`);
      expect(!fact || trial.marks.every(mark => mark.step <= fact.steps), at('hunts.json'), `hunt ${hunt.id} marks a step past the end of ${trial.runId}`);
    }
  }
  expect(!releases.length || releases.filter(release => release.status === 'current').length === 1, at('releases.json'), 'a published benchmark needs exactly one current release');
  const versions = releases.map(release => release.version);
  expect(new Set(versions).size === versions.length, at('releases.json'), 'a release version appears twice');
  for (const release of releases) {
    expect(release.restoresVersion === undefined || versions.includes(release.restoresVersion), at('releases.json'), `version ${release.version} restores version ${release.restoresVersion}, which does not exist`);
    expect(release.content.entrants.every(entrant => runs.some(fact => isSameCombination(fact, entrant) && isCounted(fact))), at('releases.json'), `version ${release.version} ranks a combination with no counted run`);
    expect(release.content.exampleRuns.every(runId => runIds.has(runId)), at('releases.json'), `version ${release.version} shows a run runs.json does not list`);
  }
}

/** A node of an MDX document's syntax tree, as far as reading the blocks' attributes needs. */
interface SyntaxNode {
  type: string;
  name?: string;
  value?: unknown;
  attributes?: SyntaxNode[];
  children?: SyntaxNode[];
}

/** The run ids a document's blocks name in their `run` attributes, read from the syntax tree MDX parses. */
export async function runIdsIn(source: string): Promise<string[]> {
  const ids: string[] = [];
  const collect = (node: SyntaxNode) => {
    ids.push(...(node.attributes ?? []).flatMap(attribute => (attribute.type === 'mdxJsxAttribute' && attribute.name === 'run' && typeof attribute.value === 'string' ? [attribute.value] : [])));
    node.children?.forEach(collect);
  };
  await compile(source, { remarkPlugins: [remarkFrontmatter, () => (tree: SyntaxNode) => collect(tree)] });
  return ids;
}

/** What the console's own files say of each other and of the runs: their members, the settings and the report drafts the demo opens with. */
export async function checkConsoleFiles(members: Member[], settings: Settings, reports: ReportDraftRecord[], runIds: Set<string>) {
  checkAgainst('MemberListFile', 'members.json', members);
  checkAgainst('SettingsFile', 'settings.json', settings);
  checkAgainst('ReportDraftListFile', 'reports.json', reports);
  const accounts = new Set(members.map(member => member.account));
  expect(accounts.size === members.length, 'members.json', 'an account appears twice');
  expect(members.some(member => member.role === 'admin'), 'members.json', 'has no administrator');
  expect(accounts.has(settings.updatedBy), 'settings.json', `updatedBy ${settings.updatedBy} is not a member`);
  expect(new Set(reports.map(report => report.id)).size === reports.length, 'reports.json', 'a draft id appears twice');
  expect(new Set(reports.map(report => report.slug)).size === reports.length, 'reports.json', 'a slug has two drafts');
  for (const report of reports) {
    expect(accounts.has(report.author), 'reports.json', `${report.id} is by ${report.author}, who is not a member`);
    expect(report.reviews.every(review => accounts.has(review.reviewer)), 'reports.json', `${report.id} is reviewed by someone who is not a member`);
    expect(sourcesProblemOf(report.sources) === undefined, 'reports.json', `${report.id}: ${sourcesProblemOf(report.sources)}`);
    for (const source of Object.values(report.sources)) {
      (await runIdsIn(source)).forEach(runId => expect(runIds.has(runId), 'reports.json', `${report.id} names run ${runId}, which runs.json does not list`));
    }
  }
}

/** What a task's world says of itself and of its task: every node in a declared layer, parents in their child's layer, edges between nodes it has, task files the task has. */
export function checkWorld(world: WorldFile, task: TaskRecord, layerIds: Set<string>, file: string) {
  checkAgainst('WorldFile', file, world);
  const nodes = new Map(world.nodes.map(node => [node.id, node]));
  expect(nodes.size === world.nodes.length, file, 'a node id appears twice');
  for (const node of world.nodes) {
    expect(layerIds.has(node.layer), file, `${node.id} lies in layer ${node.layer}, which benchmark.json does not declare`);
    expect(node.parent === undefined || nodes.get(node.parent)?.layer === node.layer, file, `${node.id} sits in ${node.parent}, which is not a node of its layer`);
    expect(node.taskFile === undefined || task.files.some(taskFile => taskFile.path === node.taskFile), file, `${node.id} names task file ${node.taskFile}, which tasks.json does not list`);
  }
  expect(world.edges.every(edge => nodes.has(edge.from) && nodes.has(edge.to)), file, 'an edge ends at a node the world does not have');
}

/** The nodes a stage scene names, which the world has at the call's step. */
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
      return scene.files.flatMap(file => [file.node, ...(file.from === undefined ? [] : [file.from])]);
    case 'topology':
      return scene.focus;
    case 'terminal':
    case 'plan':
    case 'subagent':
    case 'record':
      return [];
  }
}

/**
 * What a run's footprint says of its trajectory and its task's world: touches, events and stage calls in step order, at
 * steps and tool calls the trajectory has, naming nodes the world has at that step, and at most one stage call for a tool
 * call. A step's touches and calls may name a node the step's own events add or remove.
 */
export function checkFootprint(footprint: FootprintFile, trajectory: Trajectory, world: WorldFile, file: string) {
  checkAgainst('FootprintFile', file, footprint);
  const calls = footprint.calls ?? [];
  const steps = new Map(trajectory.steps.map(step => [step.step_id, step]));
  for (const entry of [...footprint.touches, ...footprint.events, ...calls]) {
    const step = steps.get(entry.step);
    expect(step !== undefined, file, `names step ${entry.step}, which the trajectory does not have`);
    expect(!step || entry.toolCallId === undefined || (step.tool_calls ?? []).some(call => call.tool_call_id === entry.toolCallId), file, `names call ${entry.toolCallId}, which step ${entry.step} does not make`);
  }
  const inOrder = (list: { step: number }[]) => list.every((entry, index) => index === 0 || list[index - 1].step <= entry.step);
  expect(inOrder(footprint.touches) && inOrder(footprint.events) && inOrder(calls), file, 'is not in step order');
  expect(new Set(calls.map(call => `${call.step} ${call.toolCallId}`)).size === calls.length, file, 'shows a tool call on the stage twice');
  for (const { scene, step, toolCallId } of calls) {
    if (scene.type !== 'terminal') {
      continue;
    }
    for (const command of [scene, ...(scene.following ?? [])]) {
      const where = `step ${step}, call ${toolCallId}`;
      expect(command.session.trim() !== '' && command.command.trim() !== '', file, `missing terminal session or command at ${where}`);
      expect(!command.status || command.exitCode === undefined, file, `exit code without a finished command at ${where}`);
      expect(command.status !== 'missing' || (command.output === '' && command.durationSeconds === undefined),
        file, `missing observation carries a result at ${where}`);
    }
  }
  if (footprint.changesets?.length) {
    const revisions = new Map([...fileRevisions(world, footprint)].map(change => [change.eventIndex, change]));
    let previous = -1;
    for (const set of footprint.changesets) {
      for (const entry of set.files) {
        const change = revisions.get(entry.eventIndex);
        expect(change !== undefined && entry.eventIndex > previous && change.node === entry.node
          && change.kind === entry.change && change.step === set.step && change.toolCallId === set.toolCallId
          && matchesRevision(entry, change.before, change.after), file, `invalid file revision at event ${entry.eventIndex} for ${entry.node}`);
        previous = entry.eventIndex;
      }
    }
  }
  const present = new Set(world.nodes.map(node => node.id));
  const edges = new Set(world.edges.map(edge => `${edge.from}→${edge.to}`));
  for (const step of [...new Set([...footprint.touches, ...footprint.events, ...calls].map(entry => entry.step))].toSorted((a, b) => a - b)) {
    const before = new Set(present);
    for (const { change } of footprint.events.filter(event => event.step === step)) {
      switch (change.type) {
        case 'addNode':
          expect(!present.has(change.node.id), file, `step ${step} adds ${change.node.id}, which the world has already`);
          present.add(change.node.id);
          break;
        case 'removeNode':
          expect(present.delete(change.node), file, `step ${step} removes ${change.node}, which the world does not have`);
          [...edges].filter(key => key.startsWith(`${change.node}→`) || key.endsWith(`→${change.node}`)).forEach(key => edges.delete(key));
          break;
        case 'setNode':
          expect(present.has(change.node), file, `step ${step} changes ${change.node}, which the world does not have`);
          break;
        case 'addEdge':
          expect(present.has(change.edge.from) && present.has(change.edge.to), file, `step ${step} adds an edge to a node the world does not have`);
          edges.add(`${change.edge.from}→${change.edge.to}`);
          break;
        case 'removeEdge':
          expect(edges.delete(`${change.edge.from}→${change.edge.to}`), file, `step ${step} removes an edge the world does not have`);
          break;
      }
    }
    footprint.touches.filter(touch => touch.step === step).forEach(touch => expect(before.has(touch.node) || present.has(touch.node), file, `step ${step} touches ${touch.node}, which the world does not have then`));
    calls.filter(call => call.step === step).flatMap(call => nodesOfScene(call.scene)).forEach(node => expect(before.has(node) || present.has(node), file, `step ${step} shows ${node} on the stage, which the world does not have then`));
  }
}

/**
 * What a run's signals say of its world and its footprint: every entry from a node the world has at some point of the
 * run, every stack frame in a file the world holds when it names one, and every view of a touch naming series, entries
 * and traces the signals have for the node it touched.
 */
export function checkSignals(signals: SignalsFile, footprint: FootprintFile, world: WorldFile, file: string) {
  checkAgainst('SignalsFile', file, signals);
  const nodes = new Set([...world.nodes.map(node => node.id), ...footprint.events.flatMap(({ change }) => (change.type === 'addNode' ? [change.node.id] : []))]);
  const named = [...signals.series.map(series => series.node), ...signals.logs.map(entry => entry.node), ...signals.spans.map(span => span.node)];
  expect(named.every(node => nodes.has(node)), file, 'names a node the world never has');
  expect(signals.logs.flatMap(entry => entry.stack ?? []).every(frame => frame.node === undefined || nodes.has(frame.node)), file, 'a stack frame names a file the world never has');
  const logIds = new Set(signals.logs.map(entry => entry.id));
  expect(logIds.size === signals.logs.length, file, 'a log entry id appears twice');
  const seriesKeys = signals.series.map(series => `${series.node} ${series.name}`);
  expect(new Set(seriesKeys).size === seriesKeys.length, file, 'a node has two series of one name');
  const traceIds = new Set(signals.spans.map(span => span.traceId));
  for (const { step, node, view } of footprint.touches) {
    expect(!view?.series || view.series.every(name => seriesKeys.includes(`${node} ${name}`)), file, `step ${step} shows a series ${node} does not report`);
    expect(!view?.logs || view.logs.every(id => logIds.has(id)), file, `step ${step} shows a log entry the signals do not have`);
    expect(!view?.traces || view.traces.every(id => traceIds.has(id)), file, `step ${step} shows a trace the signals do not have`);
  }
}

/**
 * What a run's files say of each other and of its task: a verdict on every check of the task unless the run did not
 * execute, the failed checks the same in runs.json, the grading and the failure, and the cost (in US dollars) and output tokens the
 * trajectory's own metrics give.
 */
export function checkRunRecords(fact: RunFact, task: TaskRecord, run: RunFile, trajectory: Trajectory | undefined, currency: Currency, file: string) {
  if (fact.callOutputs?.length) {
    expect(sumOf(fact.callOutputs) === run.metrics.outputTokens, file, 'call outputs do not match the recorded token total');
  }
  expect(!run.replayUrl || /^https?:\/\//i.test(run.replayUrl), file, 'replay must use HTTP or HTTPS');
  for (const decision of run.decisions ?? []) {
    expect(trajectory?.steps[decision.step - 1]?.source === 'agent', file, `no agent action at step ${decision.step}`);
  }
  expect(!isCounted(fact) || task.checks.every(check => run.grading.checks.some(verdict => verdict.id === check.id)), file, `has no verdict on a check of ${task.id}`);
  const failedInGrading = run.grading.checks.filter(verdict => !verdict.passed).map(verdict => verdict.id).toSorted();
  const failedInRuns = fact.failedChecks.toSorted();
  const failedInFailure = (run.failure?.failedChecks ?? []).map(failed => failed.id).toSorted();
  expect(!isCounted(fact) || failedInGrading.join() === failedInRuns.join(), file, `fails checks ${failedInGrading.join()} in its grading, runs.json says ${failedInRuns.join()}`);
  expect(run.failure === undefined || failedInFailure.join() === failedInRuns.join(), file, `fails checks ${failedInFailure.join()} in its failure, runs.json says ${failedInRuns.join()}`);
  const { total_cost_usd: cost, total_completion_tokens: outputTokens } = trajectory?.final_metrics ?? {};
  expect(cost === undefined || currency !== 'USD' || cost === fact.cost, file, `costs ${fact.cost} in runs.json, ${cost} in the trajectory's final_metrics`);
  expect(outputTokens === undefined || outputTokens === run.metrics.outputTokens, file, `has ${run.metrics.outputTokens} output tokens in run.json, ${outputTokens} in the trajectory's final_metrics`);
}

/**
 * The spans a trajectory's steps record under `extra.spans`: each list in its format, and, when every list is, the
 * trace they make up with every span id unique, every span reaching its own step's span through its parents, and no
 * span ending before it starts.
 */
export function checkStepSpans(trajectory: Trajectory, file: string) {
  const known = problems.length;
  for (const step of trajectory.steps) {
    const spans = (step.extra as { spans?: unknown } | undefined)?.spans;
    if (spans !== undefined) {
      checkAgainst('StepSpanList', `${file} step ${step.step_id} extra.spans`, spans);
      expect(step.timestamp !== undefined, file, `step ${step.step_id} records spans but no timestamp`);
    }
  }
  if (problems.length > known) {
    return;
  }
  const { spans } = traceOf(trajectory);
  const byId = new Map(spans.map(span => [span.spanId, span]));
  expect(byId.size === spans.length, file, 'names a span id twice, or names a span as a step span is named');
  const reachesItsStep = (span: TraceSpan, passed: Set<string>): boolean => {
    const parent = span.parentId === undefined ? undefined : byId.get(span.parentId);
    return span.parentId === undefined || (parent !== undefined && parent.stepId === span.stepId && !passed.has(parent.spanId) && reachesItsStep(parent, new Set([...passed, span.spanId])));
  };
  expect(spans.every(span => reachesItsStep(span, new Set([span.spanId]))), file, 'nests a span where it does not reach its own step\'s span');
  expect(spans.every(span => Date.parse(span.end) >= Date.parse(span.start)), file, 'has a span that ends before it starts');
}

/**
 * Reads of every run's and task's files, each noting what it finds, and how many files are left unread: the runs and
 * published task files a benchmark keeps on Hugging Face, unless the flag asks for them.
 */
/** The columns a view of a table reads. */
export function viewColumnsOf(view: TableView): string[] {
  switch (view.kind) {
    case 'logs': return [view.time, view.source, view.level, view.message, ...(view.trace ? [view.trace] : [])];
    case 'traces': return [view.trace, view.span, view.parent, view.name, view.source, view.start, view.duration, view.status];
  }
}

/**
 * A task file against tasks.json: its size, and for a file read as a table, that the table opens and has the columns
 * every view of it reads.
 */
export async function checkTaskFile(record: BenchmarkFile, task: TaskRecord, file: TaskFileRecord, named: (path: string) => string) {
  const at = named(`${taskDirectoryOf(task.id)}/${file.path}`);
  const { table } = file;
  expect(!table || !file.content, at, 'use either a table preview or a content mode');
  if (file.content === 'binary') {
    const opened = await readFromDirectory(record, taskDirectoryOf(task.id), file.path, openedOpener());
    expect(opened.byteLength === file.size, at, `is not the ${file.size} bytes tasks.json says`);
    return;
  }
  if (file.content === 'fullText') {
    expect(file.size <= MAX_FILE_TEXT_LENGTH, at, 'complete text exceeds the file response limit');
  }
  if (!table) {
    const text = await readTaskFile(record, task.id, file);
    expect(new TextEncoder().encode(text).length === file.size, at, `is not the ${file.size} bytes tasks.json says`);
    return;
  }
  const opened = await readFromDirectory(record, taskDirectoryOf(task.id), file.path, openedOpener());
  expect(opened.byteLength === file.size, at, `is not the ${file.size} bytes tasks.json says`);
  const shape = await tableShapeOf(record, file.path, table);
  const columns = new Set(shape.columns.map(column => column.name));
  for (const view of shape.views) {
    viewColumnsOf(view).filter(column => !columns.has(column)).forEach(column => expect(false, named(table), `has no column ${column}, which a ${view.kind} view of benchmark.json reads`));
    const traceFile = view.kind === 'logs' ? view.traceFile : undefined;
    expect(!traceFile || task.files.some(other => other.path === traceFile && other.table), at, `is read in a logs view whose trace file ${traceFile} is not a table of the task`);
  }
}

export function fileReadsOf(benchmark: BenchmarkIndexes): { reads: (() => Promise<void>)[]; unread: number } {
  const { record, tasks, runs } = benchmark;
  const leaveKept = record.huggingFace !== undefined && !withHuggingFace;
  const named = (path: string) => `${dataDirectoryPathOf(record.id, path)}${record.huggingFace ? ' (Hugging Face)' : ''}`;
  const categories = new Set(record.annotationCategories?.map(category => category.id));
  const layerIds = new Set(record.worldLayers?.map(layer => layer.id));
  const worldFile = (taskId: string) => dataDirectoryPathOf(record.id, `${WORLD_DIRECTORY}/${taskId}.json`);
  const worlded = new Set(record.worldLayers && !record.blocks.resultsOnly ? tasks.filter(task => !task.withoutWorld).map(task => task.id) : []);
  const worldReads = tasks.filter(task => worlded.has(task.id)).map(task => async () => checkWorld(await readWorld(record.id, task.id), task, layerIds, worldFile(task.id)));
  const runReads = runs.map(fact => async () => {
    const [run, trajectory, annotations] = await Promise.all([
      readRunFile(record, fact.id), record.blocks.resultsOnly ? undefined : readTrajectory(record, fact.id), record.annotationCategories ? readAnnotations(record, fact.id) : [],
    ]);
    if (worlded.has(fact.taskId) && trajectory) {
      const [footprint, world] = await Promise.all([readFootprint(record, fact.id), readWorld(record.id, fact.taskId)]);
      checkFootprint(footprint, trajectory, world, named(`${runDirectoryOf(fact.id)}/footprint.json`));
      if (keepsSignals(record)) {
        checkSignals(await readSignals(record, fact.id), footprint, world, named(`${runDirectoryOf(fact.id)}/signals.json`));
      } else {
        expect(footprint.touches.every(touch => !touch.view?.series && !touch.view?.logs && !touch.view?.traces), named(`${runDirectoryOf(fact.id)}/footprint.json`), 'shows series, logs or traces of a benchmark that keeps no signals');
      }
    }
    checkAgainst('RunFile', named(`${runDirectoryOf(fact.id)}/run.json`), run);
    const { resources } = run.metrics;
    const sample = fact.resourceSample;
    if (sample) {
      const file = named(`${runDirectoryOf(fact.id)}/run.json`);
      expect(Object.values(sample).every(value => Number.isFinite(value) && value >= 0), file, 'invalid resource sample');
      expect(sample.elapsedSeconds >= sample.agentSeconds && (run.metrics.durationMinutes === undefined
        || Math.round(sample.agentSeconds / 60) === run.metrics.durationMinutes), file, 'inconsistent run timing');
      expect(Number.isInteger(sample.requests), file, 'invalid resource request count');
      expect(resources?.inputTokens === sample.inputTokens && run.metrics.outputTokens === sample.outputTokens, file, 'indexed tokens differ from the run');
      expect(resources?.totalBytes === sample.totalBytes && resources.totalCost === sample.resourceCost, file, 'indexed costs differ from the ledger');
      const request = record.resourceRequest;
      if (request) {
        const calls = resources?.toolCalls.find(call => call.tool === request.tool);
        expect((calls?.calls ?? 0) === sample.requests, file, 'indexed requests differ from tool calls');
      }
      const accesses = resources?.grants.reduce((sum, grant) => sum + (grant.answered ?? 0) + (grant.refused ?? 0) + (grant.failed ?? 0), 0);
      expect(sample.accesses === accesses, file, 'indexed accesses differ from the ledger');
    }
    if (resources) {
      const file = named(`${runDirectoryOf(fact.id)}/run.json`);
      const { grants } = resources;
      const request = record.resourceRequest;
      expect(new Set(resources.toolCalls.map(call => call.tool)).size === resources.toolCalls.length, file, 'duplicate tool usage');
      expect(resources.toolCalls.every(call => call.failures >= 0 && call.calls >= call.failures), file, 'invalid tool counts');
      expect(new Set(grants.map(grant => grant.name)).size === grants.length, file, 'duplicate resource grant');
      expect(grants.reduce((total, grant) => total + (grant.bytes ?? 0), 0) === resources.totalBytes, file, 'resource bytes disagree with the ledger');
      const cost = grants.reduce((total, grant) => total + grant.grantCost + (grant.accessCost ?? 0), 0);
      expect(Math.abs(cost - resources.totalCost) < 1e-6, file, 'resource costs disagree with the ledger');
      for (const grant of grants) {
        expect([grant.grantCost, grant.accessCost, grant.bytes, grant.answered, grant.refused, grant.failed].every(value => value === undefined || value >= 0), file, 'negative resource amount');
        if (grant.step !== undefined) {
          const step = trajectory?.steps.find(item => item.step_id === grant.step);
          expect(step !== undefined, file, `missing step ${grant.step} for ${grant.name}`);
          if (request) {
            expect(step?.tool_calls?.some(call => call.function_name === request.tool && call.arguments[request.nameArgument] === grant.name) === true,
              file, `missing request for ${grant.name} at step ${grant.step}`);
          }
        }
      }
    }
    if (record.blocks.publicEvidence) {
      const file = named(`${runDirectoryOf(fact.id)}/grading-evidence.json`);
      const evidence = await readPublicEvidence(record, fact.id);
      checkAgainst('GradingEvidenceFile', file, evidence);
      const checks = new Set(run.grading.checks.map(check => check.id));
      expect(evidence.consequenceCheck === undefined || checks.has(evidence.consequenceCheck), file, 'consequences reference an unknown check');
      for (const group of evidence.groups) {
        expect(group.checks.every(id => checks.has(id)), file, `group ${group.id} references an unknown check`);
      }
    }
    const task = tasks.find(candidate => candidate.id === fact.taskId);
    if (task) {
      checkRunRecords(fact, task, run, trajectory, record.costCurrency, named(`${runDirectoryOf(fact.id)}/run.json`));
    }
    if (!trajectory) {
      expect(!run.output.finalReply && !run.output.submission && !run.output.artifacts.length && !run.output.patchUrl && !run.replayUrl,
        named(`${runDirectoryOf(fact.id)}/run.json`), 'a results-only release must omit output and replay');
      return;
    }
    checkAgainst('TrajectoryFile', named(`${runDirectoryOf(fact.id)}/trajectory.json`), trajectory);
    checkStepSpans(trajectory, named(`${runDirectoryOf(fact.id)}/trajectory.json`));
    expect(trajectory.steps.length === fact.steps, named(`${runDirectoryOf(fact.id)}/trajectory.json`), `has ${trajectory.steps.length} steps, runs.json says ${fact.steps}`);
    if (record.annotationCategories) {
      const file = named(`${runDirectoryOf(fact.id)}/annotations.json`);
      const steps = new Set(trajectory.steps.map(step => step.step_id));
      checkAgainst('AnnotationListFile', file, annotations);
      expect(annotations.every(annotation => categories.has(annotation.category)), file, 'labels a step with a category benchmark.json does not declare');
      expect(annotations.every(annotation => steps.has(annotation.step)), file, 'labels a step the trajectory does not have');
      expect(annotations.every((annotation, index) => index === 0 || annotations[index - 1].step <= annotation.step), file, 'is not in step order');
    }
  });
  const taskFiles = tasks.flatMap(task => task.files.map(file => ({ task, file })));
  const readable = taskFiles.filter(({ file }) => file.withheld || !leaveKept);
  const taskReads = readable.map(({ task, file }) => () => checkTaskFile(record, task, file, named));
  const filesPerRun = record.blocks.resultsOnly ? 1 : 2 + (record.annotationCategories ? 1 : 0) + (record.blocks.publicEvidence ? 1 : 0);
  const unreadRuns = runs.length * filesPerRun + runs.filter(fact => worlded.has(fact.taskId)).length * (keepsSignals(record) ? 2 : 1);
  return { reads: [...worldReads, ...(leaveKept ? [] : runReads), ...taskReads], unread: (leaveKept ? unreadRuns : 0) + taskFiles.length - readable.length };
}

await openRecords(dataReaderAt(directory), fileOpenerAt(directory));
const { catalog, members, settings, reports, benchmarks, runs } = openedIndexes();
checkAgainst('Catalog', 'catalog.json', catalog);
if (!settings) {
  throw new Error('The workspace needs settings.json');
}
await checkConsoleFiles(members, settings, reports, new Set(runs.keys()));
benchmarks.forEach((benchmark, index) => checkIndexes(catalog, benchmark, catalog.benchmarks[index]));
catalog.models.forEach(model => expect(benchmarks.some(benchmark => benchmark.runs.some(fact => fact.modelId === model.id)
  || benchmark.record.scoring?.references?.some(ref => ref.modelId === model.id)), 'catalog.json', `model ${model.id} has no run or reference on any benchmark`));
catalog.models.forEach(model => expect(catalog.vendors.some(vendor => vendor.id === model.vendorId), 'catalog.json', `model ${model.id} names vendor ${model.vendorId}, which catalog.json does not list`));
// A vendor's logo is a file of the site's public directory, beside the data directory.
catalog.vendors.forEach(vendor => expect(!vendor.logo || existsSync(new URL(`..${vendor.logo}`, directory)), 'catalog.json', `vendor ${vendor.id} names logo ${vendor.logo}, which the site does not have`));
const fileReads = benchmarks.map(fileReadsOf);
const reads = fileReads.flatMap(benchmark => benchmark.reads);
for (let start = 0; start < reads.length; start += READS_AT_ONCE) {
  await Promise.all(reads.slice(start, start + READS_AT_ONCE).map(read => read().catch((error: unknown) => {
    problems.push(error instanceof Error ? `${error.message}${error.cause instanceof Error ? `: ${error.cause.message}` : ''}` : String(error));
  })));
}
const unread = fileReads.reduce((sum, benchmark) => sum + benchmark.unread, 0);
console.log(`Checked ${directory.pathname} against spec/data.tsp: ${benchmarks.length} benchmarks, ${reads.length} runs and task files.`);
if (unread > 0) {
  console.log(`${unread} files are kept on Hugging Face and were not read; add ${HUGGING_FACE_FLAG} to check them too.`);
}
problems.forEach(problem => console.error(problem));
if (problems.length > 0) {
  console.error(`${problems.length} problems.`);
  process.exitCode = 1;
}
