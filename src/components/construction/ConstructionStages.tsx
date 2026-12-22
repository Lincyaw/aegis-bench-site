import { useTranslation } from 'react-i18next';
import { consoleConstructionStageValues } from '../../api/schema';
import type { ConstructionProgress, ConstructionStage, ConstructionStatus } from '../../api/types';
import { CheckIcon } from '../../ui/icons';
import { VerdictMark } from '../traffic/TrafficMarks';
import styles from './ConstructionStages.module.css';

/** The steps of building the task in a thin line: a check for a step done, a filled dot for the one under way, a ring for the rest. */
export function ConstructionStages({ progress }: { progress: ConstructionProgress }) {
  const { t } = useTranslation();
  return (
    <ol className={styles.stages} aria-label={t('console.construction.title')}>
      {consoleConstructionStageValues.flatMap(stage => {
        const status = progress[stage];
        if (status === undefined) {
          return [];
        }
        return (
          <li key={stage} className={styles.stage} data-status={status} aria-current={status === 'active' ? 'step' : undefined}>
            <StageLabel stage={stage} status={status} />
          </li>
        );
      })}
    </ol>
  );
}

/** One stage with its status, as a row of the benchmark's constructions shows where a task stands. */
export function StageLabel({ stage, status }: { stage: ConstructionStage; status: ConstructionStatus }) {
  const { t } = useTranslation();
  const label = t(`console.construction.status.${status}`);
  return (
    <span className={styles.stage} data-status={status}>
      <span className={styles.mark} aria-hidden="true">
        {status === 'passed' && <CheckIcon />}
        {status === 'failed' && <VerdictMark qualified={false} label={label} />}
        {status !== 'passed' && status !== 'failed' && <span className={styles.dot} />}
      </span>
      <span className={styles.words}><span className="t-small">{t(`console.construction.stage.${stage}`)}</span><span className="t-micro">{label}</span></span>
    </span>
  );
}
