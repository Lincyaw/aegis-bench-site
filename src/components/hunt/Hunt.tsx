import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { Hunt, HuntFacet } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { useLocale } from '../../i18n/localeContext';
import { dateTimeOf } from '../../i18n/locales';
import { huntPath, type HuntView } from '../../routes/consoleAnalysis';
import { FactList, Tag } from '../../ui/content';
import content from '../../ui/content.module.css';
import { TextLink } from '../../ui/controls';
import { InfoHint } from '../../ui/hint';
import table from '../../ui/table.module.css';
import { NO_VALUE, formatRate } from '../result/presentation';
import styles from './Hunt.module.css';

export function HuntCard({ benchmarkId, hunt }: { benchmarkId: string; hunt: Hunt }) {
  const { t } = useTranslation();
  const locale = useLocale();
  return (
    <li>
      <article className={clsx(content.panel, styles.hunt)}>
        <span className={styles.huntHead}>
          <LocaleLink className="t-heading" to={huntPath(benchmarkId, hunt.id)}>{hunt.title}</LocaleLink>
          <Tag dashed={!hunt.converged}>{hunt.converged ? t('console.analysis.converged') : t('console.analysis.open')}</Tag>
          <InfoHint label={t('console.analysis.convergence')}>{t('console.analysis.convergenceNote')}</InfoHint>
          <span className="t-micro c-faint">{t('console.analysis.rounds', { count: hunt.rounds })} · {t('console.analysis.recordedAt', { at: dateTimeOf(locale, hunt.recordedAt) })}</span>
        </span>
        <span className="t-body">{hunt.need}</span>
        <span className="t-small c-muted">
          {t('console.analysis.figures', { trajectories: hunt.coverage.trajectories, read: hunt.coverage.read, marked: hunt.coverage.marked, found: hunt.found })}
        </span>
        <span className={styles.facetNames}>{hunt.facets.map(facet => <Tag key={facet.id}>{facet.name}</Tag>)}</span>
        <div className={styles.huntHead}>
          <TextLink className="t-label" to={huntPath(benchmarkId, hunt.id)}>{t('console.analysis.details')}</TextLink>
          <TextLink className="t-label" to={huntPath(benchmarkId, hunt.id, { tab: 'trials', verdict: hunt.coverage.pending ? 'unread' : 'reviewed' })}>
            {hunt.coverage.pending ? t('console.analysis.continue', { pending: hunt.coverage.pending }) : t('console.analysis.verdict.reviewed')}
          </TextLink>
        </div>
      </article>
    </li>
  );
}

type TrialsPath = (filter: Partial<HuntView>) => string;

export function HuntSummary({ hunt, trialsPath }: { hunt: Hunt; trialsPath: TrialsPath }) {
  const { t } = useTranslation();
  const { coverage, calibration } = hunt;
  return (
    <section className={styles.summary} aria-label={t('console.analysis.details')}>
      <FactList layout="stacked" facts={[
        { label: t('console.analysis.stats.found'), value: <TextLink to={trialsPath({ verdict: 'confirmed' })}>{hunt.found}</TextLink> },
        { label: t('console.analysis.stats.read'), value: <TextLink to={trialsPath({ verdict: 'reviewed' })}>{coverage.read}</TextLink> },
        { label: t('console.analysis.stats.marked'), value: <TextLink to={trialsPath({ source: 'marked' })}>{coverage.marked}</TextLink> },
        { label: t('console.analysis.verdict.unread'), value: <TextLink to={trialsPath({ verdict: 'unread' })}>{coverage.pending}</TextLink> },
        { label: t('console.analysis.sampleRate'), value: coverage.randomReads ? formatRate(coverage.randomFinds / coverage.randomReads) : NO_VALUE },
        { label: t('console.analysis.stats.missUpper'), value: coverage.missShareUpper === undefined ? NO_VALUE : formatRate(coverage.missShareUpper) },
      ]} />
      <div className={clsx(styles.huntHead, 't-small c-muted')}>
        <TextLink to={trialsPath({ source: 'random' })}>{t('console.analysis.sample', { reads: coverage.randomReads, finds: coverage.randomFinds })}</TextLink>
        <InfoHint label={t('console.analysis.method')} caption={t('console.analysis.method')}>{t('console.analysis.stats.missNote')}</InfoHint>
        {calibration.agreement !== undefined && <span className={styles.calibration}>
          {t('console.analysis.calibration', { pairs: calibration.pairs, agreement: formatRate(calibration.agreement) })}
          <InfoHint label={t('console.analysis.calibrationName')}>{t('console.analysis.calibrationNote')}</InfoHint>
        </span>}
      </div>
      <div className={clsx(styles.huntHead, 't-small')}>
        <span>{t('console.analysis.dedupe', { found: hunt.found, overlap: coverage.overlap })}</span>
        {coverage.overlap > 0 && <TextLink to={trialsPath({ source: 'overlap' })}>{t('console.analysis.source.overlap')}</TextLink>}
      </div>
    </section>
  );
}

