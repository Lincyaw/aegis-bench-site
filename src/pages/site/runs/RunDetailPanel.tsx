import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { usePublicGradingEvidence, useRun, useTrace, useTrajectoryPage, type TimelineLegend } from '../../../api/client';
import type { RunDetail } from '../../../api/types';
import { useBenchmarkLinks } from '../../../components/benchmark/links';
import { HuggingFaceBoundary } from '../../../components/run/HuggingFace';
import { OUTCOME_LEGEND_KEY } from '../../../components/run/OutcomeLegend';
import { InputTab, RunHeader } from '../../../components/run/RunDetail';
import { RunTabRow, RunViewTab } from '../../../components/run/RunTabs';
import { RunTrafficTab } from '../../../components/run/RunTrafficTab';
import { RunUsageTab } from '../../../components/run/RunUsage';
import type { TrajectorySource } from '../../../components/trajectory/TrajectoryView';
import { PUBLIC_RUN_TABS, RESULT_TABS, RUN_TABS, defaultRunTab, type RunRecordsQuery, type RunView } from '../../../routes/runRecords';
import { Loading } from '../../../ui/content';
import { NARROW_QUERY, useMediaQuery } from '../../../ui/media';
import styles from './RunDetailPanel.module.css';
import { TaskFilesDrawer } from './TaskFilesDrawer';

function PublishedTraffic({ run, view, onView, filePath }: {
  run: RunDetail; view: RunView; onView: (view: RunView) => void; filePath: (path: string) => string;
}) {
  const evidence = usePublicGradingEvidence(run.id);
  return <RunTrafficTab run={run} view={view} onView={onView} filePath={filePath} evidence={evidence} />;
}

/**
 * The views available for this release and the selected run.
 */
export function RunDetailPanel({ benchmarkId, runId, legend, view, onView }: {
  benchmarkId: string; runId: string; legend: TimelineLegend; view: RunRecordsQuery; onView: (view: RunView) => void;
}) {
  const { t } = useTranslation();
  const links = useBenchmarkLinks(benchmarkId);
  const narrow = useMediaQuery(NARROW_QUERY);
  const run = useRun(runId);
  if (run.benchmark.id !== benchmarkId || (view.run && view.task && run.task.id !== view.task)) {
    throw new Error(t('site.notFound.body'));
  }
  const { resources } = run.metrics;
  const tabs: readonly RunView['tab'][] = run.resultsOnly ? RESULT_TABS : resources ? PUBLIC_RUN_TABS : RUN_TABS;
  const tab = view.tab && tabs.includes(view.tab) ? view.tab : defaultRunTab(run);
  const filePath = (path: string) => links.files(run.task.id, path);
  const source: TrajectorySource = { usePage: (offset, pageSize) => useTrajectoryPage(runId, offset, pageSize), useTrace: () => useTrace(runId) };
  const content = () => {
    if (tab === 'usage') {
      return resources && <RunUsageTab run={{ usage: resources, metrics: run.metrics }} onStep={step => onView({ tab: 'trajectory', step })} />;
    }
    if (tab === 'input' && run.previewTaskFiles) {
      return <InputTab key={run.id} run={run} filePath={filePath} instructionAction={<TaskFilesDrawer benchmarkId={benchmarkId} taskId={run.task.id} />} />;
    }
    if (run.publicEvidence && (tab === 'grading' || (tab === 'failure' && run.failure))) {
      return <PublishedTraffic key={run.id} run={run} view={{ ...view, tab }} onView={onView} filePath={filePath} />;
    }
    return <RunViewTab run={run} tab={tab} view={view} legend={legend} legendKey={OUTCOME_LEGEND_KEY} source={source} onView={onView} filePath={filePath} />;
  };
  return (
    <div className={styles.root}>
      <RunHeader key={run.id} run={run} narrow={narrow} byModel={view.by === 'model'} onTrajectory={() => onView({ tab: 'trajectory' })} />
      <RunTabRow
        run={run} tabs={tabs} current={tab} className={styles.tabs} label={t('runs.detailLabel')} compact={narrow}
        labelOf={item => item === 'usage' ? t('console.run.tab.usage') : narrow && item === 'failure' ? t('runs.shortFailure') : t(`runs.tab.${item}`)}
        onSelect={item => onView({ tab: item })}
      />
      <div className={styles.content} role="tabpanel">
        <HuggingFaceBoundary resetKey={runId}>
          <Suspense fallback={<Loading />}>{content()}</Suspense>
        </HuggingFaceBoundary>
      </div>
    </div>
  );
}
