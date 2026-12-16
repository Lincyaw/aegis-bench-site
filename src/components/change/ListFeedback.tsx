import { useTranslation } from 'react-i18next';
import { SmallPill } from '../../ui/controls';

/** The filters can move ahead of their rows. Keep the previous query visible beside its results. */
export function ListFeedback({ busy, failed, previous, onRetry }: { busy: boolean; failed: boolean; previous?: string; onRetry: () => void }) {
  const { t } = useTranslation();
  if (!busy && !failed) {
    return null;
  }
  return (
    <div className="t-small c-muted" role={busy ? 'status' : 'alert'}>
      {t(busy ? 'console.filters.loading' : 'console.filters.failed')}{' '}
      {previous && <span>{t('console.filters.previous', { scope: previous })} </span>}
      {!busy && <SmallPill onClick={onRetry}>{t('ui.retry')}</SmallPill>}
    </div>
  );
}
