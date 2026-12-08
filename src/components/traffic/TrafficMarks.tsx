import { useTranslation } from 'react-i18next';
import type { TrafficCellResult, TrafficKind } from '../../api/types';
import { ArrowIcon, CheckIcon, CloseIcon, EyeIcon, MinusIcon, PartialIcon, VerdictIcon } from '../../ui/icons';
import styles from './TrafficMarks.module.css';

/** A traffic class's result on one version: a check, a cross, a half-filled circle when only some inputs failed, a dash when it was not run. */
export function ResultMark({ result }: { result: TrafficCellResult }) {
  const { t } = useTranslation();
  return (
    <span className={styles.mark} data-result={result} role="img" aria-label={t(`traffic.result.${result}`)}>
      {result === 'passed' && <CheckIcon />}
      {result === 'failed' && <CloseIcon />}
      {result === 'partial' && <PartialIcon />}
      {result === 'notRun' && <MinusIcon />}
    </span>
  );
}

/** A verdict, drawn apart from results as a filled disc: a check when it holds, an exclamation when it does not. */
export function VerdictMark({ qualified, label }: { qualified: boolean; label: string }) {
  return <span className={styles.mark} data-qualified={qualified} role="img" aria-label={label}><VerdictIcon qualified={qualified} /></span>;
}

/** What a traffic class expects, drawn as before and after: a check to a check for pass to pass, a cross to a check for fail to pass. */
export function KindMark({ kind }: { kind: TrafficKind }) {
  const { t } = useTranslation();
  return (
    <span className={styles.kind} role="img" aria-label={t(`traffic.kind.${kind}`)}>
      <span data-result={kind === 'passToPass' ? 'passed' : 'failed'}>{kind === 'passToPass' ? <CheckIcon /> : <CloseIcon />}</span>
      <span className={styles.to}><ArrowIcon direction="right" /></span>
      <span data-result="passed"><CheckIcon /></span>
    </span>
  );
}

/** The traffic the agent is shown in the task. */
export function VisibleMark() {
  const { t } = useTranslation();
  return <span className={styles.mark} role="img" aria-label={t('traffic.visibleToAgent')}><EyeIcon /></span>;
}

/**
 * A count drawn as a short bar on a log scale, so a class of six inputs and one of fourteen hundred both show; the
 * exact number goes in a hint or a label beside it.
 */
export function CountBar({ count, most }: { count: number; most: number }) {
  const share = most > 0 ? Math.log1p(count) / Math.log1p(most) : 0;
  return <span className={styles.bar} aria-hidden="true"><span style={{ inlineSize: `${Math.round(share * 100)}%` }} /></span>;
}
