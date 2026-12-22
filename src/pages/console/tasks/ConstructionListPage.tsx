import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useConstructionLogEvent, useConstructionRuns, useConstructions, useRecentConstructionAgentLog, useTaskConstructionLive } from '../../../api/consoleClient';
import type { ConstructionBoard, ConstructionLiveRun } from '../../../api/types';
import { ConstructionHandoff } from '../../../components/construction/ConstructionHandoff';
import { constructionTime } from '../../../components/construction/constructionLogEvents';
import { ConstructionMonitor } from '../../../components/construction/ConstructionMonitor';
import { ConstructionMonitorEvidence } from '../../../components/construction/ConstructionMonitorEvidence';
import { ConstructionRunContext } from '../../../components/construction/ConstructionRunPhases';
import { ConstructionSync } from '../../../components/construction/ConstructionSync';
import { ConstructionTable } from '../../../components/construction/ConstructionTable';
import { ConstructionOutputPane, LatestOutput } from './ConstructionOutput';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { formatSpan } from '../../../components/trajectory/trace';
import { useLocale } from '../../../i18n/localeContext';
import { pathWithSearch } from '../../../routes/address';
import { benchmarkSectionPath, consoleBenchmarkPath } from '../../../routes/console';
import { CONSTRUCTION_RUN_PARAM, constructionDetailRound, constructionSideSearch, parseConstructionSideDetail, type ConstructionSideDetail } from '../../../routes/consoleTasks';
import { Select, TextLink } from '../../../ui/controls';
import { Tab, TabRow } from '../../../ui/navigation';
import { DetailSplit } from '../../../ui/split';
import { ConstructionRunTrajectory } from './ConstructionRunTrajectory';
import { ConstructionOverview, WorkerList } from './ConstructionOverview';
import styles from './ConstructionBoard.module.css';
import listStyles from './TaskListPage.module.css';

const views = ['overview', 'cases', 'workers', 'archive'] as const;
type OpenRun = (id: string, detail?: ConstructionSideDetail, evaluation?: string) => void;

