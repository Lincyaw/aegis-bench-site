import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from './controls';
import { CloseIcon } from './icons';
import styles from './dialog.module.css';

/** Mount while open. The native modal keeps keyboard focus inside and restores it to the trigger on close. */
export function Dialog({ title, wide, picker, onClose, children }: {
  title: ReactNode; wide?: boolean; picker?: { done: string; status: ReactNode; key: ReactNode }; onClose: () => void; children: ReactNode;
}) {
  const { t } = useTranslation();
  const label = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} className={styles.dialog} data-wide={wide} data-picker={!!picker} aria-labelledby={label}
      closedby={picker ? 'any' : undefined} onCancel={event => { event.preventDefault(); onClose(); }}>
      <header>
        <h2 id={label} className="t-heading">{title}</h2>
        {picker ? <>
          <span className="t-small c-muted" role="status">{picker.status}</span>
          <Button variant="solid" size="medium" arrow={false} onClick={onClose}>{picker.done}</Button>
        </> : <IconButton variant="quiet" label={t('ui.closeDetail')} onClick={onClose}><CloseIcon /></IconButton>}
      </header>
      {picker && <div className={styles.key}>{picker.key}</div>}
      <div className={styles.content}>{children}</div>
    </dialog>
  );
}
