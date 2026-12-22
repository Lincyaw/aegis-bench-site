import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConstructionBoard, ConstructionEntry, ConstructionTaskProgress } from '../../../api/types';
import { consoleConstructionPhaseValues } from '../../../api/schema';
import { ConstructionHandoff } from '../../../components/construction/ConstructionHandoff';
import { ConstructionPhaseMark } from '../../../components/construction/ConstructionRunPhases';
import { constructionAgo, constructionTime, CONSTRUCTION_MONITOR_TIME_ZONE } from '../../../components/construction/constructionLogEvents';
import { LatestOutput } from './ConstructionOutput';
import { useLocale } from '../../../i18n/localeContext';
import { InfoHint } from '../../../ui/hint';
import styles from './ConstructionBoard.module.css';

type OpenRun = (id: string, detail?: 'trajectory' | 'output', evaluation?: string) => void;
type BoardProps = { board: ConstructionBoard; show: OpenRun };
type CaseRow = { name: string; run?: ConstructionEntry; waiting: number; progress?: ConstructionTaskProgress };
const HOURS = 24;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const MAX_FEED_RUNS = 5;

function activeJobs(board: ConstructionBoard) {
  return board.runs.flatMap(run => run.state === 'ended' || run.outcome ? [] : run.activities.map(activity => ({ ...activity, run })));
}

function LogLinks({ id, show }: { id: string; show: OpenRun }) {
  const { t } = useTranslation();
  return <span className={styles.links}>
    <button type="button" className={styles.link} title={t('console.construction.live.logs')} onClick={() => show(id, 'trajectory')}>{t('console.construction.board.trajectory')}</button>
    <button type="button" className={styles.link} title={t('console.construction.board.logs')} onClick={() => show(id, 'output')}>{t('console.construction.board.output')}</button>
  </span>;
}

function WorkHistory({ board }: { board: ConstructionBoard }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const first = Math.floor(Date.parse(board.observedAt) / HOUR) - HOURS + 1;
  const series = [
    { name: t('console.construction.board.starts'), times: board.runs.map(run => run.startedAt) },
    { name: t('console.construction.board.rounds'), times: board.rounds },
    { name: t('console.construction.board.ends'), times: board.runs.filter(run => run.state === 'ended').map(run => run.updatedAt) },
  ];
  const buckets = Array.from({ length: HOURS }, (_, index) => {
    const hour = first + index;
    const time = new Date(hour * HOUR);
    const counts = series.map(({ times }) => times.filter(value => Math.floor(Date.parse(value) / HOUR) === hour).length);
    return { time, counts, label: [constructionTime(locale, time.getTime()), ...counts.map((n, i) => `${series[i].name} ${n}`)].join(' · ') };
  });
  const max = Math.max(1, ...buckets.map(bucket => bucket.counts.reduce((sum, n) => sum + n, 0)));
  return <section className={styles.history}>
    <div className={styles.stats}><strong>{t('console.construction.board.trend')} · {t('console.construction.monitor.timeZone')}</strong>
      {series.map(({ name }, index) => <span key={name}><i data-series={index} /> {name}</span>)}</div>
    <div className={styles.hours}>{buckets.map(({ time, counts, label }, index) => <div key={time.getTime()} title={label} aria-label={label}>
      <div className={styles.bar}>{counts.map((value, i) => <i key={i} data-series={i} style={{ height: `${value / max * 100}%` }} />)}</div>
      {index % 4 === 0 && <span className="t-micro c-muted">{time.toLocaleString(locale, { hour: '2-digit', hourCycle: 'h23', timeZone: CONSTRUCTION_MONITOR_TIME_ZONE })}</span>}
    </div>)}</div>
  </section>;
}

