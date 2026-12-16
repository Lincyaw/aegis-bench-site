import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { SignalScene } from '../../api/types';
import { LogList } from '../replay/LogList';
import { nodeSignalsOf } from '../replay/panel';
import { TraceWaterfall } from '../replay/TraceWaterfall';
import { MetricGrid } from './MetricGrid';
import type { SceneProps } from './scene';
import styles from './SignalScenes.module.css';

/*
 * What a node reported while the run went on, as the call queried it: its log entries, its metric series, or the traces
 * that pass through it. The window and the series are the call's view of the node, which the footprint records.
 */

export function SceneSignals(props: SceneProps<SignalScene>) {
  const { t } = useTranslation();
  const { scene } = props;
  const signals = nodeSignalsOf(props.signals, scene.node);
  const view = props.footprint.touches.find(touch => touch.node === scene.node && touch.step === props.step)?.view;
  const name = scene.node.replace(/^[a-z]+:/, '');
  switch (scene.kind) {
    case 'logs': {
      const shown = view?.logs ? signals.logs.filter(entry => view.logs?.includes(entry.id)) : signals.logs;
      return (
        <div className={styles.signals}>
          <header className={styles.head}>
            <span className={clsx(styles.title, 't-mono')}>{name}</span>
            <span className={clsx(styles.count, 't-numeric c-faint')}>{t('console.replay.stage.signals.returned', { returned: shown.length, total: signals.logs.length })}</span>
          </header>
          <LogList entries={shown} moment={props.moment} onSelect={props.onBrowse} />
        </div>
      );
    }
    case 'metrics':
      return <MetricGrid {...props} series={signals.series.filter(series => view?.series === undefined || view.series.includes(series.name))} node={name} />;
    case 'traces':
      return (
        <div className={styles.signals} data-scroll="">
          <header className={styles.head}>
            <span className={clsx(styles.title, 't-mono')}>{name}</span>
            <span className={clsx(styles.count, 't-numeric c-faint')}>{signals.traces.length}</span>
          </header>
          {signals.traces.map(spans => (
            <TraceWaterfall key={spans[0]?.traceId} spans={spans} node={scene.node} later={false} onSelect={props.onBrowse} />
          ))}
        </div>
      );
  }
}
