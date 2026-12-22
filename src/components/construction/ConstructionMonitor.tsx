import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConstructionLiveRun, ConstructionRecentAgent } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { constructionEvidenceKey, type ConstructionEvidence, type ConstructionSideDetail } from '../../routes/consoleTasks';
import { ClampedText } from '../../ui/clamp';
import { SmallPill } from '../../ui/controls';
import { useDetailLayout } from '../../ui/detailLayout';
import { DropdownDetail } from '../../ui/split';
import { CONSTRUCTION_MONITOR_TIME_ZONE, constructionLogOperations, constructionOutputSnippet, constructionToolFailed } from './constructionLogEvents';
import { ConstructionRunPhases } from './ConstructionRunPhases';
import styles from './ConstructionMonitor.module.css';

const RECENT_ROWS = 5;
type AgentOperation = ReturnType<typeof constructionLogOperations>[number];
type Attempt = ConstructionLiveRun['attempts'][number];

type MonitorActivity = { time: string | undefined } & (
  | { kind: 'agent'; evidence: Extract<ConstructionEvidence, { kind: 'agent' }>; operation: AgentOperation }
  | { kind: 'checks'; evidence: Extract<ConstructionEvidence, { kind: 'checks' }>; attempt: Attempt | undefined }
);

function monitorActivities(run: ConstructionLiveRun, preview: ConstructionRecentAgent | undefined): MonitorActivity[] {
  const operations = constructionLogOperations(preview?.events ?? []);
  const matched = new Set(operations.flatMap(({ call }) => call ? [call.index] : []));
  const events: MonitorActivity[] = preview ? operations
    .filter(({ event }) => !matched.has(event.index))
    .map<MonitorActivity>(operation => ({
      kind: 'agent', operation, time: operation.event.time,
      evidence: { kind: 'agent', attemptId: preview.attemptId, index: operation.event.index, invocation: operation.call?.index },
    })).reverse() : [];
  const latestCheck = run.attempts.filter(attempt => attempt.round === run.round && Boolean(attempt.endedAt))
    .toSorted((a, b) => (b.endedAt ?? '').localeCompare(a.endedAt ?? ''));
  const attempt = run.state === 'waiting' ? latestCheck.find(check => check.failure === 'infrastructure'
    && check.check && run.waitingChecks.includes(check.check)) : latestCheck[0];
  if (run.state === 'waiting' || attempt) {
    events.push({ kind: 'checks', evidence: { kind: 'checks', round: run.round }, attempt, time: attempt?.endedAt });
  }
  const ordered = events.sort((a, b) => {
    if (run.state === 'waiting' && a.kind !== b.kind) {
      return a.kind === 'checks' ? -1 : 1;
    }
    return (b.time ?? '').localeCompare(a.time ?? '');
  });
  const meaningful = ordered.filter(activity => {
    if (activity.kind === 'checks') {
      return true;
    }
    const { event, tool } = activity.operation;
    return event.kind !== 'toolResult' || tool !== 'exec' || constructionToolFailed(event)
      || Boolean(constructionOutputSnippet(event));
  });
  const selected = [...meaningful, ...ordered.filter(activity => !meaningful.includes(activity))].slice(0, RECENT_ROWS);
  return ordered.filter(activity => selected.includes(activity));
}

