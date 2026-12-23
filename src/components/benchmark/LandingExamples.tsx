import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { MAX_COMPARED_RUNS } from '../../api/constraints';
import type { RunDetail, TaskPage, TaskRuns, TaskSummary, TrajectoryPage } from '../../api/types';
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
export function TaskExamples({ tasks, links }: { tasks: TaskPage; links: BenchmarkLinks }) {
  const { t } = useTranslation();
  return (
    <div className={styles.tasks}>
      {tasks.items.map(task => <TaskLink key={task.id} task={task} links={links} />)}
      {tasks.total === 0 && <p className="t-small c-muted">{t('runs.noTasks')}</p>}
      {tasks.items.length < tasks.total && <TextLink className={clsx(styles.more, 't-small')} to={links.runs()}>{t('benchmarkSite.allTasks')}</TextLink>}
    </div>
  );
}

export function TaskLink({ task, links }: { task: TaskSummary; links: BenchmarkLinks }) {
  const { t } = useTranslation();
  return (
    <LocaleLink className={styles.task} to={links.runs({ task: task.id })}>
      <span className={clsx(styles.subject, 't-label')}><span className="t-mono c-faint">{task.id}</span>{task.title}</span>
      <span className="t-small c-muted">{t('runs.tally', { ...task.tally, count: task.tally.runs })}</span>
      <span className="t-small"><PassRateText rate={task.passRate} /></span>
      <span className={clsx(styles.action, 't-small')}>{t('benchmarkSite.run')}<GoArrowIcon /></span>
    </LocaleLink>
  );
}

/** Keep the excerpt small enough for one comparison. The task link still leads to every attempt. */
export function TaskRunExamples({ records, links, resultsOnly }: { records: TaskRuns; links: BenchmarkLinks; resultsOnly?: boolean }) {
  const { t } = useTranslation();
  const task = records.task.id;
  const attempts = records.combinations.flatMap(({ model, harness, runs }) => runs.map(run => ({ model, harness, run }))).slice(0, MAX_COMPARED_RUNS);
  const compared = attempts.map(({ run }) => run.id);
  return (
    <div className={styles.tasks}>
      <TaskLink task={records.task} links={links} />
      {attempts.map(({ model, harness, run }) => (
        <div className={styles.attempt} key={run.id}>
          <CombinationLabel model={model} harness={harness} />
          <span className={clsx(styles.action, 't-micro c-muted')}>
            {t('runs.attempt', { attempt: run.attempt })}<OutcomeBadge outcome={run.outcome} />
            {!run.counted && t('runs.omitted')}
          </span>
          <TextLink className="t-small" to={links.runs({ task, run: run.id, tab: 'grading' })}>{t('runs.tab.grading')}</TextLink>
          {!resultsOnly && <TextLink className="t-small" to={links.runs({ task, run: run.id, tab: 'trajectory' })}>{t('benchmarks.openTrajectory')}</TextLink>}
        </div>
      ))}
      {compared.length > 1 && (
        <TextLink className={clsx(styles.more, 't-small')} to={links.runs({ task, mode: 'compare', compared })}>{t('runs.mode.compare')}</TextLink>
      )}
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
