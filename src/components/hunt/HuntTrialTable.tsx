import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { Hunt, HuntTrial } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { consoleRunPath } from '../../routes/consoleRuns';
import { Tag } from '../../ui/content';
import { SmallPill, TextLink } from '../../ui/controls';
import table from '../../ui/table.module.css';
import { ModelLabel } from '../model/ModelBadge';
import styles from './HuntTrialTable.module.css';

type ReviewAction = { analysis: string; onReview?: (runId: string) => void };

/** Keep the recorded classification, the mark and the editor action separate even when the row stacks. */
export function HuntTrialTable({ benchmarkId, hunt, trials, analysis, onReview }: { benchmarkId: string; hunt: Hunt; trials: HuntTrial[] } & ReviewAction) {
  const { t } = useTranslation();
  return (
    <div className={clsx(table.table, styles.trials)} role="table" aria-label={t('console.analysis.trials')}>
      <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
        <span role="columnheader">{t('console.analysis.column.run')}</span>
        <span role="columnheader">{t('console.analysis.column.entrant')}</span>
        <span role="columnheader">{t('console.analysis.column.verdict')}</span>
        <span role="columnheader">{t('console.analysis.column.facets')}</span>
        <span role="columnheader">{t('console.analysis.column.firstStep')}</span>
        <span role="columnheader">{t('console.analysis.action')}</span>
      </div>
      {trials.map(trial => <HuntTrialRow key={trial.run.id} benchmarkId={benchmarkId} hunt={hunt} trial={trial} analysis={analysis} onReview={onReview} />)}
    </div>
  );
}

function HuntTrialRow({ benchmarkId, hunt, trial, analysis, onReview }: { benchmarkId: string; hunt: Hunt; trial: HuntTrial } & ReviewAction) {
  const { t } = useTranslation();
  const { run } = trial;
  const nameOf = (facetId: string) => {
    const facet = hunt.facets.find(candidate => candidate.id === facetId);
    if (!facet) {
      throw new Error(`The hunt ${hunt.id} has no facet ${facetId}`);
    }
    return facet.name;
  };
  const markedOnly = trial.markedFacets.filter(facetId => !trial.confirmedFacets.includes(facetId));
  return (
    <div className={table.row} role="row">
      <span role="cell" className={styles.run}>
        <LocaleLink to={consoleRunPath(benchmarkId, run.id, { tab: 'hunts', hunt: hunt.id, analysis })} className="t-label">{run.task.title}</LocaleLink>
        <span className="t-mono c-muted">{run.id}</span>
        <span className="t-micro c-muted">{t('console.runs.attempt', { attempt: run.attempt })}</span>
      </span>
      <span role="cell" className={styles.entrant}><ModelLabel model={run.model} /><span className="t-small c-muted">{run.harness.name}</span></span>
      <span role="cell" className={styles.status}>
        <Tag dashed={trial.verdict === 'unread'}>{t(`console.analysis.verdict.${trial.verdict}`)}</Tag>
        {trial.recheck && <span className="t-micro c-muted">{t('console.analysis.source.recheck')}</span>}
        {trial.verdict !== 'unread' && <span className="t-micro c-muted">{trial.review?.account ?? t('console.analysis.source.recorded')}</span>}
      </span>
      <span role="cell" className={styles.tags}>
        {trial.confirmedFacets.length === 0 && <span className="t-small c-muted">{t('console.analysis.unassigned')}</span>}
        {trial.confirmedFacets.map(facetId => <Tag key={facetId}>{nameOf(facetId)}</Tag>)}
        {markedOnly.map(facetId => <span key={facetId} className="t-micro c-muted">{t('console.analysis.markedOnly', { name: nameOf(facetId) })}</span>)}
      </span>
      <span role="cell">
        {trial.firstStep !== undefined
          ? <TextLink className="t-micro" to={consoleRunPath(benchmarkId, run.id, { tab: 'trajectory', step: trial.firstStep, hunt: hunt.id, analysis })}>{t('console.analysis.step', { step: trial.firstStep })}</TextLink>
          : <span className="t-micro c-muted">{t('console.analysis.source.random')}</span>}
      </span>
      <span role="cell">{onReview
        ? <SmallPill onClick={() => onReview(run.id)}>{trial.verdict === 'unread' ? t('console.analysis.review') : t('console.analysis.revisit')}</SmallPill>
        : <TextLink className="t-label" to={consoleRunPath(benchmarkId, run.id, { tab: 'hunts', hunt: hunt.id, analysis })}>{t('console.analysis.details')}</TextLink>}</span>
    </div>
  );
}
