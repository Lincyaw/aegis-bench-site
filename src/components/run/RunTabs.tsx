import { useTranslation } from 'react-i18next';
import type { RunDetail, TimelineLegend } from '../../api/types';
import type { RunTab, RunView } from '../../routes/runRecords';
import { Tab, TabRow } from '../../ui/navigation';
import { TrajectoryView, type TrajectorySource } from '../trajectory/TrajectoryView';
import { FailureTab, GradingTab, InputTab, OutputTab } from './RunDetail';

/** The tabs of a run with the size of what each holds; the public site shows the five views, the console adds its own. */
export function RunTabRow<Tabs extends string>({ run, tabs, current, label, labelOf, onSelect, className }: {
  run: RunDetail; tabs: readonly Tabs[]; current: Tabs; label: string; labelOf: (tab: Tabs) => string; onSelect: (tab: Tabs) => void; className?: string;
}) {
  const { t } = useTranslation();
  const counts: Partial<Record<string, string>> = {
    grading: t('runs.grading.checkCount', { count: run.grading.total }),
    failure: run.failure && t('runs.grading.checkCount', { count: run.failure.failedChecks.length }),
    trajectory: t('benchmarks.steps', { count: run.metrics.steps }),
  };
  return (
    <TabRow current={current} className={className} role="tablist" aria-label={label}>
      {tabs.map(tab => <Tab key={tab} id={tab} current={current} count={counts[tab]} onSelect={() => onSelect(tab)}>{labelOf(tab)}</Tab>)}
    </TabRow>
  );
}

/**
 * The content of one of a run's five views; the trajectory is the run's largest record, so it is read only when its tab
 * opens. `legendKey` is where the browser keeps that the reader has seen the trajectory's legend.
 */
export function RunViewTab({ run, tab, view, legend, legendKey, source, filePath, constructionPath, onView }: {
  run: RunDetail; tab: RunTab; view: Pick<Partial<RunView>, 'step' | 'check' | 'file' | 'display'>; legend: TimelineLegend; legendKey: string; source: TrajectorySource;
  filePath: (path: string) => string; constructionPath?: (trafficClass: string) => string; onView: (view: RunView) => void;
}) {
  const onStep = (step: number) => onView({ tab: 'trajectory', step });
  const onCheck = (check: string | undefined) => onView({ tab: 'grading', check });
  switch (tab) {
    case 'input': return <InputTab run={run} filePath={filePath} />;
    case 'output': return <OutputTab run={run} onStep={onStep} file={view.file} onFile={file => onView({ tab: 'output', file })} />;
    case 'grading': return <GradingTab key={run.id} run={run} filePath={filePath} constructionPath={constructionPath} check={view.check} onCheck={onCheck} />;
    case 'failure': return <FailureTab run={run} onCheck={onCheck} onStep={onStep} />;
    case 'trajectory': return (
      <TrajectoryView
        key={run.id}
        source={source} display={view.display ?? 'steps'} onDisplay={display => onView({ tab: 'trajectory', step: view.step, display })}
        timeline={run.timeline} legend={legend} legendKey={legendKey} evidence={run.failure?.review?.evidenceSteps ?? []}
        selected={view.step} onSelect={step => onView({ tab: 'trajectory', step, display: view.display })}
      />
    );
  }
}
