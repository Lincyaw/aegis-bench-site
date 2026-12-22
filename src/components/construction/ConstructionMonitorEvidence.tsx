import { useTranslation } from 'react-i18next';
import type { ConstructionLiveRun, ConstructionLogEvent, ConstructionRecentAgent } from '../../api/types';
import type { ConstructionEvidence } from '../../routes/consoleTasks';
import { ConstructionEventEvidence } from './ConstructionAgentLog';
import { ConstructionLiveChecks } from './LiveConstruction';
import styles from './ConstructionMonitor.module.css';

export interface ConstructionMonitorSource {
  useEvent: (attemptId: string, index: number | undefined) => { data?: ConstructionLogEvent | null; isError: boolean; isLoading: boolean };
}

export function ConstructionMonitorEvidence({ evidence, run, recent, source }: {
  evidence: ConstructionEvidence; run: ConstructionLiveRun; recent?: ConstructionRecentAgent; source: ConstructionMonitorSource;
}) {
  if (evidence.kind === 'checks') {
    return <ConstructionLiveChecks activities={[]} attempts={run.attempts.filter(attempt => attempt.round === evidence.round)}
      waitingChecks={evidence.round === run.round ? run.waitingChecks : []} />;
  }
  return <ConstructionAgentEvidence evidence={evidence} recent={recent?.attemptId === evidence.attemptId ? recent : undefined} source={source} />;
}

function ConstructionAgentEvidence({ evidence, recent, source }: {
  evidence: Extract<ConstructionEvidence, { kind: 'agent' }>; recent?: ConstructionRecentAgent; source: ConstructionMonitorSource;
}) {
  const { t } = useTranslation();
  const complete = source.useEvent(evidence.attemptId, evidence.index);
  const invocation = source.useEvent(evidence.attemptId, evidence.invocation);
  const event = complete.data ?? recent?.events.find(entry => entry.index === evidence.index);
  const call = invocation.data ?? recent?.events.find(entry => entry.index === evidence.invocation);
  return <div className={styles.evidence}>
    {complete.isError || invocation.isError ? <p className="t-small c-muted" role="status">{t('console.construction.live.logUnavailable')}</p>
      : !event && <p className="t-small c-muted" role="status">{t(complete.isLoading ? 'console.construction.live.logLoading' : 'console.construction.live.noEvents')}</p>}
    {call && <section aria-label={t('console.construction.live.event.toolCall')}>
      <h3 className="t-label">{t('console.construction.live.event.toolCall')}</h3>
      <ConstructionEventEvidence event={call} />
    </section>}
    {event && <section aria-label={t(`console.construction.live.event.${event.kind}`)}>
      <h3 className="t-label">{t(`console.construction.live.event.${event.kind}`)}</h3>
      <ConstructionEventEvidence event={event} />
    </section>}
  </div>;
}
