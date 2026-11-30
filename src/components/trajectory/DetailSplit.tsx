import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../../ui/controls';
import { CloseIcon } from '../../ui/icons';
import { ResizeHandle } from '../../ui/resizer';
import { useStoredSize } from '../../ui/storedSize';
import { useWidth } from '../../ui/useWidth';
import styles from './DetailSplit.module.css';

/** Where the browser keeps the width the reader gave the record's pane. */
export const DETAIL_WIDTH_KEY = 'aegis.trajectory.detailWidth';

/** The record's pane's width at first, the least it narrows to, and the least the list keeps beside it, in pixels. */
const DETAIL_WIDTH = 480;
const DETAIL_MIN = 280;
const LIST_MIN = 320;

/**
 * A list beside the record of what is chosen in it: two panes side by side, the record's pane held in view and
 * scrolling on its own, so reading the record does not move the list and paging the list does not close the record.
 * A handle between them sizes the record's pane, as in an editor, and the browser keeps the size. A narrow window
 * stacks them, the record first.
 */
export function DetailSplit({ list, title, detail, onClose }: { list: ReactNode; title: ReactNode; detail: ReactNode | undefined; onClose: () => void }) {
  const { t } = useTranslation();
  const [split, splitWidth] = useWidth<HTMLDivElement>();
  const widest = splitWidth > 0 ? Math.max(DETAIL_MIN, splitWidth - LIST_MIN) : Number.POSITIVE_INFINITY;
  const [width, setWidth] = useStoredSize(DETAIL_WIDTH_KEY, DETAIL_WIDTH, DETAIL_MIN, widest);
  return (
    <div ref={split} className={styles.split} data-open={detail === undefined ? undefined : ''} style={{ '--detail-width': `${width}px` } as CSSProperties}>
      <div className={styles.list}>{list}</div>
      {detail !== undefined && (
        <>
          <ResizeHandle
            label={t('runs.resizeDetail')} size={width} min={DETAIL_MIN} max={widest} grows="start"
            onResize={setWidth} onReset={() => setWidth(DETAIL_WIDTH)}
          />
          <aside className={styles.detail} aria-label={t('runs.detailPane')}>
            <header className={styles.head}>
              <span className="t-label">{title}</span>
              <IconButton label={t('runs.closeDetail')} variant="quiet" size="small" onClick={onClose}><CloseIcon /></IconButton>
            </header>
            <div className={styles.body}>{detail}</div>
          </aside>
        </>
      )}
    </div>
  );
}
