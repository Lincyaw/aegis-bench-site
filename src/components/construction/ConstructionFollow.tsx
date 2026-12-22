import { useTranslation } from 'react-i18next';
import { SmallPill } from '../../ui/controls';
import styles from './ConstructionSync.module.css';

export function ConstructionFollow({ paused, active, disconnected, additions, pause, resume, jumpOnce }: {
  paused: boolean; active: boolean; disconnected: boolean; additions?: string;
  pause: () => void; resume: () => void; jumpOnce: () => void;
}) {
  const { t } = useTranslation();
  const syncing = active && !disconnected;
  if (!active && !paused) {
    return null;
  }
  return <div className={styles.controls}>
    <span className="t-micro c-muted">
      {paused ? t(syncing ? 'console.construction.board.paused' : 'console.construction.board.stopped')
        : syncing && t('console.construction.board.following')}
    </span>
    {active && <SmallPill onClick={paused ? resume : pause}>
      {t(paused ? 'console.construction.board.continue' : 'console.construction.board.pause')}
    </SmallPill>}
    {paused && <SmallPill onClick={active ? jumpOnce : resume}>
      {additions && <>{additions} · </>}{t('console.construction.board.jump')}
    </SmallPill>}
  </div>;
}