export function ConstructionListPage() {
  const { t } = useTranslation();
  const { benchmarkId = '' } = useParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const { monitored: monitor, snapshotAt, data, isError, isPaused, isFetching, refetch } = useConstructionRuns(benchmarkId);
  const disconnected = isError || isPaused;
  const { items, included } = useConstructions(benchmarkId);
  const [params, setParams] = useSearchParams();
  const view = monitor ? views.find(key => key === params.get('view')) ?? 'overview' : 'archive';
  const selected = monitor ? params.get(CONSTRUCTION_RUN_PARAM) : null;
  const show: OpenRun = (id, detail, evaluation) => {
    const next = constructionSideSearch(params, id, detail);
    if (evaluation) {
      next.set('evaluation', evaluation);
    }
    setParams(next, { preventScrollReset: Boolean(selected) });
  };
  const title = t('console.construction.title');
  const task = data?.runs.find(run => run.id === selected)?.taskId;
  const archiveLead = t('console.construction.listLead', { count: items.length, included });
  const crumbs = [{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }];
  if (!monitor) {
    return <div className={listStyles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader crumbs={[...crumbs, { label: title }]} title={title} lead={archiveLead} />
      <ConstructionTable benchmarkId={benchmarkId} rows={items} />
    </div>;
  }
  if (selected) {
    crumbs.push({ label: title, to: pathWithSearch(benchmarkSectionPath(benchmarkId, 'construction'), new URLSearchParams({ view })) });
  }
  return <div className={styles.page} data-half={benchmark.stage.half}>
    <ConsoleHeader crumbs={crumbs} title={task ?? selected ?? title}
      actions={!selected && view !== 'archive' && <ConstructionSync snapshotAt={snapshotAt} timestamp={data ? Date.parse(data.observedAt) : 0}
        disconnected={disconnected} refreshing={isFetching} onRetry={() => void refetch()} />}
      lead={view === 'archive' && !selected ? archiveLead : undefined} />
    <TabRow current={view} role="tablist">
      {views.map(key => <Tab key={key} id={key} current={view}
        onSelect={() => setParams({ view: key })}>{t(`console.construction.board.${key}`)}</Tab>)}
    </TabRow>
    {selected && data ? <RunDetails key={selected} benchmarkId={benchmarkId} selected={selected} board={data} snapshotAt={snapshotAt} show={show} />
      : view === 'archive' ? <ConstructionTable benchmarkId={benchmarkId} rows={items} />
        : !data ? <p role="status">{t(disconnected ? 'console.construction.live.unavailable' : 'console.construction.live.loading')}{' '}
          {disconnected && <TextLink onClick={() => setParams({ view: 'archive' })}>{t('console.construction.board.archiveOpen')}</TextLink>}
        </p>
          : view === 'workers' ? <WorkerList board={data} show={show} />
            : <ConstructionOverview benchmarkId={benchmarkId} board={data} view={view} show={show} />}
  </div>;
}

function RunDetails({ benchmarkId, selected, board, snapshotAt, show }: {
  benchmarkId: string; selected: string; board: ConstructionBoard; snapshotAt?: string; show: OpenRun;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [params] = useSearchParams();
  const selection = parseConstructionSideDetail(params);
  const entry = board.runs.find(row => row.id === selected);
  const task = entry?.taskId ?? selected;
  const live = useTaskConstructionLive(benchmarkId, task, selected);
  const run = live.data?.construction;
  const attempts = run?.agentAttempts.toSorted((a, b) => b.startedAt.localeCompare(a.startedAt));
  const latest = attempts?.find(attempt => attempt.active) ?? attempts?.[0];
  const recent = useRecentConstructionAgentLog(run && latest
    ? { benchmarkId, taskId: task, constructionId: run.id, attemptId: latest.id } : undefined);
  const disconnected = live.isError || live.isPaused;
  const connection = <ConstructionSync snapshotAt={snapshotAt} timestamp={live.dataUpdatedAt} disconnected={disconnected}
    refreshing={live.isFetching} onRetry={() => void live.refetch()} />;
  if (!run) {
    return <>{connection}<p role="status">{t(disconnected ? 'console.construction.live.unavailable'
      : live.isLoading ? 'console.construction.live.loading' : 'console.construction.empty')}</p></>;
  }
  const source = {
    useEvent: (attemptId: string, index: number | undefined) =>
      useConstructionLogEvent({ benchmarkId, taskId: task, constructionId: run.id, attemptId }, index),
  };
  const history = board.runs.filter(row => row.taskId === task || row.id === selected);
  const logs = selection === 'trajectory' || selection === 'output';
  const evaluation = params.get('evaluation') ?? undefined;
  const detail = logs || typeof selection === 'object' ? <div className={styles.reader}>
    <ConstructionRunContext task={task} run={run} round={constructionDetailRound(run, params, selection)} />
    {typeof selection === 'object' ? <ConstructionMonitorEvidence evidence={selection} run={run} recent={recent.data} source={source} /> : <>
      <TabRow current={selection} role="tablist">
        <Tab id="trajectory" current={selection} onSelect={() => selection !== 'trajectory' && show(selected, 'trajectory')}>{t('console.construction.live.logs')}</Tab>
        <Tab id="output" current={selection} onSelect={() => show(selected, 'output', evaluation)}>{t('console.construction.board.logs')}</Tab>
      </TabRow>
      {selection === 'trajectory' ? <ConstructionRunTrajectory benchmarkId={benchmarkId} taskId={task} run={run} />
        : <ConstructionOutputPane key={evaluation} benchmarkId={benchmarkId} taskId={task} run={run} evaluation={evaluation} onAll={() => show(selected, 'output')} />}
    </>}
  </div> : undefined;
  return <DetailSplit fill title={logs ? t(selection === 'output' ? 'console.construction.board.logs' : 'console.construction.live.logs') : t('console.construction.monitor.evidence')}
    detail={detail} onClose={() => show(selected)} list={<div className={styles.page}>
      {connection}
      {history.length > 1 && <Select className={styles.picker} label={t('console.construction.board.history')} value={run.id}
        choices={history.map(row => ({ value: row.id, label: [constructionTime(locale, row.startedAt), row.id,
          row.outcome ? t(`console.construction.live.outcome.${row.outcome}`, { defaultValue: row.outcome })
            : row.state && t(`console.construction.live.state.${row.state}`)].filter(Boolean).join(' · ') }))}
        onChange={id => show(id, logs ? selection : undefined)} />}
      {run.state === 'waiting' && <ConstructionHandoff task={task} entry={run} />}
      <RunActivities run={run} observed={snapshotAt ? Date.parse(snapshotAt) : live.dataUpdatedAt} preflights={entry?.preflights} show={show} />
      <ConstructionMonitor run={run} runPicker={<button type="button" className={styles.link}
        aria-expanded={selection === 'output'} onClick={() => selection === 'output' ? show(selected) : show(selected, 'output', evaluation)}>{t('console.construction.board.logs')}</button>} recent={recent.data}
        recentLoading={recent.isLoading} stale={recent.isError} selection={selection} detail={detail}
        onSelect={next => show(selected, next)} />
      {!detail && entry && <LatestOutput benchmarkId={benchmarkId} runs={[entry]} show={show} />}
    </div>} />;
}

function RunActivities({ run, observed, preflights, show }: { run: ConstructionLiveRun; observed: number; preflights?: number; show: OpenRun }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const until = run.endedAt ? Date.parse(run.endedAt) : run.state === 'ended' ? undefined : observed;
  return <section>
    <div className={styles.stats}>
      <strong>{run.outcome ? t(`console.construction.live.outcome.${run.outcome}`, { defaultValue: run.outcome })
        : t(`console.construction.live.state.${run.state}`)}</strong>
      <span>{t('console.construction.board.started')} <time dateTime={run.startedAt}>{constructionTime(locale, run.startedAt)}</time></span>
      {until !== undefined && until >= Date.parse(run.startedAt) && <span>{t('runs.metrics.duration')} {formatSpan(until - Date.parse(run.startedAt))}</span>}
      {Boolean(preflights) && <span>{t('console.construction.board.preflight')} {preflights}</span>}
    </div>
    {run.activities.map((activity, index) => <div className={styles.activity} key={index}>
      <span title={activity.workflow}>{t(`console.construction.live.activity.${activity.name}`, { defaultValue: activity.name })} · {t(`console.construction.live.activityState.${activity.state}`, { defaultValue: activity.state })} {activity.evaluation &&
        <button type="button" className={styles.link} onClick={() => show(run.id, 'output', activity.evaluation)}>
          {t('console.construction.board.jobLogs', { job: activity.evaluation })}
        </button>}</span>
      <span>{t('console.construction.board.worker')} · {activity.worker ?? t('console.construction.board.unassigned')}</span>
      <span>{t('console.construction.board.heartbeat')}{' '}{activity.lastHeartbeatAt
        ? <time dateTime={activity.lastHeartbeatAt}>{constructionTime(locale, activity.lastHeartbeatAt)}</time>
        : t('console.construction.board.unknown')}</span>
    </div>)}
  </section>;
}
