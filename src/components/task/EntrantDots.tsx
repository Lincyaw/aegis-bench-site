import { useTranslation } from 'react-i18next';
import { combinationKey } from '../../api/constraints';
import type { EntrantMark } from '../../api/types';
import { InfoHint } from '../../ui/hint';
import { OutcomeDot } from '../run/Outcome';
import { combinationName } from '../result/presentation';
import styles from './EntrantDots.module.css';

/** One mark per combination. The keyboard-accessible summary distinguishes no attempts from excluded attempts. */
export function EntrantDots({ entrants }: { entrants: EntrantMark[] }) {
  const { t } = useTranslation();
  const label = ({ model, harness, runs, counted, passed, solved }: EntrantMark) => {
    const entrant = combinationName(model, harness);
    return counted ? t(solved ? 'console.tasks.entrantSolved' : 'console.tasks.entrantUnsolved', { entrant, passed, counted })
      : t(runs ? 'console.tasks.entrantExcluded' : 'console.tasks.entrantAbsent', { entrant, count: runs });
  };
  return (
    <span className={styles.group}>
      <span className={styles.dots}>
        {entrants.map(mark => (
          <span key={combinationKey(mark.model.id, mark.harness.id)} className={styles.dot} title={label(mark)} role="img" aria-label={label(mark)}>
            {mark.counted > 0 ? <OutcomeDot outcome={mark.solved ? 'passed' : 'failed'} /> : <span className={styles.empty} data-excluded={mark.runs > 0} />}
          </span>
        ))}
      </span>
      <InfoHint label={t('console.tasks.legendTitle')}>
        <p>{t('console.tasks.legend')}</p>
        {entrants.map(mark => <p key={combinationKey(mark.model.id, mark.harness.id)}>{label(mark)}</p>)}
      </InfoHint>
    </span>
  );
}
