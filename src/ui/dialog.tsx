import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from './controls';
import { CloseIcon } from './icons';
import styles from './dialog.module.css';

/** Mount while open. The native modal keeps keyboard focus inside and restores it to the trigger on close. */
export function Dialog({ title, wide, onClose, children }: { title: ReactNode; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  const label = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} className={styles.dialog} data-wide={wide} aria-labelledby={label} onCancel={event => { event.preventDefault(); onClose(); }}>
      <header>
        <h2 id={label} className="t-heading">{title}</h2>
        <IconButton variant="quiet" label={t('ui.closeDetail')} onClick={onClose}><CloseIcon /></IconButton>
      </header>
      <div className={styles.content}>{children}</div>
    </dialog>
  );
}
