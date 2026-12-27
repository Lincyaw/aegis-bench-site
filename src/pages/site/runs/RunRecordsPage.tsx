import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  useBenchmark, useCombinationTaskPages, useCombinations, useTaskComparison, useTaskFile, useTaskPages, useTaskRuns, useTrajectories,
  type BenchmarkDetail, type Combination, type CombinationRuns, type TaskPage,
} from '../../../api/client';
import { combinationKey } from '../../../api/constraints';
import { benchmarkCrumbs } from '../../../components/benchmark/crumbs';
import { useBenchmarkLinks } from '../../../components/benchmark/links';
import { TaskGroupSelect } from '../../../components/benchmark/TaskGroupSelect';
import type { ComparisonSource } from '../../../components/comparison/comparison';
import { RunComparison, TaskInput } from '../../../components/comparison/TaskComparison';
import { CombinationLabel, VendorBadge } from '../../../components/model/ModelBadge';
import { HuggingFaceBoundary } from '../../../components/run/HuggingFace';
import {
  AttemptCounts, AttemptKey, CombinationColumn, Pane, PaneEmpty, PaneHead, PaneList, PaneMore, PassRateText, RunChips, TaskColumn,
} from '../../../components/run/RunRecords';
import { combinationName } from '../../../components/result/presentation';
import { useReturnPath } from '../../../i18n/trail';
import { EVERY_CHOICE, searchOf } from '../../../routes/address';
import { COMPARISON_NAVIGATE_OPTIONS, intentsOf } from '../../../routes/comparison';
import {
  OUTCOME_FILTERS, RUN_RECORDS_PARAMS, RUN_RECORD_VIEWS, TASK_MODES, TASK_PAGE_SIZE, defaultRunId, parseRunRecordsQuery,
  runRecordsLevel, withCombination, withDetail, withFilter, withMode, withRecordsView, withRun, withSearch, withTask,
  type RunRecordsLevel, type RunRecordsQuery,
} from '../../../routes/runRecords';
import { INSTRUCTION_PATH } from '../../../routes/site';
import { Loading } from '../../../ui/content';
import { BackButton, Button, ScopeChip, SearchField, SegmentedControl, Select, SmallPill, TextLink } from '../../../ui/controls';
import { ChevronIcon, SearchIcon } from '../../../ui/icons';
import { NARROW_QUERY, useMediaQuery } from '../../../ui/media';
import { Breadcrumbs } from '../../../ui/navigation';
import { RunDetailPanel } from './RunDetailPanel';
import styles from './RunRecordsPage.module.css';

/**
 * Every published run, by task or by model. By task: the tasks, then each combination's runs of the chosen task and
 * the chosen run, or the task's runs compared. By model: the combinations, then the chosen one's runs task by task and
 * the chosen run.
 */
