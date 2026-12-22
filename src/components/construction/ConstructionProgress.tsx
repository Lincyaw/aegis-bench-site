import { useTranslation } from 'react-i18next';
import { consoleConstructionStageValues } from '../../api/schema';
import type { ArchivedConstructionRecord, ConstructionStatus } from '../../api/types';
import { OutcomeDot } from '../run/Outcome';
import styles from './Construction.module.css';

export function ConstructionDot({ status }: { status: ConstructionStatus }) {
  const { t } = useTranslation();
  const label = t(`console.construction.status.${status}`);
  return (
    <span className={styles.dot} data-status={status} role="img" title={label} aria-label={label}>
      {status === 'passed' || status === 'failed' ? <OutcomeDot outcome={status} /> : <span />}
    </span>
  );
}

export function ConstructionProgress({ progress, next, trials }: Pick<ArchivedConstructionRecord, 'progress' | 'next' | 'trials'>) {
  const { t } = useTranslation();
  return (
    <section className={styles.progress} aria-label={t('console.construction.title')}>
      <ol className={styles.stages}>
        {consoleConstructionStageValues.flatMap(stage => {
          const status = progress[stage];
          if (status === undefined) {
            return [];
          }
          return (
            <li key={stage} className={styles.stage} aria-current={next === stage ? 'step' : undefined}>
              <span className="t-small c-muted">{t(`console.construction.stage.${stage}`)}</span>
              <span className={styles.stageMark} aria-hidden="true"><ConstructionDot status={status} /></span>
              <span className="t-micro">{t(`console.construction.status.${status}`)}</span>
            </li>
          );
        })}
      </ol>
      <div className={styles.next}>
        {trials && <span className="t-small">{t('console.construction.trialCount', trials)}</span>}
        {next && <span className="t-small">{t('console.construction.next', { stage: t(`console.construction.stage.${next}`) })}</span>}
      </div>
    </section>
  );
}