function CaseList({ rows, show }: { rows: CaseRow[]; show: OpenRun }) {
  const { t } = useTranslation();
  const locale = useLocale();
  return <section>
    <div className={`${styles.caseRow} t-micro c-muted`}>
      <span>{t('console.construction.board.task')}</span>
      <span className={styles.matrix}>{consoleConstructionPhaseValues.map(phase =>
        <span key={phase}>{t(`console.construction.board.phase.${phase}`)}</span>)}</span>
      <span>{t('console.construction.board.round')}</span><span>{t('console.construction.board.taskStatus')}</span>
      <span>{t('console.construction.board.updated')}</span><span>{t('console.construction.board.logs')}</span>
    </div>
    {rows.map(({ name, run, waiting, progress }) => {
      const evaluation = progress?.evaluations[0];
      const latest = progress?.latestEvaluation;
      const milestone = progress && t(`console.construction.board.taskStage.${progress.stage}`);
      const schedule = progress?.execution && [
        progress.phase && t(`console.construction.board.schedule.${progress.phase}`),
        t(`console.construction.board.schedule.${progress.pauseRequested ? 'pausing' : progress.execution}`),
      ].filter(Boolean).join(' · ');
      const stage = schedule ?? milestone;
      const evidence = progress && [
        progress.node,
        progress.remaining !== undefined && t('console.construction.board.schedule.budget', { count: progress.remaining }),
        Boolean(progress.pendingDirections) && t('console.construction.board.schedule.pending', { count: progress.pendingDirections }),
      ].filter(Boolean).join('\n');
      const inProgress = evaluation && t('console.construction.board.evaluationRunning', evaluation);
      if (!run) {
        return <div key={name} className={styles.activity}>{name}<span title={evidence}>{stage ?? inProgress ?? t('console.construction.board.unknown')}
          {schedule && <small>{milestone}</small>}
          {stage && inProgress && <small>{inProgress}</small>}
          {latest && !evaluation && <small>{t('console.construction.board.latestEvaluation', latest)}</small>}</span></div>;
      }
      const ended = run.state === 'ended' || Boolean(run.outcome);
      const outcome = run.outcome && t(`console.construction.live.outcome.${run.outcome}`, { defaultValue: run.outcome });
      const work = ended ? undefined : run.state === 'waiting' ? [run.phase && t(`console.construction.board.phase.${run.phase}`), t('console.construction.live.state.waiting')].filter(Boolean).join(' · ')
        : run.phase === 'draft' && run.round > 0 ? t('console.construction.board.revision')
          : run.phase ? t(`console.construction.monitor.phase.${run.phase}`)
            : run.state ? t(`console.construction.live.state.${run.state}`) : undefined;
      const detail = inProgress ?? (schedule ? undefined : work);
      const otherWaiting = waiting - Number(run.state === 'waiting');
      const evaluationTime = evaluation?.startedAt ?? latest?.endedAt;
      const updatedAt = evaluationTime && Date.parse(evaluationTime) > Date.parse(run.updatedAt) ? evaluationTime : run.updatedAt;
      return <div key={name} className={styles.caseRow}>
        <button type="button" className={styles.name} onClick={() => show(run.id)}>{name}</button>
        <span className={styles.matrix}>{ended
          ? <span className={`${styles.matrixSummary} t-micro c-muted`}>{t('console.construction.board.lastConstructionEnded')}{outcome && ` · ${outcome}`}</span>
          : consoleConstructionPhaseValues.map(phase => (
            <span key={phase} className={styles.phase}>
              <span className={styles.phaseLabel}>{t(`console.construction.board.phase.${phase}`)}</span>
              <ConstructionPhaseMark run={run} phase={phase} />
            </span>
          ))}</span>
        <span><span className={styles.roundLabel}>{t('console.construction.board.round')} </span>{run.round + 1}</span>
        <span title={evidence}>{stage ?? detail ?? t('console.construction.board.unknown')}{schedule && <small>{milestone}</small>}{stage && detail && <small>{detail}</small>}
          {!ended && run.activities.length > 0 && <small>{run.activities.map(activity => t(`console.construction.live.activity.${activity.name}`, { defaultValue: activity.name })).join(' · ')}</small>}
          {latest && !evaluation && <small>{t('console.construction.board.latestEvaluation', latest)}</small>}
          {run.preflights > 0 && <small>{t('console.construction.board.preflight')} {run.preflights}</small>}
          {otherWaiting > 0 && <small className={styles.warning}>{t('console.construction.board.waitingRuns')} {otherWaiting}</small>}</span>
        <time dateTime={updatedAt} className="t-micro c-muted">{constructionTime(locale, updatedAt)}</time>
        <LogLinks id={run.id} show={show} />
      </div>;
    })}
  </section>;
}