export function RunRecordsPage({ siteId }: { siteId?: string }) {
  const { benchmarkId = siteId ?? '' } = useParams();
  const [search, setSearch] = useSearchParams();
  const narrow = useMediaQuery(NARROW_QUERY);
  const benchmark = useBenchmark(benchmarkId);
  const query = useMemo(() => parseRunRecordsQuery(search), [search]);
  const saved = useRef(new Map<string, RunRecordsQuery>());
  const [recent, setRecent] = useState<{ benchmarkId: string; query: RunRecordsQuery }>();
  const key = (task: string) => JSON.stringify([benchmark.id, task]);
  const level = runRecordsLevel(query, narrow);
  const update = (next: RunRecordsQuery) => {
    // Remember an explicit selection per task, never a default run inferred for a new search.
    if (query.by === 'task' && query.task) {
      saved.current.set(key(query.task), query);
      if (query.compared.length && (next.by !== query.by || next.task !== query.task)) {
        setRecent({ benchmarkId: benchmark.id, query: { ...query, mode: 'compare' } });
      } else if (!query.compared.length && recent?.query.task === query.task) {
        setRecent(undefined);
      }
    }
    if (next.by === 'task' && next.task && !next.compared.length && (query.by !== next.by || next.task !== query.task)) {
      const previous = saved.current.get(key(next.task));
      if (previous?.compared.length) {
        const { compared, panel, labels, expand, allChecks, mode } = previous;
        next = { ...next, compared, panel, labels, expand, allChecks, mode };
      }
    }
    const sameChoice = next.by === query.by && next.combination === query.combination && next.task === query.task && next.run === query.run && next.mode === query.mode;
    // Only a narrow window replacing one level with another starts again from the top.
    // Commit the field first so a deferred list can announce that it is still showing the previous response.
    const filtering = next.q !== query.q || next.outcome !== query.outcome || (next.by === 'task' && next.combination !== query.combination);
    setSearch(searchOf(RUN_RECORDS_PARAMS, next), { replace: sameChoice, preventScrollReset: runRecordsLevel(next, narrow) === level, flushSync: filtering });
  };
  const compare = (next: RunRecordsQuery) => setSearch(searchOf(RUN_RECORDS_PARAMS, next), COMPARISON_NAVIGATE_OPTIONS);
  return (
    <div className={styles.workspace} data-half={benchmark.stage.half}>
      <RunToolbar benchmark={benchmark} level={level} query={query} onQuery={update} recent={recent?.benchmarkId === benchmark.id ? recent.query : undefined} />
      <div className={styles.browser}>
        <RecordResults key={benchmark.id} query={query} onQuery={update}>
          {query.by === 'task' && <TaskView benchmark={benchmark} query={query} level={level} onQuery={update} onCompare={compare} />}
          {query.by === 'model' && (query.combination || !query.task || !query.run
            ? <ModelView benchmark={benchmark} query={query} level={level} onQuery={update} />
            : <RunModelView benchmark={benchmark} query={query} task={query.task} run={query.run} level={level} onQuery={update} />)}
        </RecordResults>
      </div>
    </div>
  );
}

