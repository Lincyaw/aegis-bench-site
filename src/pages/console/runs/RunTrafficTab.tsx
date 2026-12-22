import { useTranslation } from 'react-i18next';
import { useConsoleGradingEvidence } from '../../../api/consoleClient';
import type { ConsoleRunDetail, GradingCheck, GradingEvidence } from '../../../api/types';
import { FailureTab, GradingTab } from '../../../components/run/RunDetail';
import { TrafficExplorer, type TrafficSelection } from '../../../components/traffic/TrafficExplorer';
import { VerdictMark } from '../../../components/traffic/TrafficMarks';
import { useLocale } from '../../../i18n/localeContext';
import { groupedNumber } from '../../../i18n/locales';
import type { ConsoleRunView } from '../../../routes/consoleRuns';
import { SegmentedControl, TextLink } from '../../../ui/controls';
import styles from './RunTrafficTab.module.css';

function CheckEvidence({ evidence, check, onInput }: {
  evidence: GradingEvidence; check: GradingCheck; onInput: (group: string, request: number) => void;
}) {
  const { t } = useTranslation();
  if (check.passed) {
    return <p className="t-small c-ok">{t('runs.outcome.passed')}</p>;
  }
  const groups = evidence.groups.filter(group => group.checks.includes(check.id));
  return (
    <div className={styles.evidence}>
      {evidence.deployment.length > 0 && (
        <section>
          <h3 className="t-label">{t('console.run.evidence.deployment')}</h3>
          {evidence.deployment.map((failure, index) => (
            <p className="t-mono" key={index}>{failure.service} · {failure.stage} · {failure.step}{failure.status && ` · HTTP ${failure.status}`}</p>
          ))}
        </section>
      )}
      {check.id === evidence.consequenceCheck && evidence.consequences.length > 0 && (
        <section>
          <h3 className="t-label">{t('console.run.evidence.consequences')}</h3>
          <p className="t-mono">{evidence.consequences.join(' · ')}</p>
        </section>
      )}
      {groups.map(group => (
        <section key={group.id}>
          <h3 className="t-label">
            {group.id !== check.id && `${group.name} · `}
            {t('console.run.evidence.failed', { count: group.inputs.length })}
          </h3>
          <ol className={styles.failures}>
            {group.inputs.map((input, index) => (
              <li key={index}>
                <TextLink className="t-mono" onClick={() => onInput(group.id, index)}>
                  <span>{input.dedicated && t('console.run.evidence.dedicated')}{input.request}</span>
                </TextLink>
                {input.submission.status && <span className="t-micro c-muted">HTTP {input.submission.status}</span>}
                {input.submission.recorded === false && <span className="t-small c-muted">{t('traffic.explorer.noResponse')}</span>}
                {input.failedChecks.length > 0 && <p className="t-mono c-bad">{input.failedChecks.join(' · ')}</p>}
                {input.causes.length > 0 && <p className="t-micro c-muted">{input.causes.join(' · ')}</p>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** Both modes of the Console's grading tab keep the same class and run context. */
export function RunTrafficTab({ run, view, onView, filePath, constructionPath }: {
  run: ConsoleRunDetail; view: ConsoleRunView; onView: (view: Partial<ConsoleRunView>) => void;
  filePath: (path: string) => string; constructionPath: (group: string) => string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const evidence = useConsoleGradingEvidence(run.hasGradingEvidence ? run.id : undefined);
  if (view.tab === 'failure' && run.failure && evidence) {
    const failedChecks = run.failure.failedChecks.map(check => {
      const count = evidence.groups.filter(group => group.checks.includes(check.id)).reduce((n, group) => n + group.inputs.length, 0);
      const detail = [
        check.detail,
        evidence.deployment.length > 0 && t('console.run.evidence.deployment'),
        count > 0 && t('console.run.evidence.failed', { count }),
        check.id === evidence.consequenceCheck && evidence.consequences.join(' · '),
      ].filter(Boolean).join(' · ');
      return { ...check, detail };
    });
    return <FailureTab run={{ ...run, failure: { ...run.failure, failedChecks } }} onCheck={check => onView({ tab: 'grading', check, flow: false })} onStep={step => onView({ tab: 'trajectory', step })} />;
  }
  const { traffic } = run.grading;
  const groups = evidence?.groups ?? traffic?.classes ?? run.trafficSamples ?? [];
  const hasFlow = groups.some(group => group.inputs.length > 0);
  const flow = hasFlow && view.flow;
  let summary: string;
  if (evidence) {
    summary = t('console.run.evidence.failed', { count: groups.reduce((sum, group) => sum + group.inputs.length, 0) });
  } else if (traffic) {
    summary = t('runs.traffic.summary', { attempt: traffic.attempt, classes: traffic.total, inputs: groupedNumber(locale, traffic.inputCount) });
  } else {
    const counts = groups.map(group => group.inputCount);
    const available = groups.reduce((sum, group) => sum + group.inputs.length, 0);
    const labels = { classes: groups.length, samples: groupedNumber(locale, available) };
    if (counts.length > 0 && counts.every(count => count !== undefined)) {
      const total = counts.reduce((sum, count) => sum + count, 0);
      summary = t(available === total ? 'traffic.explorer.allRequests' : 'traffic.explorer.samplesOfTotal',
        { ...labels, total: groupedNumber(locale, total) });
    } else {
      summary = t('traffic.explorer.samples', labels);
    }
  }
  const select = ({ group, request, call, results, failed, collapsed }: TrafficSelection) => {
    const checks = evidence?.groups.find(entry => entry.id === group)?.checks;
    const check = checks?.find(id => id === view.check) ?? checks?.[0] ?? group;
    onView({
      tab: 'grading', check, flow: flow || request !== undefined, trafficGroup: group === check ? undefined : group,
      trafficRequest: request, trafficCall: call, trafficResult: results, trafficFailed: failed, trafficCollapsed: collapsed,
    });
  };
  const openInput = (group: string, request: number) => select({ group, request, results: true });
  return (
    <div className={styles.grading}>
      {hasFlow && <div className={styles.toolbar}>
        <SegmentedControl label={t('traffic.explorer.view')} value={flow ? 'flow' : 'list'} choices={[
          { value: 'list', label: t('traffic.explorer.list') }, { value: 'flow', label: t('traffic.explorer.flow') },
        ]} onChange={value => onView({ ...view, tab: 'grading', flow: value === 'flow' })} />
        {flow && <span className="t-small c-muted">{summary}</span>}
        {flow && traffic && (
          <div className={styles.tally}>
            <VerdictMark qualified label={t('runs.traffic.passed')} /><span className="t-numeric">{t('runs.traffic.qualified', { count: traffic.passCount })}</span>
            <VerdictMark qualified={false} label={t('runs.traffic.failed')} /><span className="t-numeric">{t('runs.traffic.unqualified', { count: traffic.total - traffic.passCount })}</span>
          </div>
        )}
      </div>}
      {flow ? <TrafficExplorer groups={groups} selection={{
        group: view.trafficGroup ?? view.check, request: view.trafficRequest, call: view.trafficCall, results: view.trafficResult, failed: view.trafficFailed, collapsed: view.trafficCollapsed,
      }} onSelect={select} /> : (
        <GradingTab run={run} filePath={filePath} constructionPath={constructionPath} check={view.check}
          onCheck={check => onView({ tab: 'grading', check })}
          checkDetail={evidence && (check => <CheckEvidence evidence={evidence} check={check} onInput={openInput} />)}
          onTrafficInput={traffic && !evidence ? openInput : undefined} />
      )}
    </div>
  );
}
