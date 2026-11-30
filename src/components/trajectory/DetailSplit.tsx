import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../../ui/controls';
import { CloseIcon } from '../../ui/icons';
import styles from './DetailSplit.module.css';

/**
 * A list beside the record of what is chosen in it: two panes side by side, the record's pane held in view and
 * scrolling on its own, so reading the record does not move the list and paging the list does not close the record.
 * A narrow window stacks them, the record first.
 */
export function DetailSplit({ list, title, detail, onClose }: { list: ReactNode; title: ReactNode; detail: ReactNode | undefined; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div className={styles.split} data-open={detail === undefined ? undefined : ''}>
      <div className={styles.list}>{list}</div>
      {detail !== undefined && (
        <aside className={styles.detail} aria-label={t('runs.detailPane')}>
          <header className={styles.head}>
            <span className="t-label">{title}</span>
            <IconButton label={t('runs.closeDetail')} variant="quiet" size="small" onClick={onClose}><CloseIcon /></IconButton>
          </header>
          <div className={styles.body}>{detail}</div>
        </aside>
      )}
    </div>
  );
}
