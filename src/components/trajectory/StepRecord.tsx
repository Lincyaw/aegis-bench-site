import { useTranslation } from 'react-i18next';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { TRAJECTORY_PAGE_SIZE, trajectoryPageStartOf } from '../../routes/runRecords';
import { CopyButton } from '../../ui/controls';
import { AtifFields } from './AtifStep';
import type { TrajectorySource } from './TrajectoryView';
import styles from './TraceView.module.css';

function useStepRecord(source: TrajectorySource, stepId: number) {
  const page = source.usePage(trajectoryPageStartOf(stepId), TRAJECTORY_PAGE_SIZE);
  const step = page.items.find(item => item.step_id === stepId);
  if (!step) {
    throw new Error(`the trajectory has no step ${stepId}`);
  }
  return { step, agent: page.agent.name };
}

/** A step as the trajectory records it, every field under its own name, read from the page of steps that holds it. */
export function StepRecord({ source, stepId }: { source: TrajectorySource; stepId: number }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { step, agent } = useStepRecord(source, stepId);
  return <div className={styles.record} key={stepId}>
    {step.observation?.results.map(({ extra }, index) => {
      if (extra?.truncated !== true || typeof extra.model_visible_characters !== 'number' || typeof extra.recorded_characters !== 'number') {
        return null;
      }
      return <p key={index} className="t-small c-muted">{t('runs.truncatedOutput', {
        visible: groupedNumber(locale, extra.model_visible_characters), recorded: groupedNumber(locale, extra.recorded_characters),
      })}</p>;
    })}
    <AtifFields record={step} agent={agent} />
  </div>;
}

/** A span has no tool-call identifier. Keep each call's own id beside its arguments when a step has several. */
export function StepCalls({ source, stepId }: { source: TrajectorySource; stepId: number }) {
  const { t } = useTranslation();
  const { step, agent } = useStepRecord(source, stepId);
  if (!step.tool_calls?.length) {
    return <p className="t-small c-muted">{t('runs.trace.noCalls')}</p>;
  }
  return step.tool_calls.map(call => (
    <section key={call.tool_call_id} className={styles.detail}>
      <div className={styles.toolbar}><CopyButton label={t('runs.trace.copy', { id: call.tool_call_id })} compact text={() => JSON.stringify(call.arguments, null, 2)} /><span className="t-mono">{call.tool_call_id}</span></div>
      <AtifFields record={call} agent={agent} call={call} />
    </section>
  ));
}