/** Probe positions can repeat within a trajectory. Each rate uses distinct reviewed trajectories for this probe. */
export function FacetPanel({ facet, trialsPath }: { facet: HuntFacet; trialsPath: TrialsPath }) {
  const { t } = useTranslation();
  const path = (filter: Partial<HuntView>) => trialsPath({ facet: facet.id, ...filter });
  return (
    <article className={clsx(content.panel, styles.facet)}>
      <header className={styles.facetHead}>
        <h3 className="t-label">{facet.name}</h3>
        {facet.edge && <Tag>{t(`console.analysis.edge.${facet.edge}`)}</Tag>}
        <TextLink className={clsx(styles.facetCounts, 't-micro c-muted')} to={path({})}>{t('console.analysis.facetCounts', { found: facet.found, marked: facet.marked })}</TextLink>
      </header>
      <p className="t-small">{facet.definition}</p>
      <p className="t-micro c-muted">{t('console.analysis.excludes', { excludes: facet.excludes })}</p>
      <div className={clsx(styles.huntHead, 't-small')}>
        <TextLink to={path({ source: 'marked', verdict: 'confirmed' })}>{t('console.analysis.afterHit', { found: facet.markedFinds })}</TextLink>
        <TextLink to={path({ source: 'random', verdict: 'confirmed' })}>{t('console.analysis.fromRandom', { found: facet.randomFinds })}</TextLink>
        {facet.otherFinds > 0 && <span>{t('console.analysis.fromOther', { found: facet.otherFinds })}</span>}
      </div>
      <div className={clsx(styles.huntHead, 't-small c-muted')}>
        <TextLink to={path({ source: 'marked', verdict: 'unread' })}>{t('console.analysis.unreadMarks', { pending: facet.unread })}</TextLink>
        <TextLink to={path({ source: 'recorded', verdict: 'confirmed' })}>{t('console.analysis.readerCount', { found: facet.found - facet.manualFinds })}</TextLink>
        <TextLink to={path({ source: 'manual', verdict: 'confirmed' })}>{t('console.analysis.manualCount', { found: facet.manualFinds })}</TextLink>
        <InfoHint label={t('console.analysis.provenance')}>{t('console.analysis.sourceNote')}</InfoHint>
      </div>
      <div className={clsx(table.table, styles.probes)} role="table" aria-label={facet.name}>
        <div className={clsx(table.row, table.head, 't-micro c-muted')} role="row">
          {(['name', 'kind', 'hits', 'read', 'found', 'precision', 'unread'] as const).map(key => <span role="columnheader" key={key}>{t(`console.analysis.probe.${key}`)}</span>)}
        </div>
        {facet.probes.map(probe => (
          <div key={probe.name} className={table.row} role="row">
            <span role="cell" className={styles.probeName}>
              <LocaleLink className="t-mono" to={path({ probe: probe.name })}>{probe.name}</LocaleLink>
              <span className="t-micro c-muted">{t('console.analysis.positions', { positions: probe.positions })}</span>
            </span>
            <span role="cell" className="t-small c-muted">{probe.kind}</span>
            <span role="cell" className="t-numeric">{probe.hits}</span>
            <span role="cell" className="t-numeric c-muted">{probe.read}</span>
            <span role="cell" className="t-numeric c-muted">{probe.found}</span>
            <span role="cell" className="t-numeric">
              {probe.precision === undefined || !probe.precisionInterval ? NO_VALUE : t('console.analysis.precision', {
                value: formatRate(probe.precision), lower: formatRate(probe.precisionInterval[0]), upper: formatRate(probe.precisionInterval[1]),
              })}
              <span className={clsx(styles.mobileCounts, 't-micro c-muted')}>{t('console.analysis.probeCounts', probe)}</span>
            </span>
            <span role="cell" className="t-numeric c-muted">{probe.unread}</span>
          </div>
        ))}
      </div>
    </article>
  );
}
