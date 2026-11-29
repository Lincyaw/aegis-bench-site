import { clsx } from 'clsx';
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TimelineLegend, TimelineStep, TrajectoryPage } from '../../api/types';
import { TRAJECTORY_PAGE_SIZE, trajectoryPageStartOf } from '../../routes/runRecords';
import { ArrowIcon, IconButton } from '../../ui/controls';
import { InfoHint } from '../../ui/hint';
import { Pager } from '../../ui/navigation';
import { OutcomeLegend } from '../run/OutcomeLegend';
import { CurrentStepLegendRow, RunScrubber, TimelineLegendGroup } from '../run/RunTimeline';
import { AtifFields, AtifStepSummary } from './AtifStep';
import styles from './TrajectoryView.module.css';

/** Where the view reads one page of the run's trajectory from: the public site's API or the console's. */
export interface TrajectorySource {
  usePage: (offset: number, pageSize: number) => TrajectoryPage;
}

/**
 * The ATIF trajectory as the run's timeline of marks and a list of its steps a page at a time; selecting either opens
 * that step, every field as the trajectory records it, turning the list to its page.
 */
export function TrajectoryView({ source, timeline, legend, legendKey, evidence, selected, onSelect }: {
  source: TrajectorySource;

  /** The run's agent steps as the server marked them */
  timeline: TimelineStep[];

  legend: TimelineLegend;

  /** Where the browser keeps that the reader has seen the legend of the timeline's marks */
  legendKey: string;

  /** Step ids the failure review relies on; they are marked in the list */
  evidence: number[];

  selected: number | undefined;
  onSelect: (stepId: number | undefined) => void;
}) {
  const { t } = useTranslation();
  // The list turns to the page holding a newly selected step, and stays there when the step closes.
  const [pageStart, setPageStart] = useState(selected === undefined ? 0 : trajectoryPageStartOf(selected));
  const [followed, setFollowed] = useState(selected);
  if (selected !== followed) {
    setFollowed(selected);
    if (selected !== undefined) {
      setPageStart(trajectoryPageStartOf(selected));
    }
  }
  // The page in view stays until the next one arrives.
  const page = source.usePage(useDeferredValue(pageStart), TRAJECTORY_PAGE_SIZE);
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const { items: _items, total: _total, ...trajectoryFields } = page;
  const firstShown = page.items[0]?.step_id;
  const lastShown = page.items.at(-1)?.step_id;
  const selectedRow = useRef<HTMLLIElement>(null);
  useEffect(() => {
    selectedRow.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selected, firstShown]);
  const stepIds = timeline.map(step => step.stepId);
  const position = stepIds.indexOf(selected ?? -1);
  const go = (offset: number) => onSelect(stepIds[Math.min(stepIds.length - 1, Math.max(0, (position < 0 ? 0 : position) + offset))]);
  const turnTo = (start: number) => {
    setPageStart(start);
    onSelect(undefined);
  };
  return (
    <div className={styles.view}>
      {timeline.length > 0 && (
        <div className={styles.controls}>
          <IconButton label={t('runs.previousStep')} onClick={() => go(-1)}><ArrowIcon direction="left" /></IconButton>
          <IconButton label={t('runs.nextStep')} onClick={() => go(1)}><ArrowIcon direction="right" /></IconButton>
          <RunScrubber timeline={timeline} current={selected} onSelect={onSelect} />
          <span className={clsx(styles.position, 't-micro c-muted')}>{selected === undefined ? t('runs.stepCount', { count: page.total }) : t('runs.stepOf', { step: selected, count: page.total })}</span>
          <OutcomeLegend storageKey={legendKey}>
            <TimelineLegendGroup legend={legend}><CurrentStepLegendRow /></TimelineLegendGroup>
          </OutcomeLegend>
        </div>
      )}
      <ol className={styles.steps}>
        {page.items.map(step => {
          const open = step.step_id === selected;
          return (
            <li key={step.step_id} ref={open ? selectedRow : undefined} className={clsx(styles.step, evidence.includes(step.step_id) && styles.evidence)}>
              <button type="button" className={styles.stepHead} onClick={() => onSelect(open ? undefined : step.step_id)} aria-expanded={open}>
                <AtifStepSummary step={step} mark={timeline.find(entry => entry.stepId === step.step_id)?.mark} />
              </button>
              {open && <div className={styles.detail}><AtifFields record={step} /></div>}
            </li>
          );
        })}
      </ol>
      {page.total > TRAJECTORY_PAGE_SIZE && (
        <Pager
          label={t('runs.stepRange', { from: firstShown, to: lastShown, total: page.total })}
          atStart={pageStart === 0} atEnd={pageStart + TRAJECTORY_PAGE_SIZE >= page.total}
          onPrevious={() => turnTo(pageStart - TRAJECTORY_PAGE_SIZE)} onNext={() => turnTo(pageStart + TRAJECTORY_PAGE_SIZE)}
        />
      )}
      <div className={styles.facts}>
        <button type="button" className={clsx(styles.factsHead, 't-mono c-faint')} aria-expanded={fieldsOpen} onClick={() => setFieldsOpen(!fieldsOpen)}>{page.schema_version}</button>
        <InfoHint label={t('ui.about', { subject: t('runs.tab.trajectory') })}>{t('runs.trajectoryNote')}</InfoHint>
      </div>
      {fieldsOpen && <AtifFields record={trajectoryFields} />}
    </div>
  );
}

