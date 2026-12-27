import type { MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { RunDetail, TimelineLegend } from '../../api/types';
import type { RunTab, RunView } from '../../routes/runRecords';
import { NARROW_QUERY, REDUCED_MOTION_QUERY, navHeight } from '../../ui/media';
import { Tab, TabRow } from '../../ui/navigation';
import { TrajectoryView, type TrajectorySource } from '../trajectory/TrajectoryView';
import { FailureTab, GradingTab, InputTab, OutputTab } from './RunDetail';

/** The tabs of a run with the size of what each holds; the public site shows the five views, the console adds its own. */
export function RunTabRow<Tabs extends string>({ run, tabs, current, label, labelOf, onSelect, className, compact }: {
  run: RunDetail; tabs: readonly Tabs[]; current: Tabs; label: string; labelOf: (tab: Tabs) => string; onSelect: (tab: Tabs) => void; className?: string; compact?: boolean;
}) {
  const { t } = useTranslation();
  const counts: Partial<Record<string, string | number>> = compact ? {
    grading: run.grading.total,
    failure: run.failure?.failedChecks.length,
    trajectory: run.metrics.steps,
  } : {
    grading: t('runs.grading.checkCount', { count: run.grading.total }),
    failure: run.failure && t('runs.grading.checkCount', { count: run.failure.failedChecks.length }),
    trajectory: t('benchmarks.steps', { count: run.metrics.steps }),
  };
  // Measure before a shorter tab can clamp the scroll position. A step or check link manages its own destination.
  const revealStart = ({ currentTarget: row, target }: MouseEvent<HTMLDivElement>) => {
    if (!(target instanceof Element) || !target.closest('[role="tab"][aria-selected="false"]')) {
      return;
    }
    const panel = row.nextElementSibling;
    const pane = row.closest('[role="region"]');
    if (!pane || !(panel instanceof HTMLElement) || !panel.matches('[role="tabpanel"]')) {
      return;
    }
    const narrow = matchMedia(NARROW_QUERY).matches;
    const bounds = narrow ? { top: navHeight(), bottom: window.innerHeight } : pane.getBoundingClientRect();
    const { top, bottom } = row.getBoundingClientRect();
    // Scroll offsets settle on whole pixels, while a line of type can end at a fractional coordinate.
    if (top - bounds.top > 1) {
      panel.style.removeProperty('--pinned-room');
      return;
    }
    const covered = Math.floor(bottom - panel.getBoundingClientRect().top);
    panel.style.setProperty('--pinned-room', `${Math.max(0, bounds.bottom - bottom)}px`);
    if (covered > 0) {
      const scroller = narrow ? window : pane;
      scroller.scrollBy({ top: -covered, behavior: matchMedia(REDUCED_MOTION_QUERY).matches ? 'auto' : 'smooth' });
    }
  };
  return (
    <TabRow current={current} className={className} role="tablist" aria-label={label} onClickCapture={revealStart}>
      {tabs.map(tab => <Tab key={tab} id={tab} current={current} count={counts[tab]} onSelect={() => onSelect(tab)}>{labelOf(tab)}</Tab>)}
    </TabRow>
  );
}

/**
 * The content of one of a run's five views; the trajectory is the run's largest record, so it is read only when its tab
 * opens. `legendKey` is where the browser keeps that the reader has seen the trajectory's legend.
 */
export function RunViewTab({ run, tab, view, legend, legendKey, source, filePath, constructionPath, onView }: {
  run: RunDetail; tab: RunTab; view: Omit<RunView, 'tab'>; legend: TimelineLegend; legendKey: string; source: TrajectorySource;
  filePath: (path: string) => string; constructionPath?: (trafficClass: string) => string; onView: (view: RunView) => void;
}) {
  const onStep = (step: number) => onView({ tab: 'trajectory', step });
  const onCheck = (check: string | undefined) => onView({ tab: 'grading', check });
  switch (tab) {
    case 'input': return <InputTab key={run.id} run={run} filePath={filePath} />;
    case 'output': return <OutputTab key={run.id} run={run} onStep={onStep} file={view.file} onFile={file => onView({ tab: 'output', file })} />;
    case 'grading': return <GradingTab key={run.id} run={run} filePath={filePath} constructionPath={constructionPath} check={view.check} onCheck={onCheck} />;
    case 'failure': return <FailureTab key={run.id} run={run} onCheck={onCheck} onStep={onStep} />;
    case 'trajectory': return (
      <TrajectoryView
        key={run.id}
        source={source} display={view.display ?? 'steps'}
        position={{ step: view.step, span: view.span, traceFrom: view.traceFrom, traceTo: view.traceTo }}
        onView={(position, display) => onView({ tab: 'trajectory', ...position, display })}
        timeline={run.timeline} legend={legend} legendKey={legendKey} evidence={run.failure?.review?.evidenceSteps ?? []}
      />
    );
  }
}