export function ConstructionOverview({ board, show, benchmarkId, view }: BoardProps & { benchmarkId: string; view: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const attention = useRef<HTMLHeadingElement>(null);
  const ordered = board.runs.toSorted((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const byStart = board.runs.toSorted((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const progressByTask = new Map(board.taskProgress?.map(progress => [progress.taskId, progress]));
  const tasks = board.tasks.map(name => {
    const progress = progressByTask.get(name);
    const history = byStart.filter(run => run.taskId === name && (!progress?.construction || run.id === progress.construction));
    const running = history.find(run => run.state === 'running') ?? history.find(run => !run.state && !run.outcome && run.activities.some(activity => activity.worker));
    const waiting = history.filter(run => run.state === 'waiting');
    if (progress?.execution) {
      const run = history[0];
      const blocked = progress.execution === 'waiting' || progress.execution === 'intervention' || progress.execution === 'unavailable' || run?.state === 'waiting';
      return { name, run, active: progress.execution === 'running', waiting: Number(blocked),
        issue: blocked ? run : undefined, progress, accepted: progress.stage === 'accepted' };
    }
    return { name, run: running ?? history[0], active: Boolean(running || progress?.evaluations.length), waiting: waiting.length,
      issue: waiting[0], progress, accepted: progress ? progress.stage === 'accepted' : history.some(run => run.outcome === 'accepted') };
  }).sort((a, b) => Number(b.active) - Number(a.active)
    || (b.run?.updatedAt ?? '').localeCompare(a.run?.updatedAt ?? ''));
  const active = tasks.filter(row => row.active);
  const waiting = tasks.filter(row => row.waiting > 0);
  const jobs = activeJobs(board);
  const drafts = ordered.filter(run => !run.taskId && run.state === 'running');
  const feed = ordered.filter(run => run.state === 'running').slice(0, MAX_FEED_RUNS);
  return <>
    <div className={styles.stats}>
      <span>{t('console.construction.board.registered')} <b>{t('console.construction.board.tasksCount', { count: tasks.length })}</b></span>
      <span>{t('console.construction.board.active')} <b>{t('console.construction.board.tasksCount', { count: active.length })}</b></span>
      <button type="button" className={styles.alertLink} disabled={!waiting.length} onClick={() => {
        attention.current?.focus({ preventScroll: true });
        attention.current?.scrollIntoView({ block: 'start' });
      }}>{t('console.construction.board.waiting')} <b>{t('console.construction.board.tasksCount', { count: waiting.length })}</b></button>
      <span>{t('console.construction.board.accepted')} <b>{t('console.construction.board.tasksCount', { count: tasks.filter(row => row.accepted).length })}</b></span>
    </div>
    {waiting.length > 0 && <section className={styles.attention}>
      <h2 className="t-label" ref={attention} tabIndex={-1}>{t('console.construction.board.attention')}</h2>
      {waiting.map(({ name, issue, progress }) => <div className={styles.pendingRow} key={name}>
        <div>
          {issue ? <button type="button" className={styles.link} onClick={() => show(issue.id)}>{name}</button> : name}
          {issue && <time className="t-micro c-muted" dateTime={issue.updatedAt}>{t('console.construction.board.waitingSince', {
            duration: constructionAgo(locale, Date.parse(issue.updatedAt), Date.parse(board.observedAt)),
          })}</time>}
        </div>
        <ConstructionHandoff task={name} entry={issue} progress={progress} />
        {issue && <LogLinks id={issue.id} show={show} />}
      </div>)}
    </section>}
    {view === 'overview' ? <>
      <div className={styles.stats}>
        <h2 className="t-label">{t('console.construction.board.activity')}</h2>
        <span>{t('console.construction.board.workCount', { count: jobs.length })}</span>
        <span>{t('console.construction.board.workerCount', { count: new Set(jobs.flatMap(job => job.worker ? [job.worker] : [])).size })}</span>
        <InfoHint label={t('ui.about', { subject: t('console.construction.board.activity') })}>{t('console.construction.board.workScope')}</InfoHint>
      </div>
      <WorkHistory board={board} />
      <h2 className="t-label">{t('console.construction.board.active')}</h2>
      {active.length ? <CaseList rows={active.map(row => ({ ...row, waiting: 0 }))} show={show} />
        : <span className="t-small c-muted">{t('console.construction.board.noWork')}</span>}
      <LatestOutput benchmarkId={benchmarkId} runs={feed} show={show} />
    </> : <CaseList rows={tasks} show={show} />}
    {drafts.length > 0 && <><h2 className="t-label">{t('console.construction.board.pending')}</h2>
      <CaseList rows={drafts.map(run => ({ name: run.id, run, waiting: 0 }))} show={show} /></>}
  </>;
}

export function WorkerList({ board, show }: BoardProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const jobsInProgress = activeJobs(board);
  const busy = new Set(jobsInProgress.flatMap(job => job.worker ? [job.worker] : []));
  const identities = new Set([...busy, ...board.workers.map(worker => worker.identity)]);
  const rows = jobsInProgress.some(job => !job.worker) ? [...identities, undefined] : [...identities];
  const observed = Date.parse(board.observedAt);
  return <>
    <div className={styles.stats}><strong>{t('console.construction.board.observed')} {identities.size}</strong>
      <span>{t('console.construction.board.busy')} {t('console.construction.board.workerCount', { count: busy.size })}</span>
      <span>{t('console.construction.board.workCount', { count: jobsInProgress.length })}</span>
      <InfoHint label={t('ui.about', { subject: t('console.construction.board.activity') })}>{t('console.construction.board.workScope')}</InfoHint>
    </div>
    <section>
      <div className={`${styles.worker} t-micro c-muted`}>
        <span>{t('console.construction.board.worker')}</span><span>{t('console.construction.board.queue')}</span>
        <span>{t('console.construction.board.work')}</span><span>{t('console.construction.board.heartbeat')}</span>
        <span>{t('console.construction.board.logs')}</span>
      </div>
      {rows.map(identity => {
        const polls = board.workers.filter(worker => worker.identity === identity);
        const jobs = jobsInProgress.filter(activity => (activity.worker || undefined) === identity);
        return <div key={identity ?? ''} className={styles.worker}>
          <span>{identity ?? t('console.construction.board.unassigned')}</span>
          <span>{polls.map(poll => <span key={poll.queue}>{poll.queue}
            <small className="c-muted">{t('console.construction.board.poll')}{' '}
              <time dateTime={poll.lastPollAt} title={constructionTime(locale, poll.lastPollAt)}>{constructionAgo(locale, Date.parse(poll.lastPollAt), observed)}</time>
            </small>
          </span>)}</span>
          {jobs.length === 0 ? <span className="c-muted">{t('console.construction.board.quiet')}</span> : jobs.map(({ run, name, lastHeartbeatAt, workflow, evaluation }, index) =>
            <div key={index} className={styles.job}>
              <button className={styles.name} type="button" title={workflow} onClick={() => show(run.id)}>{run.taskId ?? run.id}
                <small>{t(`console.construction.live.activity.${name}`, { defaultValue: name })} · {t('console.construction.live.round', { round: run.round + 1 })}</small>
              </button>
              <span className="t-micro c-muted"><span className={styles.roundLabel}>{t('console.construction.board.heartbeat')} </span>
                {lastHeartbeatAt ? <time dateTime={lastHeartbeatAt}>{constructionTime(locale, lastHeartbeatAt)}
                  <small>{constructionAgo(locale, Date.parse(lastHeartbeatAt), observed)}</small>
                </time> : t('console.construction.board.unknown')}
              </span>
              {evaluation ? <button type="button" className={styles.link} onClick={() => show(run.id, 'output', evaluation)}>
                {t('console.construction.board.jobLogs', { job: evaluation })}
              </button> : <span><small className="c-muted">{t('console.construction.board.allJobs')}</small><LogLinks id={run.id} show={show} /></span>}
            </div>)}
        </div>;
      })}
    </section>
  </>;
}
