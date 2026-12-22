import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConstructionLiveRun } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { SmallPill } from '../../ui/controls';
import { useDetailLayout } from '../../ui/detailLayout';
import { InfoHint } from '../../ui/hint';
import { CheckIcon, PlayIcon } from '../../ui/icons';
import { DropdownDetail } from '../../ui/split';
import { constructionTime } from './constructionLogEvents';
import { ConstructionRunPhases } from './ConstructionRunPhases';
import styles from './LiveConstruction.module.css';

export function LiveConstruction({ run, runPicker, detail, selection, onSelect }: {
  run: ConstructionLiveRun; runPicker: ReactNode; detail: ReactNode;
  selection: 'trajectory' | 'checks' | 'output' | undefined; onSelect: (detail?: 'trajectory' | 'checks' | 'output') => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const layout = useDetailLayout();
  const environments = [...new Set(run.attempts.map(attempt => attempt.environment))];
  return (
    <section className={styles.live} aria-label={t('console.construction.live.title')}>
      <div className={styles.toolbar}>
        <h2 className="t-heading">{t('console.construction.live.title')}</h2>
        {runPicker}
      </div>
      <div className={styles.summary}>
        <span className="t-label" data-tone={run.state}>{t(`console.construction.live.state.${run.state}`)}</span>
        <span className="t-label">{t('console.construction.live.round', { round: run.round + 1 })}{environments.length > 0 && ` · ${environments.map(name => name === 'nexus' ? 'Nexus' : name).join(', ')}`}</span>
        {run.outcome && <span className="t-small">{t(`console.construction.live.outcome.${run.outcome}`, { defaultValue: run.outcome })}</span>}
        <span className="t-small">{t('console.construction.board.run')} · {run.id}</span>
        {run.endedAt && <time className="t-small c-muted" dateTime={run.endedAt}>{constructionTime(locale, run.endedAt)}</time>}
        <span className="t-mono c-muted">{run.workflowId} / {run.temporalNamespace}</span>
      </div>
      <ConstructionRunPhases run={run} />
      <div className={styles.entries} data-layout={layout}>
        <div>
          <SmallPill className={selection === 'trajectory' ? undefined : styles.quiet} aria-expanded={selection === 'trajectory'}
            onClick={() => onSelect(selection === 'trajectory' ? undefined : 'trajectory')}>{t('console.construction.live.logs')}</SmallPill>
          <DropdownDetail open={selection === 'trajectory'}>{detail}</DropdownDetail>
        </div>
        <div>
          <SmallPill className={selection === 'output' ? undefined : styles.quiet} aria-expanded={selection === 'output'}
            onClick={() => onSelect(selection === 'output' ? undefined : 'output')}>{t('console.construction.board.logs')}</SmallPill>
          <DropdownDetail open={selection === 'output'}>{detail}</DropdownDetail>
        </div>
        <div>
          <SmallPill className={selection && selection !== 'checks' ? styles.quiet : undefined} aria-expanded={selection === 'checks'}
            onClick={() => onSelect(selection === 'checks' ? undefined : 'checks')}>{t('console.construction.live.checks')}</SmallPill>
          <DropdownDetail open={selection === 'checks'}>{detail}</DropdownDetail>
        </div>
      </div>
    </section>
  );
}

export function ConstructionLiveChecks({ activities, attempts, waitingChecks }: Pick<ConstructionLiveRun, 'activities' | 'attempts' | 'waitingChecks'>) {
  const { t } = useTranslation();
  const locale = useLocale();
  return (
    <div className={styles.section}>
      {waitingChecks.length > 0 && <p className="t-small" data-tone="waiting">{waitingChecks.map(check =>
        t(`console.construction.monitor.check.${check}`, { defaultValue: check })).join(' · ')}</p>}
      {activities.length > 0 || attempts.length > 0 ? (
        <table className={styles.checks}>
          <thead><tr>
            <th scope="col">{t('console.construction.live.name')}</th>
            <th scope="col">{t('console.construction.live.status')}</th>
            <th scope="col">{t('console.construction.live.updated')}</th>
          </tr></thead>
          <tbody>
            {activities.map((activity, index) => (
              <tr key={`${activity.name}.${index}`}>
                <th scope="row"><span className={styles.checkName}><PlayIcon /><span>{t(`console.construction.live.activity.${activity.name}`, { defaultValue: activity.name })}</span></span></th>
                <td data-tone={activity.state === 'started' ? 'running' : undefined}>{t(`console.construction.live.activityState.${activity.state}`, { defaultValue: activity.state })}</td>
                <td className="t-mono c-muted">{activity.lastHeartbeatAt && <time dateTime={activity.lastHeartbeatAt}>{constructionTime(locale, activity.lastHeartbeatAt)}</time>}</td>
              </tr>
            ))}
            {attempts.map(attempt => {
              const time = attempt.endedAt ?? attempt.startedAt;
              const state = attempt.failure ? 'failed' : attempt.endedAt ? 'ended' : attempt.startedAt ? 'running' : 'pending';
              const rewards = Object.entries(attempt.rewards);
              return (
                <tr key={attempt.id}>
                  <th scope="row"><span className={styles.checkName}>{attempt.endedAt && !attempt.failure ? <CheckIcon /> : <PlayIcon />}<span>{attempt.check ?? t('console.construction.live.check', { id: attempt.id })}{attempt.agent && <small className="t-micro c-muted">{attempt.agent}</small>}</span></span></th>
                  <td data-tone={state}>
                    <span className={styles.checkStatus}>
                      {t(`console.construction.live.state.${state}`)}
                      {(attempt.failure || rewards.length > 0) && (
                        <InfoHint label={t('console.construction.live.checkDetails')}>
                          {attempt.failure && <div>{attempt.failure}</div>}
                          {rewards.map(([check, reward]) => <div key={check}>{check}: {reward}</div>)}
                        </InfoHint>
                      )}
                    </span>
                  </td>
                  <td className="t-mono c-muted">{time && <time dateTime={time}>{constructionTime(locale, time)}</time>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : <p className="t-small c-muted">{t('console.construction.live.noChecks')}</p>}
    </div>
  );
}
