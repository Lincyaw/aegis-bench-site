import { useTranslation } from 'react-i18next';
import type { ConstructionEntry, ConstructionTaskProgress } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { CopyButton } from '../../ui/controls';
import { constructionTime } from './constructionLogEvents';
import styles from './ConstructionSync.module.css';

/** A worker can be a process. Route decisions to the phase owner without treating a worker identity as a person. */
export function ConstructionHandoff({ task, entry, progress }: {
  task: string;
  entry?: Pick<ConstructionEntry, 'id' | 'round' | 'phase' | 'waitingChecks'> & { updatedAt?: string };
  progress?: ConstructionTaskProgress;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const phase = entry?.phase ? t(`console.construction.monitor.phase.${entry.phase}`)
    : progress?.phase ? t(`console.construction.board.schedule.${progress.phase}`) : t('console.construction.title');
  const reason = entry?.waitingChecks.length ? entry.waitingChecks.map(check =>
    t(`console.construction.monitor.check.${check}`, { defaultValue: check })).join(' · ')
    : progress?.execution ? t(`console.construction.board.schedule.${progress.execution}`) : t('console.construction.monitor.waiting');
  const id = entry?.id ?? progress?.construction;
  const context = [phase, entry && t('console.construction.live.round', { round: entry.round + 1 }), id].filter(Boolean).join(' · ');
  const handoff = t('console.construction.board.handoff', { phase });
  return <div className={styles.handoff}>
    <span className="t-label">{context}</span>
    <span className="t-small">{reason}</span>
    <div className={styles.sync}>
      <span>{handoff}</span>
      <CopyButton label={t('console.construction.board.escalate')} text={() => [
        task, context, reason, progress?.node, entry?.updatedAt && constructionTime(locale, entry.updatedAt), handoff,
      ].filter(Boolean).join('\n')} />
    </div>
  </div>;
}