export function ConstructionMonitor({ run, runPicker, recent, recentLoading, stale, selection, detail, onSelect }: {
  run: ConstructionLiveRun; runPicker: ReactNode; stale: boolean;
  recent?: ConstructionRecentAgent; recentLoading: boolean;
  selection?: ConstructionSideDetail; detail: ReactNode; onSelect: (selection?: ConstructionSideDetail) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const layout = useDetailLayout();
  const activities = monitorActivities(run, recent);
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: CONSTRUCTION_MONITOR_TIME_ZONE });
  const environment = run.attempts.find(attempt => attempt.round === run.round)?.environment;
  const meta = [t('console.construction.live.round', { round: run.round + 1 }), run.id,
    environment === 'nexus' ? 'Nexus' : environment].filter(Boolean).join(' · ');
  const trajectory = selection === 'trajectory';
  const selectedKey = typeof selection === 'object' ? constructionEvidenceKey(selection) : undefined;
  const orphan = selectedKey !== undefined && !activities.some(activity => constructionEvidenceKey(activity.evidence) === selectedKey);

  return (
    <section className={styles.monitor} aria-label={t('console.construction.monitor.title')}>
      <header className={styles.header}>
        <div className={styles.toolbar}>
          <h2 className="t-label">{t('console.construction.monitor.title')}</h2>
          {runPicker}
        </div>
        <div className={styles.toolbar}>
          <span className="t-mono c-muted" title={run.workflowId}>{meta}</span>
          {(run.agentAttempts.length > 0 || trajectory) && <SmallPill aria-expanded={trajectory}
            onClick={() => onSelect(trajectory ? undefined : 'trajectory')}>
            {t('console.construction.live.logs')}
          </SmallPill>}
        </div>
        <DropdownDetail open={trajectory || selection === 'output'}>{detail}</DropdownDetail>
      </header>
      <ConstructionRunPhases run={run} />
      {stale && <p className="t-small c-muted" role="status">{t('console.construction.live.logUnavailable')}</p>}
      {activities.length > 0 ? <>
        <span className="t-micro c-muted">{t('console.construction.monitor.timeZone')}</span>
        <ul className={styles.activityList} aria-label={t('console.construction.monitor.recent')}>
          {activities.map(activity => {
            const key = constructionEvidenceKey(activity.evidence);
            const open = selectedKey === key;
            return <li key={key}>
              <MonitorActivityRow activity={activity} run={run} time={time} open={open}
                onToggle={() => onSelect(open ? undefined : activity.evidence)} />
              <DropdownDetail open={open}>{detail}</DropdownDetail>
            </li>;
          })}
        </ul>
      </> : <p className="t-small c-muted">{t(recentLoading ? 'console.construction.live.logLoading' : 'console.construction.monitor.noEvents')}</p>}
      {orphan && !recentLoading && layout === 'dropdown' && <div className={styles.outsideEvidence}>
        <SmallPill aria-expanded onClick={() => onSelect()}>{t('console.construction.monitor.hideEvidence')}</SmallPill>
        <DropdownDetail open>{detail}</DropdownDetail>
      </div>}
    </section>
  );
}

function MonitorActivityRow({ activity, run, time, open, onToggle }: {
  activity: MonitorActivity; run: ConstructionLiveRun; time: Intl.DateTimeFormat; open: boolean; onToggle: () => void;
}) {
  const { t } = useTranslation();
  let action: string;
  let result: string;
  let warning: boolean;
  if (activity.kind === 'agent') {
    const { event, call, tool } = activity.operation;
    action = event.kind === 'message' ? t('console.construction.monitor.agentMessage')
      : event.kind === 'toolResult' && !call ? t('console.construction.live.event.toolResult') : tool;
    warning = constructionToolFailed(event);
    const exit = typeof event.details?.exitCode === 'number'
      ? t('console.construction.monitor.exitCode', { code: event.details.exitCode }) : undefined;
    const duration = typeof event.details?.durationMs === 'number'
      ? t('console.construction.monitor.duration', { seconds: event.details.durationMs / 1000 }) : undefined;
    const outcome = event.kind === 'message' ? event.text : constructionOutputSnippet(event)
      ?? (event.kind === 'toolResult' ? t('console.construction.monitor.returned')
        : warning ? t('console.construction.live.state.failed') : undefined);
    result = [exit, duration, outcome].filter(Boolean).join(' · ');
  } else {
    const check = activity.attempt?.check;
    action = check ? t(`console.construction.monitor.check.${check}`, { defaultValue: check })
      : run.phase ? t(`console.construction.monitor.phase.${run.phase}`) : t('console.construction.live.checks');
    warning = run.state === 'waiting' || Boolean(activity.attempt?.failure);
    const failure = activity.attempt?.failure;
    result = [
      failure ? t(`console.construction.monitor.failure.${failure}`, { defaultValue: failure }) : undefined,
      run.state === 'waiting' ? t('console.construction.monitor.waiting')
        : !failure ? t('console.construction.monitor.checkReturned') : undefined,
    ].filter(Boolean).join(' · ');
  }
  return <div className={styles.activity} data-warning={warning ? '' : undefined} data-selected={open ? '' : undefined}>
    <span className="t-mono c-muted">{activity.time && <time dateTime={activity.time}>{time.format(new Date(activity.time))}</time>}</span>
    <ClampedText key={`action:${action}`}>{action}</ClampedText>
    <ClampedText key={`result:${result}`}>{result}</ClampedText>
    <SmallPill className={styles.evidenceAction} aria-expanded={open} onClick={onToggle}>
      {t(open ? 'console.construction.monitor.hideEvidence' : 'console.construction.monitor.showEvidence')}
    </SmallPill>
  </div>;
}
