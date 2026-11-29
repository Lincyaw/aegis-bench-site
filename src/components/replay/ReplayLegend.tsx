import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { touchKindValues } from '../../api/schema';
import { Legend, LegendGroup, LegendRow } from '../../ui/legend';
import { ChangeBadge } from './ChangeBadge';
import { CHANGE_MARKS } from './frame';
import marks from './marks.module.css';
import styles from './ReplayLegend.module.css';

/** Where the browser keeps that the reader has seen the replay's legend. */
export const REPLAY_LEGEND_KEY = 'aegis.legend.replay';

/** The marks a legend explains, each drawn as the canvas draws it. */
const LEGEND_NODES = [
  { key: 'untouched', mark: 'untouched' },
  { key: 'seen', mark: 'seen' },
  { key: 'read', mark: 'read' },
  { key: 'write', mark: 'write' },
  { key: 'current', mark: 'untouched', current: 'write' },
  { key: 'linked', mark: 'linked' },
  { key: 'removed', mark: 'removed' },
] as const;

/** The counts a layer shows, each under the word the count is shown with. */
const LEGEND_COUNTS = ['visited', 'seen'] as const;

/**
 * What the replay's marks mean, each drawn as the replay draws it: the nodes, a step's cells for the layers, the
 * events' changes, and how a layer's counts are counted.
 */
export function ReplayLegend({ storageKey }: { storageKey: string }) {
  const { t } = useTranslation();
  return (
    <Legend storageKey={storageKey}>
      <LegendGroup caption={t('console.replay.legend.nodes')}>
        {LEGEND_NODES.map(entry => (
          <LegendRow
            key={entry.key}
            mark={<span className={clsx(marks.node, styles.node)} data-mark={entry.mark} data-current={'current' in entry ? entry.current : undefined}><span className="t-mono">node</span></span>}
          >
            {t(`console.replay.legend.node.${entry.key}`)}
          </LegendRow>
        ))}
      </LegendGroup>
      <LegendGroup caption={t('console.replay.legend.layers')}>
        {touchKindValues.map(kind => <LegendRow key={kind} mark={<span className={marks.cell} data-kind={kind} />}>{t(`console.replay.legend.cell.${kind}`)}</LegendRow>)}
      </LegendGroup>
      <LegendGroup caption={t('console.replay.legend.events')}>
        {CHANGE_MARKS.map(change => <LegendRow key={change} mark={<ChangeBadge change={change} />}>{t(`console.replay.legend.change.${change}`)}</LegendRow>)}
      </LegendGroup>
      <LegendGroup caption={t('console.replay.legend.counts')}>
        {LEGEND_COUNTS.map(count => (
          <LegendRow key={count} mark={<span className="t-micro">{t(`console.replay.legend.count.${count}.term`)}</span>}>{t(`console.replay.legend.count.${count}.meaning`)}</LegendRow>
        ))}
      </LegendGroup>
    </Legend>
  );
}
