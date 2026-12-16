import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Button, SubmitButton } from '../../ui/controls';
import { Dialog } from '../../ui/dialog';
import styles from './ConfirmChange.module.css';

/** A decision has its own form, independent of any form or table that opened it. */
export function ConfirmChange({ title, confirm, pending, children, onConfirm, onCancel }: {
  title: string; confirm: string; pending?: boolean; children: ReactNode; onConfirm: () => void; onCancel: () => void;
}) {
  const { t } = useTranslation();
  return createPortal(
    <Dialog title={title} onClose={onCancel}>
      {children}
      <form className={styles.actions} onSubmit={event => {
        event.preventDefault();
        event.stopPropagation();
        if (!pending) {
          onConfirm();
        }
      }}>
        {!pending && <Button variant="quiet" onClick={onCancel}>{t('console.cancelChange')}</Button>}
        <SubmitButton variant="line" pending={!!pending}>{pending ? t('console.savingChange') : confirm}</SubmitButton>
      </form>
    </Dialog>,
    document.body,
  );
}
