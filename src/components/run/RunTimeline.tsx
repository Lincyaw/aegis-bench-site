import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { timelineMarkValues } from '../../api/schema';
import type { TimelineLegend, TimelineStep } from '../../api/types';
import { LegendGroup, LegendRow } from '../../ui/legend';
import styles from './RunTimeline.module.css';

/** A run as a row of marks, one per agent step as the server marked it: ordinary steps, the benchmark's key action, and submissions. */
export function RunTimeline({ timeline }: { timeline: TimelineStep[] }) {
  return (
    <span className={styles.timeline} aria-hidden="true">
      {timeline.map(step => <span key={step.stepId} className={clsx(styles.mark, styles[step.mark])} />)}
    </span>
  );
}

/** The timeline as controls: each mark selects its step, and the current step stands out. */
export function RunScrubber({ timeline, current, onSelect }: { timeline: TimelineStep[]; current: number | undefined; onSelect: (stepId: number) => void }) {
  const { t } = useTranslation();
  return (
    <span className={styles.timeline}>
      {timeline.map(step => (
        <button
          key={step.stepId} type="button" className={clsx(styles.mark, styles[step.mark])} aria-current={step.stepId === current ? 'step' : undefined}
          onClick={() => onSelect(step.stepId)} aria-label={t('runs.step', { step: step.stepId })}
        />
      ))}
    </span>
  );
}

export function TimelineLegendRow({ legend }: { legend: TimelineLegend }) {
  return (
    <ul className={clsx(styles.legend, 't-micro c-faint')}>
      {timelineMarkValues.map(mark => <li key={mark}><span className={clsx(styles.mark, styles[mark])} />{legend[mark]}</li>)}
    </ul>
  );
}

/**
 * What each mark of a run's timeline means on its benchmark, as a group of a legend, each mark drawn as the timeline
 * draws it; `children` adds rows, such as the one for the step a scrubber shows being viewed.
 */
export function TimelineLegendGroup({ legend, children }: { legend: TimelineLegend; children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <LegendGroup caption={t('runs.legend.timeline')}>
      {timelineMarkValues.map(mark => <LegendRow key={mark} mark={<span className={clsx(styles.mark, styles[mark])} aria-hidden="true" />}>{legend[mark]}</LegendRow>)}
      {children}
    </LegendGroup>
  );
}

/** The row of a timeline's legend for the step being viewed, which a scrubber draws as its tallest mark. */
export function CurrentStepLegendRow() {
  const { t } = useTranslation();
  return <LegendRow mark={<span className={clsx(styles.mark, styles.currentStep)} aria-hidden="true" />}>{t('runs.legend.currentStep')}</LegendRow>;
}
