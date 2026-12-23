import { Suspense, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useBenchmarkLinks } from '../../../components/benchmark/links';
import { INSTRUCTION_PATH, parseTaskFilesView } from '../../../routes/site';
import { Loading } from '../../../ui/content';
import { Button, IconButton, TextLink } from '../../../ui/controls';
import { CloseIcon } from '../../../ui/icons';
import { REDUCED_MOTION_QUERY } from '../../../ui/media';
import { PublicFileBrowser } from '../tasks/TaskFilesPage';
import styles from './TaskFilesDrawer.module.css';

interface FilesProps {
  benchmarkId: string;
  taskId: string;
}

/** Keep the run mounted and the file selection local to the preview. */
export function TaskFilesDrawer(props: FilesProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <TextLink className="t-micro" expanded={open} onClick={() => setOpen(true)}>{t('tasks.viewFile')}</TextLink>
      {open && createPortal(<FilePanel {...props} onDismiss={() => setOpen(false)} />, document.body)}
    </>
  );
}

function FilePanel({ benchmarkId, taskId, onDismiss }: FilesProps & { onDismiss: () => void }) {
  const { t } = useTranslation();
  const links = useBenchmarkLinks(benchmarkId);
  const label = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const backdropPress = useRef<number | null>(null);
  const [full, setFull] = useState(false);
  const [file, setFile] = useState<string | undefined>(INSTRUCTION_PATH);
  const [closing, setClosing] = useState(false);

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const close = () => {
    if (matchMedia(REDUCED_MOTION_QUERY).matches) {
      onDismiss();
    } else {
      setClosing(true);
    }
  };

  useLayoutEffect(() => {
    if (!closing) {
      return;
    }
    const animation = dialog.current?.getAnimations().find(item => item instanceof CSSAnimation);
    if (!animation) {
      onDismiss();
      return;
    }
    let active = true;
    const finish = () => {
      if (active) {
        onDismiss();
      }
    };
    void animation.finished.then(finish, finish);
    return () => { active = false; };
  }, [closing, onDismiss]);

  return (
    <dialog
      className={styles.drawer} ref={dialog} aria-labelledby={label} data-full={full} data-closing={closing}
      onCancel={event => { event.preventDefault(); close(); }}
      onPointerDown={event => {
        const outside = event.target === event.currentTarget && event.button === 0;
        backdropPress.current = outside ? event.pointerId : null;
        if (outside) {
          event.preventDefault();
        }
      }}
      onPointerUp={event => {
        if (backdropPress.current === event.pointerId && event.target === event.currentTarget) {
          close();
        }
        backdropPress.current = null;
      }}
    >
      <div className={styles.panel} data-prose={file?.endsWith('.md')}>
        <header className={styles.toolbar}>
          <div className={styles.title}>
            <h2 id={label} className="t-heading">{t('tasks.files')}</h2>
            <span className="t-mono c-muted" title={taskId}>{taskId}</span>
          </div>
          <TextLink className="t-small" to={links.files(taskId, file)}>{t('console.run.files.page')}</TextLink>
          <Button variant="line" size="medium" onClick={() => setFull(value => !value)}>
            {t(full ? 'console.run.files.restore' : 'console.run.files.full')}
          </Button>
          <IconButton variant="quiet" label={t('console.run.files.close')} onClick={close}><CloseIcon /></IconButton>
        </header>
        <div className={styles.files} data-detail-scroll="">
          <Suspense fallback={<Loading />}>
            <PublicFileBrowser benchmarkId={benchmarkId} taskId={taskId} className={styles.browser}
              view={{ ...parseTaskFilesView(new URLSearchParams()), path: file }} onOpen={setFile} />
          </Suspense>
        </div>
      </div>
    </dialog>
  );
}
