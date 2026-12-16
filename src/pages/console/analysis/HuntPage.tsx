import { Suspense, useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useConsoleUser, useHuntTrials, useHunts } from '../../../api/consoleClient';
import { consoleHuntSourceValues } from '../../../api/schema';
import type { Hunt, HuntTrialQuery } from '../../../api/types';
import { FacetPanel, HuntSummary } from '../../../components/hunt/Hunt';
import { HuntTrialTable } from '../../../components/hunt/HuntTrialTable';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { useLocale } from '../../../i18n/localeContext';
import { dateTimeOf } from '../../../i18n/locales';
import { EVERY_CHOICE, searchOf } from '../../../routes/address';
import { consoleBenchmarkPath } from '../../../routes/console';
import { HUNT_TABS, HUNT_TRIAL_PAGE_SIZE, HUNT_TRIAL_PARAMS, HUNT_VERDICTS, analysisPath, huntPath, parseHuntView, type HuntView } from '../../../routes/consoleAnalysis';
import { HintedHeading, Loading, Tag } from '../../../ui/content';
import { SearchField, Select, SmallPill, TextLink } from '../../../ui/controls';
import { InfoHint } from '../../../ui/hint';
import { Pager, Tab, TabRow } from '../../../ui/navigation';
import { MergePanel } from './MergePanel';
import { AnalysisEvidence } from './AnalysisEvidence';
import { TrialReview } from './TrialReview';
import styles from './AnalysisPages.module.css';

type SectionProps = { benchmarkId: string; hunt: Hunt; view: HuntView; onChange: (next: Partial<HuntView>) => void };

export function HuntPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { benchmarkId = '', huntId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const hunt = useHunts(benchmark.id).find(candidate => candidate.id === huntId);
  if (!hunt) {
    throw new Error(`no hunt ${huntId} on ${benchmark.name}`);
  }
  const view = parseHuntView(params);
  const update = (next: Partial<HuntView>) => setParams(searchOf(HUNT_TRIAL_PARAMS, { ...view, ...next }), { replace: true, preventScrollReset: true });
  const props = { benchmarkId, hunt, view, onChange: update };
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.analysis.title'), to: analysisPath(benchmark.id) }, { label: hunt.title }]}
        title={hunt.title} lead={hunt.need}
      />
      <div className={styles.filters}>
        <Tag dashed={!hunt.converged}>{hunt.converged ? t('console.analysis.converged') : t('console.analysis.open')}</Tag>
        <InfoHint label={t('console.analysis.convergence')}>{t('console.analysis.convergenceNote')}</InfoHint>
        <span className="t-small c-muted">{t('console.analysis.rounds', { count: hunt.rounds })} · {t('console.analysis.recordedAt', { at: dateTimeOf(locale, hunt.recordedAt) })} · {t('console.analysis.version', { version: hunt.version })}</span>
      </div>
      <TabRow current={view.tab} aria-label={t('console.analysis.title')}>
        {HUNT_TABS.map(tab => <Tab key={tab} id={tab} current={view.tab} count={tab === 'trials' ? hunt.coverage.pending : undefined}
          onSelect={() => update({ tab })}>{t(`console.analysis.tab.${tab}`)}</Tab>)}
      </TabRow>
      <div role="tabpanel" className={styles.page}>
        {view.tab === 'facets' && <Questions {...props} />}
        {view.tab === 'trials' && (view.facet && !hunt.facets.some(item => item.id === view.facet)
          ? <TextLink to={huntPath(benchmarkId, hunt.id, { tab: 'trials' })}>{t('console.analysis.merge.obsolete')}</TextLink>
          : <HuntTrialsSection {...props} />)}
        {(view.tab === 'features' || view.tab === 'graph') && <AnalysisEvidence {...props} />}
      </div>
    </div>
  );
}

function Questions({ benchmarkId, hunt, view }: SectionProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const matches = hunt.facets.filter(facet => [facet.name, facet.definition, ...facet.probes.map(probe => probe.name)]
    .some(value => value.toLowerCase().includes(search.trim().toLowerCase())));
  const trialsPath = (filter: Partial<HuntView>) => huntPath(benchmarkId, hunt.id, { tab: 'trials', verdict: 'all', previous: view.previous, ...filter });
  return (
    <>
      <HuntSummary hunt={hunt} trialsPath={trialsPath} />
      <MergePanel key={hunt.id} benchmarkId={benchmarkId} hunt={hunt} />
      <section className={styles.section}>
        <div className={styles.filters}>
          <HintedHeading rank="h2" className="t-heading" title={t('console.analysis.facets')} about={t('console.analysis.precisionNote')} />
          <SearchField label={t('console.analysis.findFacet')} value={search} onChange={setSearch} />
          {hunt.coverage.pending > 0 && <TextLink className="t-label" to={trialsPath({ verdict: 'unread' })}>
            {t('console.analysis.continue', { pending: hunt.coverage.pending })}
          </TextLink>}
        </div>
        {matches.length === 0 && <p className="t-small c-muted">{t('console.analysis.noFacets')}</p>}
        {matches.map(facet => <FacetPanel key={facet.id} facet={facet} trialsPath={trialsPath} />)}
      </section>
    </>
  );
}

