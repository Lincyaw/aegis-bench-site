import { generatePath } from 'react-router-dom';
import type { LeaderboardView } from '../api/types';
import { leaderboardViewValues } from '../api/schema';
import { parseChoice, parseIndex, pathWithSearch, searchOf, type AddressTable } from './address';
import { TABLE_READING_PARAMS, parseTableReading, type TableReadingView } from './tables';

export const BENCHMARKS_PATH = '/benchmarks';
export const LEADERBOARD_PATH = '/leaderboard';
export const MODELS_PATH = '/models';
export const REPORTS_PATH = '/reports';
export const ABOUT_PATH = '/about';
export const METHODOLOGY_PATH = '/methodology';
export const SITE_CHANGELOG_PATH = '/changelog';

export const CONTACT_ANCHOR = 'contact';
export const CONTACT_PATH = `${ABOUT_PATH}#${CONTACT_ANCHOR}`;

/** The patterns the router matches on the site, each the path its builders write with the ids named. */
const BENCHMARK_ROUTE = `${BENCHMARKS_PATH}/:benchmarkId`;
const BENCHMARK_HOME = '/b/:benchmarkId';
/** A benchmark's own public site, independent of the catalogue and the console. */
export const BENCHMARK_SITE_ROUTES = {
  benchmark: BENCHMARK_HOME,
  runRecords: `${BENCHMARK_HOME}/runs`,
  // Older links put the task in the path. Shared links now use the same directory index for every task.
  taskFiles: `${BENCHMARK_HOME}/tasks/:taskId?`,
  leaderboard: `${BENCHMARK_HOME}/leaderboard`,
} as const;

export const SITE_ROUTES = {
  benchmarks: BENCHMARKS_PATH,
  benchmark: BENCHMARK_ROUTE,
  runRecords: `${BENCHMARK_ROUTE}/runs`,
  taskFiles: `${BENCHMARK_ROUTE}/tasks/:taskId`,
  leaderboard: LEADERBOARD_PATH,
  model: `${MODELS_PATH}/:modelId`,
  reports: REPORTS_PATH,
  report: `${REPORTS_PATH}/:slug`,
} as const;

export function benchmarkPath(benchmarkId: string): string {
  return generatePath(SITE_ROUTES.benchmark, { benchmarkId });
}

/** The trailing slash is the address served by a static host's directory index. */
export function benchmarkHomePath(benchmarkId: string): string {
  return `${generatePath(BENCHMARK_SITE_ROUTES.benchmark, { benchmarkId })}/`;
}

export function benchmarkFilesPath(benchmarkId: string): string {
  return `${generatePath(BENCHMARK_SITE_ROUTES.taskFiles, { benchmarkId, taskId: null })}/`;
}

/** The anchor of a stage's group on the benchmarks page. */
export function stageAnchor(stageId: string): string {
  return `stage-${stageId}`;
}

export function stagePath(stageId: string): string {
  return `${BENCHMARKS_PATH}#${stageAnchor(stageId)}`;
}

/** The benchmark, ranking and optional model filter. */
export interface LeaderboardQuery {
  bench?: string;
  view: LeaderboardView;
  model?: string;
  group?: string;
  pin?: string;
}

/** Every parameter the leaderboard keeps in its address, with the value the address leaves unsaid. */
export const LEADERBOARD_PARAMS: AddressTable<LeaderboardQuery> = { bench: undefined, view: 'combination', model: undefined, group: undefined, pin: undefined };

/** A model filter keeps the ranks from the selected full leaderboard. */
export function leaderboardPath(query: Partial<LeaderboardQuery> = {}): string {
  return pathWithSearch(LEADERBOARD_PATH, searchOf(LEADERBOARD_PARAMS, query));
}

/** The leaderboard's state from its address; an address naming no view shows the combinations, and a view outside its set fails the page. */
export function parseLeaderboardQuery(params: URLSearchParams): LeaderboardQuery {
  return {
    bench: params.get('bench') ?? undefined, view: parseChoice(params, 'view', leaderboardViewValues) ?? LEADERBOARD_PARAMS.view,
    model: params.get('model') ?? undefined, group: params.get('group') ?? undefined, pin: params.get('pin') ?? undefined,
  };
}

/** Entries the leaderboard shows at first and adds each time the reader asks for more. */
export const LEADERBOARD_PAGE_SIZE = 20;

export function modelPath(modelId: string): string {
  return generatePath(SITE_ROUTES.model, { modelId });
}

export function reportPath(slug: string): string {
  return generatePath(SITE_ROUTES.report, { slug });
}

/** How a report written as a Presmium document is read: as its web page, or a slide at a time. */
export const PRESENTATION_FORMS = ['web', 'slides'] as const;
export type PresentationForm = (typeof PRESENTATION_FORMS)[number];

/** What such a report keeps in its address: the form, and where the reader is, which the other form opens at. */
export interface PresentationView {
  form: PresentationForm;
  section?: string;
  step: number;
}

export const PRESENTATION_PARAMS: AddressTable<PresentationView> = { form: 'web', section: undefined, step: 0 };

export function parsePresentationView(params: URLSearchParams): PresentationView {
  return {
    form: parseChoice(params, 'form', PRESENTATION_FORMS) ?? PRESENTATION_PARAMS.form,
    section: params.get('section') ?? undefined,
    step: parseIndex(params, 'step') ?? PRESENTATION_PARAMS.step,
  };
}

/** The file a run's input links to: the task text the model receives. */
export const INSTRUCTION_PATH = 'instruction.md';

/** What a task's files page keeps in its address: the open file, if any, and how its table is read when it is one. */
export interface TaskFilesView extends TableReadingView {
  path?: string;
}

/** The task's files page opens on its tree alone unless its address names a file. */
export const TASK_FILES_PARAMS: AddressTable<TaskFilesView & { task?: string }> = { task: undefined, path: undefined, ...TABLE_READING_PARAMS };

export function parseTaskFilesView(params: URLSearchParams): TaskFilesView {
  return { path: params.get('path') ?? undefined, ...parseTableReading(params) };
}

/** Entries a directory shows at first and adds each time the reader asks for more. */
export const ENTRY_PAGE_SIZE = 50;

/** A task's files, opened on one file when given, and on its table read as given. */
export function taskFilesPath(benchmarkId: string, taskId: string, file?: string, reading: Partial<TableReadingView> = {}): string {
  return pathWithSearch(generatePath(SITE_ROUTES.taskFiles, { benchmarkId, taskId }), searchOf(TASK_FILES_PARAMS, { path: file, ...reading }));
}
