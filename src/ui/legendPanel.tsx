import { useState } from 'react';
import styles from './legend.module.css';

/** Place the legend outside the scrollable display it explains, independently of the trigger's position. */
export function useLegendPanel() {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return [target, <div key="legend-panel" className={styles.panel} ref={setTarget} />] as const;
}