function HuntTrialsSection({ benchmarkId, hunt, view, onChange }: SectionProps) {
  const { t } = useTranslation();
  const canEdit = useConsoleUser().can.edit;
  const { facet, verdict, source, q, offset, probe, review, previous } = view;
  const search = useDeferredValue(q);
  const filter: HuntTrialQuery = { facet, verdict: verdict === 'all' ? undefined : verdict, source, q: search, offset, probe };
  const page = useHuntTrials(benchmarkId, hunt.id, filter, HUNT_TRIAL_PAGE_SIZE);
  const last = Math.min(offset + HUNT_TRIAL_PAGE_SIZE, page.total);
  const change = (next: Partial<HuntView>) => onChange({ offset: 0, ...next });
  const index = page.items.findIndex(trial => trial.run.id === review);
  const next = index < 0 ? undefined : page.items[index + 1]?.run.id ?? page.nextRunId;
  const active = Boolean(facet || source || probe || q || verdict !== 'unread' || offset);
  return (
    <section className={styles.section} aria-busy={search !== q}>
      <div className={styles.filters}>
        <h2 className="t-heading">{t('console.analysis.trials')}</h2>
        <span className="t-small c-muted">{t('console.analysis.queue', { ...hunt.coverage, total: page.total })}</span>
        {previous && canEdit && <SmallPill onClick={() => onChange({ review: previous })}>{t('console.analysis.previous')}</SmallPill>}
      </div>
      <div className={styles.filters}>
        <Select label={t('console.analysis.verdictFilter')} value={verdict} onChange={value => change({ verdict: value })}
          choices={HUNT_VERDICTS.map(value => ({ value, label: t(`console.analysis.verdict.${value}`) }))} />
        <Select variant="quiet" label={t('console.analysis.facetFilter')} value={facet ?? EVERY_CHOICE}
          onChange={value => change({ facet: value === EVERY_CHOICE ? undefined : value, probe: undefined })}
          choices={[{ value: EVERY_CHOICE, label: t('console.analysis.everyFacet') }, ...hunt.facets.map(item => ({ value: item.id, label: item.name }))]} />
        <Select variant="quiet" label={t('console.analysis.provenance')} value={source ?? EVERY_CHOICE}
          onChange={value => change({ source: value === EVERY_CHOICE ? undefined : value })}
          choices={[{ value: EVERY_CHOICE, label: t('console.analysis.allSources') }, ...consoleHuntSourceValues.map(value => ({ value, label: t(`console.analysis.source.${value}`) }))]} />
        <SearchField label={t('console.analysis.search')} value={q ?? ''} onChange={value => change({ q: value })} />
        {probe && <SmallPill onClick={() => change({ probe: undefined })}>{t('console.analysis.clearProbe', { probe })}</SmallPill>}
        {active && <SmallPill onClick={() => change({ facet: undefined, verdict: 'unread', source: undefined, probe: undefined, q: '' })}>{t('console.analysis.reset')}</SmallPill>}
      </div>
      {previous && !review && <p className="t-small c-muted" role="status">{t('console.analysis.saved', { id: previous })}</p>}
      {page.items.length === 0 ? <p className="t-small c-muted">{!active && hunt.coverage.pending === 0 ? t('console.analysis.done') : t('console.analysis.empty')}</p>
        : <HuntTrialTable benchmarkId={benchmarkId} hunt={hunt} trials={page.items} analysis={searchOf(HUNT_TRIAL_PARAMS, view).toString()}
          onReview={canEdit ? id => onChange({ review: id }) : undefined} />}
      {(page.total > HUNT_TRIAL_PAGE_SIZE || offset > 0) && (
        <Pager className={styles.pager} label={t('console.analysis.range', { from: Math.min(offset + 1, last), to: last, total: page.total })} atStart={offset === 0} atEnd={last >= page.total}
          onPrevious={() => change({ offset: offset - HUNT_TRIAL_PAGE_SIZE })} onNext={() => change({ offset: offset + HUNT_TRIAL_PAGE_SIZE })} />
      )}
      {review && canEdit && <Suspense fallback={<Loading />}>
        <TrialReview key={review} benchmarkId={benchmarkId} hunt={hunt} runId={review} next={next} previous={previous}
          onClose={() => onChange({ review: undefined })}
          onSave={target => onChange({ review: target, previous: review,
            offset: page.items.length === 1 && !next && verdict === 'unread' ? Math.max(0, offset - HUNT_TRIAL_PAGE_SIZE)
              : target && page.nextRunId === target && verdict === 'all' ? offset + HUNT_TRIAL_PAGE_SIZE : offset })} />
      </Suspense>}
    </section>
  );
}
