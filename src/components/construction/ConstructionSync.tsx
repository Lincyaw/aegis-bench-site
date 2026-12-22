import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../i18n/localeContext';
import { TextLink } from '../../ui/controls';
import { constructionAgo, constructionTime } from './constructionLogEvents';
import styles from './ConstructionSync.module.css';

const SECOND = 1000;

/** The last successful observation stays visible if a new poll fails. Log time belongs to the event itself. */
export function ConstructionSync({ timestamp, snapshotAt, disconnected, refreshing, onRetry }: {
  timestamp: number; snapshotAt?: string; disconnected: boolean; refreshing: boolean; onRetry: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (snapshotAt) {
      return;
    }
    const timer = window.setInterval(() => setNow(Date.now()), SECOND);
    return () => window.clearInterval(timer);
  }, [snapshotAt]);
  return <div className={styles.sync}>
    {snapshotAt ? <span>{t('console.construction.board.snapshot')} <time dateTime={snapshotAt}>{constructionTime(locale, snapshotAt)}</time>
      {' · '}{t('console.construction.monitor.timeZone')}</span>
      : timestamp > 0 && <span>{t('console.construction.board.sync')} <time dateTime={new Date(timestamp).toISOString()}>{constructionTime(locale, timestamp)}</time>
      {' · '}{constructionAgo(locale, timestamp, now)} · {t('console.construction.monitor.timeZone')}</span>}
    {disconnected && <>
      <span role="status" className="c-bad">{t('console.construction.board.disconnected')}</span>
      {refreshing ? <span>{t('console.construction.board.reconnecting')}</span>
        : <TextLink className="t-small" onClick={onRetry}>{t('ui.retry')}</TextLink>}
    </>}
  </div>;
}