/** Keep filters usable when a request fails and offer the last successfully displayed scope. */
function RecordResults({ query, onQuery, children }: { query: RunRecordsQuery; onQuery: (query: RunRecordsQuery) => void; children: ReactNode }) {
  const { t } = useTranslation();
  const [last, setLast] = useState<RunRecordsQuery>();
  const scope = last && [last.q, last.combination, last.outcome ? t(`runs.filter.${last.outcome}`) : t('runs.filter.all'), last.task].filter(Boolean).join(' · ');
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary resetKeys={[query]} onReset={reset} fallbackRender={({ resetErrorBoundary }) => (
          <div role="alert" className={styles.failure}>
            <span className="t-small">{t('runs.retryResults')}</span>
            <Button variant="line" size="medium" onClick={() => resetErrorBoundary()}>{t('ui.retry')}</Button>
            {last && scope && <BackButton onClick={() => onQuery(last)}>{t('runs.previousScope', { scope })}</BackButton>}
          </div>
        )}>
          <Suspense fallback={<Pane><Loading /></Pane>}>
            {children}
            <DisplayedScope query={query} onReady={setLast} />
          </Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function DisplayedScope({ query, onReady }: { query: RunRecordsQuery; onReady: (query: RunRecordsQuery) => void }) {
  // Mark the deferred render only after the suspended request has resolved.
  const displayed = useDeferredValue(query);
  useEffect(() => { onReady(displayed); }, [displayed, onReady]);
  return null;
}

export function RunToolbar({ benchmark, level, query, onQuery, recent }: {
  benchmark: BenchmarkDetail; level: RunRecordsLevel; query: RunRecordsQuery; onQuery: (query: RunRecordsQuery) => void; recent?: RunRecordsQuery;
}) {
  const { t } = useTranslation();
  const combinations = useCombinations(benchmark.id);
  const links = useBenchmarkLinks(benchmark.id);
  const returnPath = useReturnPath();
  const [expanded, setExpanded] = useState(false);
  const nested = level === 'runs' || level === 'detail';
  const show = !nested || expanded;
  const view = (
    <SegmentedControl
      label={t('runs.records.label')} value={query.by}
      choices={RUN_RECORD_VIEWS.map(view => ({ value: view, label: t(`runs.records.${view}`) }))}
      onChange={by => onQuery(withRecordsView(query, by))}
    />
  );
  const filtered = query.by === 'task' && combinations.find(item => combinationKey(item.model.id, item.harness.id) === query.combination);
  const group = benchmark.scorecard?.filter?.values.find(item => item.id === query.group);
  return (
    <header className={styles.toolbar}>
      <h1 className="visually-hidden">{t('runs.pageTitle', { benchmark: benchmark.name })}</h1>
      {level === 'threePanes' ? (
        <Breadcrumbs className={styles.crumbs} crumbs={benchmarkCrumbs(t, benchmark, [{ label: t('benchmarks.runRecords') }], links)} />
      ) : (
        <div className={styles.mobileHead}>
          <BackButton to={returnPath(links.home)}><span>{benchmark.name}</span></BackButton>
          <span className="t-label">{t('benchmarks.runRecords')}</span>
          {nested ? (
            <SmallPill className={styles.filters} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              <SearchIcon />{t('runs.filters')}<ChevronIcon />
            </SmallPill>
          ) : view}
        </div>
      )}
      {show && level !== 'list' && view}
      {show && <SearchField className={styles.search} label={t('runs.search')} clearLabel={t('ui.clearScope', { name: query.q })} value={query.q} onChange={q => onQuery(withSearch(query, q))} />}
      {show && benchmark.scorecard?.filter && (
        <TaskGroupSelect filter={benchmark.scorecard.filter} group={query.group} onChange={group => onQuery({ ...withTask(query, undefined), group })} />
      )}
      {show && query.by === 'task' && (
        <Select
          className={styles.filter} variant="quiet"
          label={t('runs.combinationFilter')}
          value={query.combination ?? EVERY_CHOICE}
          choices={[{ value: EVERY_CHOICE, label: t('runs.everyCombination') }, ...combinations.map(entry => ({ value: combinationKey(entry.model.id, entry.harness.id), label: combinationName(entry.model, entry.harness) }))]}
          onChange={value => onQuery(withFilter(query, { combination: value === EVERY_CHOICE ? undefined : value, outcome: query.outcome }))}
        />
      )}
      {!show && query.q && <ScopeChip name={query.q} to={links.runs({ ...query, q: '' })} />}
      {!show && group && <ScopeChip name={group.name} to={links.runs({ ...query, group: undefined })} />}
      {!show && filtered && <ScopeChip name={combinationName(filtered.model, filtered.harness)} to={links.runs({ ...query, combination: undefined })} />}
      {query.outcome ? <ScopeChip name={t(`runs.filter.${query.outcome}`)} to={links.runs({ ...query, outcome: undefined })} /> : show && (
        <Select
          className={styles.filter} variant="quiet"
          label={t('runs.outcomeFilter')}
          value={EVERY_CHOICE}
          choices={([EVERY_CHOICE, ...OUTCOME_FILTERS] as const).map(filter => ({ value: filter, label: t(`runs.filter.${filter}`) }))}
          onChange={outcome => onQuery(withFilter(query, { combination: query.combination, outcome: outcome === EVERY_CHOICE ? undefined : outcome }))}
        />
      )}
      {recent && (query.by === 'model' || query.task !== recent.task) && (
        <SmallPill onClick={() => onQuery(recent)}>{t('runs.restore', { task: recent.task, count: recent.compared.length })}</SmallPill>
      )}
      {(level === 'threePanes' || (level === 'runs' && query.mode === 'runs')) && <AttemptKey />}
    </header>
  );
}

/** Search and filtering have different recovery actions. A model in the model view remains selected. */
function EmptyResults({ query, onQuery, tasks, published }: {
  query: RunRecordsQuery; onQuery: (query: RunRecordsQuery) => void; tasks?: boolean; published: boolean;
}) {
  const { t } = useTranslation();
  const search = tasks && query.q.trim().length > 0;
  const filters = query.outcome || (query.by === 'task' && query.combination) || (tasks && query.group);
  const clear = () => {
    if (search) {
      onQuery(withSearch(query, ''));
    } else {
      const next = withFilter(query, { combination: query.by === 'model' ? query.combination : undefined, outcome: undefined });
      onQuery(tasks ? { ...next, group: undefined } : next);
    }
  };
  return (
    <>
      <p className="t-bench c-main" role="status">{published
        ? t(tasks ? 'runs.noTasks' : 'runs.noRuns')
        : t(tasks ? 'runs.noPublishedTasks' : 'runs.noPublishedRuns')}</p>
      {published && (search || filters) && <Button variant="line" onClick={clear}>{t(search ? 'runs.clearSearch' : 'runs.clearFilters')}</Button>}
    </>
  );
}

/** The tasks, then the chosen task's runs by combination with the chosen run, or the task's runs compared. */
export function TaskView({ benchmark, query, level, onQuery, onCompare }: {
  benchmark: BenchmarkDetail; query: RunRecordsQuery; level: RunRecordsLevel; onQuery: (query: RunRecordsQuery) => void; onCompare: (query: RunRecordsQuery) => void;
}) {
  // The list keeps showing the last results while a new search or filter loads; a combination's pass rates are its own.
  const q = useDeferredValue(query.q);
  const combination = useDeferredValue(query.combination);
  const outcome = useDeferredValue(query.outcome);
  const busy = q !== query.q || combination !== query.combination || outcome !== query.outcome;
  const taskPages = useTaskPages(benchmark.id, q, combination, outcome, TASK_PAGE_SIZE, query.group);
  const tasks: TaskPage = { items: taskPages.data.pages.flatMap(page => page.items), total: taskPages.data.pages[0].total };
  const taskId = query.task ?? (level === 'threePanes' ? tasks.items[0]?.id : undefined);
  return (
    <>
      {(level === 'threePanes' || level === 'list') && (
        <TaskColumn tasks={tasks} total={benchmark.taskCount} busy={busy} currentTask={taskId} onTask={task => onQuery(withTask(query, task))}
          empty={<EmptyResults tasks query={query} onQuery={onQuery} published={benchmark.taskCount > 0} />}
          loadingMore={taskPages.isFetchingNextPage} failed={taskPages.isFetchNextPageError} onMore={() => void taskPages.fetchNextPage()} />
      )}
      {level !== 'list' && taskId && (
        <Suspense fallback={<Pane><Loading /></Pane>}>
          <TaskArea benchmark={benchmark} taskId={taskId} query={{ ...query, task: taskId }} level={level} onQuery={onQuery} onCompare={onCompare} />
        </Suspense>
      )}
    </>
  );
}

/**
 * The chosen task across the runs and the detail: its head, whose switch between the task's runs and their comparison
 * stays where it is, then its combinations beside the chosen run, or its runs compared across both; on a narrow window,
 * whichever level is open. The filters keep the task's runs to those the API lists for them, and a combination's pass
 * rate is its own.
 */
export function TaskArea({ benchmark, taskId, query, level, onQuery, onCompare }: {
  benchmark: BenchmarkDetail; taskId: string; query: RunRecordsQuery; level: RunRecordsLevel; onQuery: (query: RunRecordsQuery) => void; onCompare: (query: RunRecordsQuery) => void;
}) {
  const { t } = useTranslation();
  const links = useBenchmarkLinks(benchmark.id);
  // The runs in view stay while another filter's load.
  const combination = useDeferredValue(query.combination);
  const outcome = useDeferredValue(query.outcome);
  const busy = combination !== query.combination || outcome !== query.outcome;
  const { task, combinations } = useTaskRuns(benchmark.id, taskId, combination, outcome);
  const visible = combinations.flatMap(entry => entry.runs);
  const runId = query.run ?? (level === 'threePanes' || level === 'detail' ? defaultRunId(visible) : undefined);
  return (
    <div className={styles.taskArea} aria-busy={busy}>
      <div className={clsx(styles.taskHead, query.mode === 'compare' && styles.comparing)}>
        {level === 'detail' && <BackButton onClick={() => onQuery(withRun(query, undefined))}>{t('runs.allRuns')}</BackButton>}
        {level !== 'detail' && <>
          {level === 'runs' ? (
            <BackButton className={styles.taskName} onClick={() => onQuery(withTask(query, undefined))}>
              <span className="visually-hidden">{t('runs.allTasks')} · </span>{task.title}
            </BackButton>
          ) : <span className="t-bench">{task.title}</span>}
          <div className={styles.taskNumbers}>
            <span className={clsx(styles.taskId, 't-mono c-muted')}>{task.id}</span>
            {busy ? <span role="status" className="t-micro c-muted">{t('runs.updating')}</span> : <>
              <AttemptCounts tally={task.tally} matched={outcome ? visible.length : undefined} compact={level === 'runs'} />
              <span className="t-small"><PassRateText rate={task.passRate} compact /></span>
            </>}
          </div>
          <TextLink className={clsx(styles.files, 't-small')} to={links.files(task.id)}>{t('tasks.files')}</TextLink>
        </>}
        <SegmentedControl
          label={t('runs.mode.label')} value={query.mode}
          choices={TASK_MODES.map(mode => ({ value: mode, label: level === 'threePanes' ? t(`runs.mode.${mode}`) : t(`runs.shortMode.${mode}`) }))}
          onChange={mode => onQuery(withMode(query, mode, runId))}
        />
      </div>
      {query.mode === 'compare' ? <TaskComparePane benchmark={benchmark} taskId={taskId} entrants={combinations} query={query} onCompare={onCompare} /> : (
        <>
          {level !== 'detail' && (
            <Pane label={t('runs.runs')} className={styles.attempts}>
              <PaneList>
                {combinations.map(({ model, harness, runs, passRate, tally }) => (
                  <li key={combinationKey(model.id, harness.id)} className={styles.combination}>
                    <p className={styles.comboName}>
                      <CombinationLabel model={model} harness={harness} />
                      <span className="t-small c-muted"><PassRateText rate={passRate} compact /></span>
                    </p>
                    <AttemptCounts tally={tally} matched={outcome ? runs.length : undefined} />
                    <RunChips runs={runs} runId={runId} labelOf={run => t('runs.runOf', { model: model.name, harness: harness.name, attempt: run.attempt })} onRun={run => onQuery(withRun(query, run))} />
                  </li>
                ))}
                {combinations.length === 0 && (
                  <PaneEmpty><EmptyTaskRuns benchmarkId={benchmark.id} taskId={taskId} query={query} onQuery={onQuery} /></PaneEmpty>
                )}
              </PaneList>
            </Pane>
          )}
          {runId && level !== 'runs' && (
            <RunDetailColumn benchmark={benchmark} runId={runId} query={query} back={undefined} onQuery={onQuery} />
          )}
        </>
      )}
    </div>
  );
}

/** A combination may never have attempted this task. Offer a reset only when other runs exist. */
function EmptyTaskRuns({ benchmarkId, taskId, query, onQuery }: {
  benchmarkId: string; taskId: string; query: RunRecordsQuery; onQuery: (query: RunRecordsQuery) => void;
}) {
  const { task } = useTaskRuns(benchmarkId, taskId, undefined, undefined);
  return <EmptyResults query={query} onQuery={onQuery} published={task.tally.runs > 0} />;
}

/** The chosen run in full; on a narrow window it leads back to the runs it was chosen from. */
export function RunDetailColumn({ benchmark, runId, query, back, onQuery }: { benchmark: BenchmarkDetail; runId: string; query: RunRecordsQuery; back: string | undefined; onQuery: (query: RunRecordsQuery) => void }) {
  const { t } = useTranslation();
  const links = useBenchmarkLinks(benchmark.id);
  return (
    <Pane label={t('runs.detailLabel')} className={styles.detail}>
      {back && <BackButton className={styles.detailBack} onClick={() => onQuery(withRun(query, undefined))}>{back}</BackButton>}
      <HuggingFaceBoundary resetKey={runId} context={runId} backTo={links.home} backLabel={t('runs.backToBenchmark', { benchmark: benchmark.name })}>
        <Suspense fallback={<Loading />}>
          <RunDetailPanel benchmarkId={benchmark.id} runId={runId} legend={benchmark.timelineLegend} view={query} onView={view => onQuery(withDetail({ ...query, run: runId }, view))} />
        </Suspense>
      </HuggingFaceBoundary>
    </Pane>
  );
}

/** The chosen task's runs compared across the runs and the detail: its input, the runs to choose from, the comparison. */
export function TaskComparePane({ benchmark, taskId, entrants, query, onCompare }: {
  benchmark: BenchmarkDetail; taskId: string; entrants: CombinationRuns[]; query: RunRecordsQuery; onCompare: (query: RunRecordsQuery) => void;
}) {
  const { t } = useTranslation();
  const intents = intentsOf(query, onCompare);
  const links = useBenchmarkLinks(benchmark.id);
  const useComparison = (runIds: string[]) => useTaskComparison(benchmark.id, taskId, runIds);
  const source: ComparisonSource = {
    useComparison, useTrajectories, runPath: runId => links.runs({ task: taskId, run: runId, group: query.group, combination: query.combination, outcome: query.outcome }),
    usagePath: runId => links.runs({ ...query, task: taskId, run: runId, mode: 'runs', tab: 'usage' }),
  };
  return (
    <Pane label={t('compare.label')} className={styles.compareArea}>
      <HuggingFaceBoundary resetKey={taskId}>
        <Suspense fallback={<Loading />}><PublicTaskInput benchmarkId={benchmark.id} taskId={taskId} /></Suspense>
      </HuggingFaceBoundary>
      <RunComparison entrants={entrants} source={source} view={query} intents={intents} />
    </Pane>
  );
}

/** The task text every run received, as the task publishes it in instruction.md. */
export function PublicTaskInput({ benchmarkId, taskId }: { benchmarkId: string; taskId: string }) {
  const file = useTaskFile(benchmarkId, taskId, INSTRUCTION_PATH);
  if (file.text === undefined) {
    throw new Error(`${taskId}'s ${INSTRUCTION_PATH} is not text`);
  }
  return <TaskInput instruction={file.text} />;
}

/** A chosen run without its combination, as the task view leaves it, opens the model view on the combination that ran it. */
export function RunModelView({ benchmark, query, task, run, level, onQuery }: {
  benchmark: BenchmarkDetail; query: RunRecordsQuery; task: string; run: string; level: RunRecordsLevel; onQuery: (query: RunRecordsQuery) => void;
}) {
  const { combinations } = useTaskRuns(benchmark.id, task, undefined, undefined);
  const holder = combinations.find(combination => combination.runs.some(candidate => candidate.id === run));
  if (!holder) {
    throw new Error(`${run} is not a published run of ${task}`);
  }
  return <ModelView benchmark={benchmark} query={{ ...query, combination: combinationKey(holder.model.id, holder.harness.id) }} level={level} onQuery={onQuery} />;
}

/** The combinations, then the chosen one's runs task by task with the chosen run. */
export function ModelView({ benchmark, query, level, onQuery }: { benchmark: BenchmarkDetail; query: RunRecordsQuery; level: RunRecordsLevel; onQuery: (query: RunRecordsQuery) => void }) {
  const combinations = useCombinations(benchmark.id);
  const keyOf = (entry: Combination) => combinationKey(entry.model.id, entry.harness.id);
  const chosen = query.combination ?? (level === 'threePanes' && combinations[0] ? keyOf(combinations[0]) : undefined);
  const entry = combinations.find(candidate => keyOf(candidate) === chosen);
  if (chosen && !entry) {
    throw new Error(`${benchmark.id} publishes no combination ${chosen}`);
  }
  return (
    <>
      {(level === 'threePanes' || level === 'list') && (
        <CombinationColumn combinations={combinations} current={chosen} onCombination={key => onQuery(withCombination(query, key))} />
      )}
      {level !== 'list' && entry && (
        <Suspense fallback={<Pane><Loading /></Pane>}>
          <CombinationRunsArea benchmark={benchmark} entry={entry} query={query} level={level} onQuery={onQuery} />
        </Suspense>
      )}
    </>
  );
}

/** The chosen combination's runs task by task and, beside them, the chosen run; on a narrow window, whichever level is open. */
export function CombinationRunsArea({ benchmark, entry, query, level, onQuery }: { benchmark: BenchmarkDetail; entry: Combination; query: RunRecordsQuery; level: RunRecordsLevel; onQuery: (query: RunRecordsQuery) => void }) {
  const { t } = useTranslation();
  const { model, harness } = entry;
  // The list keeps showing the last results while a new search or filter loads.
  const q = useDeferredValue(query.q);
  const outcome = useDeferredValue(query.outcome);
  const busy = q !== query.q || outcome !== query.outcome;
  const pages = useCombinationTaskPages(benchmark.id, combinationKey(model.id, harness.id), q, outcome, TASK_PAGE_SIZE, query.group);
  const rows = pages.data.pages.flatMap(page => page.items);
  const total = pages.data.pages[0].total;
  const runId = query.run ?? (level === 'threePanes' ? defaultRunId(rows.flatMap(row => row.runs)) : undefined);
  return (
    <>
      {(level === 'threePanes' || level === 'runs') && (
        <Pane label={t('runs.runs')} busy={busy} className={styles.byModel}>
          <PaneHead className={styles.stacked}>
            {level === 'runs' && <BackButton className={styles.back} onClick={() => onQuery(withCombination(query, undefined))}>{t('runs.combinations')}</BackButton>}
            <span className={styles.comboName}><VendorBadge model={model} /><span className="t-label">{model.name}</span><span className="t-micro c-faint">{harness.name}</span></span>
            <span role="status" className="t-micro c-muted">{busy ? t('runs.updating') : t('runs.matchingTasks', { matches: total, total: benchmark.taskCount })}</span>
          </PaneHead>
          <PaneList>
            {rows.map(({ task, runs }) => (
              <li key={task.id} className={styles.combination}>
                <p className={styles.comboName}>
                  <span className="t-mono c-faint">{task.id}</span><span className="t-small">{task.title}</span>
                  <span className="t-small c-muted"><PassRateText rate={task.passRate} compact /></span>
                </p>
                <AttemptCounts tally={task.tally} matched={outcome ? runs.length : undefined} />
                <RunChips runs={runs} runId={runId} labelOf={run => `${task.id} · ${t('runs.runOf', { model: model.name, harness: harness.name, attempt: run.attempt })}`} onRun={run => onQuery(withRun(withTask(query, task.id), run))} />
              </li>
            ))}
            {rows.length === 0 && <PaneEmpty><EmptyResults tasks query={query} onQuery={onQuery} published={benchmark.taskCount > 0} /></PaneEmpty>}
          </PaneList>
          {rows.length < total && (
            <PaneMore label={pages.isFetchNextPageError ? t('runs.retryPage') : t('runs.loadMore', { shown: rows.length, total })} loading={pages.isFetchingNextPage} onClick={() => void pages.fetchNextPage()} />
          )}
        </Pane>
      )}
      {runId && level !== 'runs' && (
        <RunDetailColumn benchmark={benchmark} runId={runId} query={query} back={level === 'detail' ? combinationName(model, harness) : undefined} onQuery={onQuery} />
      )}
    </>
  );
}
