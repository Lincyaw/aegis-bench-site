import { useTranslation } from 'react-i18next';
import { consoleConstructionStageValues } from '../../api/schema';
import type { ConstructionRecord, ConstructionStatus } from '../../api/types';
import { OutcomeDot } from '../run/Outcome';
import { Hint } from '../../ui/hint';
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

export function ConstructionProgress({ progress, next, trials }: Pick<ConstructionRecord, 'progress' | 'next' | 'trials'>) {
  const { t } = useTranslation();
  return (
    <section className={styles.progress} aria-label={t('console.construction.title')}>
      <ol className={styles.stages}>
        {consoleConstructionStageValues.map(stage => (
          <li key={stage} className={styles.stage} aria-current={next === stage ? 'step' : undefined}>
            <span className="t-small c-muted">{t(`console.construction.stage.${stage}`)}</span>
            <Hint content={t(`console.construction.status.${progress[stage]}`)}>
              <button type="button" className={styles.stageMark} aria-label={t(`console.construction.status.${progress[stage]}`)}>
                <ConstructionDot status={progress[stage]} />
              </button>
            </Hint>
          </li>
        ))}
      </ol>
      <div className={styles.next}>
        {trials && <span className="t-small">{t('console.construction.trialCount', trials)}</span>}
        {next && <span className="t-small">{t('console.construction.next', { stage: t(`console.construction.stage.${next}`) })}</span>}
      </div>
    </section>
  );
}
