import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { useHuntGraph, useHuntMapping, useHuntMeasurements } from '../../../api/consoleClient';
import type { Hunt, HuntMeasurements } from '../../../api/types';
import { HuntFeatures } from '../../../components/hunt/HuntFeatures';
import { GraphSummary, StepMapping } from '../../../components/hunt/HuntGraph';
import { HuggingFaceBoundary } from '../../../components/run/HuggingFace';
import { EVERY_CHOICE, searchOf } from '../../../routes/address';
import { HUNT_TRIAL_PARAMS, type HuntView } from '../../../routes/consoleAnalysis';
import { consoleRunReplayPath } from '../../../routes/consoleReplay';
import { consoleRunPath } from '../../../routes/consoleRuns';
import { Loading } from '../../../ui/content';
import { SearchField, Select, SmallPill } from '../../../ui/controls';
import styles from './AnalysisPages.module.css';

type Props = { benchmarkId: string; hunt: Hunt; view: HuntView; onChange: (next: Partial<HuntView>) => void };

export function AnalysisEvidence(props: Props) {
  const { t } = useTranslation();
  const { benchmarkId, hunt, view, onChange } = props;
  const { runs, features } = useHuntMeasurements(benchmarkId, hunt.id);
  if (view.tab === 'graph') {
    return <GraphView {...props} runs={runs.filter(run => run.replayable)} />;
  }
  const selected = view.batch ? runs.filter(run => run.batch === view.batch) : runs;
  const query = view.featureSearch?.trim().toLowerCase() ?? '';
  const matches = features.filter(feature => [feature.name, feature.operator, feature.input].some(value => value.toLowerCase().includes(query)));
  return (
    <section className={styles.section}>
      <div className={styles.filters}>
        <SearchField label={t('console.analysis.feature.search')} value={view.featureSearch ?? ''} onChange={featureSearch => onChange({ featureSearch, feature: undefined })} />
        <Select label={t('console.analysis.feature.batch')} value={view.batch ?? EVERY_CHOICE}
          choices={[{ label: t('console.analysis.feature.all'), value: EVERY_CHOICE }, ...[...new Set(runs.map(run => run.batch))].map(value => ({ value, label: value }))]}
          onChange={batch => onChange({ batch: batch === EVERY_CHOICE ? undefined : batch })} />
        <span className="t-small c-muted">{t('console.analysis.feature.scope', { selected: selected.length, total: runs.length })}</span>
      </div>
      <HuntFeatures features={matches} runs={selected} selected={view.feature} onSelect={feature => onChange({ feature })}
        runPath={id => consoleRunPath(benchmarkId, id, { tab: 'hunts', hunt: hunt.id, analysis: searchOf(HUNT_TRIAL_PARAMS, view).toString() })} />
    </section>
  );
}

function GraphView({ benchmarkId, hunt, view, onChange, runs }: Props & { runs: HuntMeasurements['runs'] }) {
  const { t } = useTranslation();
  const graph = useHuntGraph(benchmarkId, hunt.id);
  const run = runs.find(item => item.runId === view.mapping);
  return (
    <>
      <GraphSummary graph={graph} />
      {runs.length > 0 && <section className={styles.section}>
        <h2 className="t-heading">{t('console.analysis.graph.mapping')}</h2>
        <div className={styles.filters}>
          <Select label={t('console.analysis.column.run')} value={run?.runId ?? EVERY_CHOICE}
            choices={[{ label: t('console.analysis.graph.choose'), value: EVERY_CHOICE }, ...runs.map(({ runId }) => ({ label: runId, value: runId }))]}
            onChange={value => onChange({ mapping: value === EVERY_CHOICE ? undefined : value, tool: '' })} />
          {run && <span className="t-mono c-muted">{run.batch}</span>}
          {!run && <SmallPill onClick={() => onChange({ mapping: runs[0].runId })}>{t('console.analysis.graph.first')}</SmallPill>}
        </div>
        {run && <HuggingFaceBoundary resetKey={run.runId}>
          <Suspense fallback={<Loading />}>
            <MappingDetails benchmarkId={benchmarkId} hunt={hunt} view={view} onChange={onChange} runId={run.runId} />
          </Suspense>
        </HuggingFaceBoundary>}
      </section>}
    </>
  );
}

function MappingDetails({ benchmarkId, hunt, view, onChange, runId }: Props & { runId: string }) {
  const { t } = useTranslation();
  const mapping = useHuntMapping(benchmarkId, hunt.id, runId);
  return (
    <>
      <SearchField label={t('console.analysis.graph.search')} value={view.tool ?? ''} onChange={tool => onChange({ tool })} />
      <StepMapping mapping={mapping} search={view.tool ?? ''} replayPath={step => consoleRunReplayPath(benchmarkId, runId, { step })}
        stepPath={step => consoleRunPath(benchmarkId, runId, { tab: 'trajectory', step, hunt: hunt.id, analysis: searchOf(HUNT_TRIAL_PARAMS, view).toString() })} />
    </>
  );
}
