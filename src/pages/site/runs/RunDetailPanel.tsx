import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { useRun, useTrace, useTrajectoryPage, type TimelineLegend } from '../../../api/client';
import { useBenchmarkLinks } from '../../../components/benchmark/links';
import { HuggingFaceBoundary } from '../../../components/run/HuggingFace';
import { OUTCOME_LEGEND_KEY } from '../../../components/run/OutcomeLegend';
import { RunHeader } from '../../../components/run/RunDetail';
import { RunTabRow, RunViewTab } from '../../../components/run/RunTabs';
import type { TrajectorySource } from '../../../components/trajectory/TrajectoryView';
import { RESULT_TABS, RUN_TABS, defaultRunTab, type RunRecordsQuery, type RunView } from '../../../routes/runRecords';
import { Loading } from '../../../ui/content';
import styles from './RunDetailPanel.module.css';

/**
 * One run's five views: what the model received, what it produced, how it was graded, why it failed and its trajectory.
 */
export function RunDetailPanel({ benchmarkId, runId, legend, view, onView }: {
  benchmarkId: string; runId: string; legend: TimelineLegend; view: RunRecordsQuery; onView: (view: RunView) => void;
}) {
  const { t } = useTranslation();
  const links = useBenchmarkLinks(benchmarkId);
  const run = useRun(runId);
  if (run.benchmark.id !== benchmarkId || (view.run && view.task && run.task.id !== view.task)) {
    throw new Error(t('site.notFound.body'));
  }
  const tabs = run.resultsOnly ? RESULT_TABS : RUN_TABS;
  const tab = view.tab && tabs.includes(view.tab) ? view.tab : defaultRunTab(run);
  const source: TrajectorySource = { usePage: (offset, pageSize) => useTrajectoryPage(runId, offset, pageSize), useTrace: () => useTrace(runId) };
  return (
    <div className={styles.root}>
      <RunHeader run={run} />
      <RunTabRow
        run={run} tabs={tabs} current={tab} className={styles.tabs} label={t('runs.detailLabel')} labelOf={item => t(`runs.tab.${item}`)}
        onSelect={item => onView({ tab: item })}
      />
      <div className={styles.content} role="tabpanel">
        <HuggingFaceBoundary resetKey={runId}>
          <Suspense fallback={<Loading />}>
            <RunViewTab
              run={run} tab={tab} view={view} legend={legend} legendKey={OUTCOME_LEGEND_KEY} source={source} onView={onView}
              filePath={path => links.files(run.task.id, path)}
            />
          </Suspense>
        </HuggingFaceBoundary>
      </div>
    </div>
  );
}
