import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { RunDetail, TaskSummary, TrajectoryPage } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import type { BenchmarkLinks } from '../../routes/benchmarkLinks';
import { TextLink } from '../../ui/controls';
import { GoArrowIcon } from '../../ui/icons';
import { CombinationLabel } from '../model/ModelBadge';
import { OutcomeBadge } from '../run/Outcome';
import { PassRateText } from '../run/RunRecords';
import { RunTimeline } from '../run/RunTimeline';
import { AtifStepSummary } from '../trajectory/AtifStep';
import styles from './LandingExamples.module.css';

/** A task opens all of its runs, even if the home page shows only a selection of tasks. */
export function TaskExamples({ tasks, links }: { tasks: TaskSummary[]; links: BenchmarkLinks }) {
  const { t } = useTranslation();
  return (
    <div className={styles.tasks}>
      {tasks.map(task => (
        <LocaleLink key={task.id} className={styles.task} to={links.runs({ task: task.id })}>
          <span className={clsx(styles.subject, 't-label')}><span className="t-mono c-faint">{task.id}</span>{task.title}</span>
          <span className="t-small c-muted">{t('runs.tally', task.tally)}</span>
          <span className="t-small"><PassRateText rate={task.passRate} /></span>
          <span className={clsx(styles.action, 't-small')}>{t('benchmarkSite.run')}<GoArrowIcon /></span>
        </LocaleLink>
      ))}
      {tasks.length === 0 && <p className="t-small c-muted">{t('runs.noTasks')}</p>}
      <TextLink className="t-small" to={links.runs()}>{t('benchmarkSite.allTasks')}</TextLink>
    </div>
  );
}

/** Every preview row links to the same step in the full trajectory. */
export function TrajectoryExample({ run, page, links }: { run: RunDetail; page: TrajectoryPage; links: BenchmarkLinks }) {
  const { t } = useTranslation();
  const trajectory = (step?: number) => links.runs({ task: run.task.id, run: run.id, tab: 'trajectory', step });
  return (
    <section className={styles.example} aria-label={t('benchmarkSite.example')}>
      <header className={styles.start}>
        <LocaleLink className={clsx(styles.subject, 't-label')} to={links.runs({ task: run.task.id })}>
          <span className="t-mono c-faint">{run.task.id}</span>{run.task.title}
        </LocaleLink>
        <div className={styles.row}><CombinationLabel model={run.model} harness={run.harness} /><OutcomeBadge outcome={run.outcome} /></div>
      </header>
      {page.items.map(step => (
        <LocaleLink key={step.step_id} to={trajectory(step.step_id)} className={styles.step}>
          <AtifStepSummary step={step} mark={run.timeline.find(entry => entry.stepId === step.step_id)?.mark} />
          <GoArrowIcon />
        </LocaleLink>
      ))}
      <div className={clsx(styles.row, styles.end)}>
        <span className={clsx(styles.timeline, 't-micro c-muted')}><RunTimeline timeline={run.timeline} />{t('benchmarks.steps', { count: page.total })}</span>
        <TextLink className="t-small" to={trajectory()}>{t('benchmarks.openTrajectory')}</TextLink>
      </div>
    </section>
  );
}
