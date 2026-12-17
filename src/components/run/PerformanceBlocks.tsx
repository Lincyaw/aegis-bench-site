import { useTranslation } from 'react-i18next';
import { FactList } from '../../ui/content';
import { DetailSection } from './DetailSection';
import type { OutputBlockProps } from './OutputBlocks';
import { performanceFacts } from './performanceFacts';
import styles from './OutputBlocks.module.css';

export function RunPerformance({ run }: OutputBlockProps) {
  const { t } = useTranslation();
  return (
    <DetailSection title={t('scorecard.performance')} about={t('scorecard.resultHint')}>
      <FactList layout="rows" facts={performanceFacts(t, run)} />
    </DetailSection>
  );
}

export function RunDecisions({ run, onStep }: OutputBlockProps) {
  const { t } = useTranslation();
  return (
    <DetailSection title={t('scorecard.decisions')} about={t('scorecard.decisionHint')}>
      <ol className={styles.files}>
        {run.decisions?.map(({ step, action, detail }, index) => (
          <li key={index}>
            <button type="button" className={styles.file} onClick={() => onStep(step)}>
              <span className="t-micro c-muted">{t('scorecard.decision', { index: index + 1 })}</span>
              <span className="t-label">{action}</span>
              <span className={styles.path}><code className="t-mono">{detail}</code></span>
            </button>
          </li>
        ))}
      </ol>
    </DetailSection>
  );
}
