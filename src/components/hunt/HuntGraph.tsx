import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { HuntGraph, HuntMapping } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { FactList, HintedHeading, Tag } from '../../ui/content';
import { formatRate, NO_VALUE } from '../result/presentation';
import styles from './HuntEvidence.module.css';

export function GraphSummary({ graph }: { graph: HuntGraph }) {
  const { t } = useTranslation();
  if (!graph.tasks) {
    return <p className="t-small c-muted">{t('console.analysis.graph.empty')}</p>;
  }
  const types = new Set(graph.layers.flatMap(layer => layer.nodes.map(node => node.type)));
  return (
    <section className={styles.section}>
      <h2 className="t-heading">{t('console.analysis.graph.counts', { layers: graph.layers.length, nodes: types.size, relations: graph.relations.length })}</h2>
      <span className="t-small c-muted">{t('console.analysis.graph.scope', { tasks: graph.tasks })}</span>
      <div className={styles.layers}>
        {graph.layers.map(layer => <div key={layer.id} className={styles.layer}>
          <span className="t-label">{layer.name}</span>
          {layer.nodes.map(item => <Tag key={item.type}>{item.type} · {item.total}</Tag>)}
        </div>)}
        <div className={styles.layer}>
          <span className="t-label">{t('console.analysis.graph.edges')}</span>
          {graph.relations.map(item => <Tag key={item.type}>{item.type} · {item.total}</Tag>)}
        </div>
      </div>
    </section>
  );
}

/** A group is a set of observed steps with the same tools and mapping results. The mapper may omit its rule. */
export function StepMapping({ mapping, search, replayPath, stepPath }: {
  mapping: HuntMapping; search: string; replayPath: (step: number) => string; stepPath: (step: number) => string;
}) {
  const { t } = useTranslation();
  const groups = mapping.groups.filter(group => [...group.tools, ...group.verbs, ...group.nodeTypes, ...group.changes, ...group.conditions]
    .some(field => field.toLowerCase().includes(search.trim().toLowerCase())) || !search.trim());
  const { total, unmatched, mappedBy } = mapping;
  return (
    <section className={styles.section}>
      <FactList layout="stacked" facts={[
        { label: t('console.analysis.graph.mapper'), value: mappedBy, format: 'code' },
        { label: t('console.analysis.graph.total'), value: total },
        { label: t('console.analysis.graph.unmatched'), value: total ? `${formatRate(unmatched / total)} · ${unmatched}/${total}` : NO_VALUE },
      ]} />
      {[false, true].map(mapped => {
        const rows = groups.filter(group => group.mapped === mapped);
        const count = rows.reduce((sum, row) => sum + row.steps.length, 0);
        return <section key={String(mapped)} className={styles.section}>
          <HintedHeading rank="h3" className="t-label" title={t(mapped ? 'console.analysis.graph.mappedSteps' : 'console.analysis.graph.unmappedSteps', { total: count })}
            about={t('console.analysis.graph.note')} />
          {rows.map(group => <details key={group.steps[0]} className={styles.group}>
            <summary className="t-small">
              <span className="t-mono">{group.tools.join(', ') || t('console.analysis.graph.noTools')}</span>
              {group.nodeTypes.length > 0 && <span className="c-muted"> · {group.nodeTypes.join(', ')}</span>}
              <span> · {t('console.analysis.graph.steps', { total: group.steps.length })}</span>
            </summary>
            {mapped && <div className={styles.row}>
              {[...group.verbs, ...group.changes].map(action => <Tag key={action}>{action}</Tag>)}
              {group.conditions.length ? group.conditions.map(condition => <code className="t-mono" key={condition}>{condition}</code>)
                : <span className="t-micro c-muted">{t('console.analysis.graph.conditions')}</span>}
            </div>}
            <ol className={styles.positions}>
              {group.steps.map(step => <li key={step} className={clsx(styles.row, 't-small')}>
                <LocaleLink to={stepPath(step)}>{t('console.analysis.step', { step })}</LocaleLink>
                <LocaleLink to={replayPath(step)}>{t('console.analysis.graph.replay', { step })}</LocaleLink>
              </li>)}
            </ol>
          </details>)}
        </section>;
      })}
    </section>
  );
}
