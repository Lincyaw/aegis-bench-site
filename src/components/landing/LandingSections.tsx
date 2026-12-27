import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { BenchmarkSummary, Stage } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { benchmarkPath } from '../../routes/site';
import { IconButton } from '../../ui/controls';
import { Hint } from '../../ui/hint';
import { ArrowIcon, GoArrowIcon } from '../../ui/icons';
import { BenchmarkScores } from '../benchmark/BenchmarkList';
import { DataNotice } from '../benchmark/DataNotice';
import { BuildingDot, HalfDot, LifecycleMap } from '../lifecycle/LifecycleMap';
import { allDemo, benchmarkStageLabels } from '../lifecycle/stages';
import { stageName } from '../result/presentation';
import styles from './LandingSections.module.css';

export function LoopContent({ children }: { children: ReactNode }) {
  return <div className={clsx('page', styles.loop)}>{children}</div>;
}

export function Hero({ title, titleEnd, summary, edition, children }: {
  title: string; titleEnd?: string; summary?: string; edition?: string; children?: ReactNode;
}) {
  return (
    <section className={styles.hero}>
      <h1 className={styles.title}>{title}{titleEnd && <span>{titleEnd}</span>}</h1>
      {summary && <p className={clsx(styles.lead, 't-lead c-muted')}>{summary}</p>}
      {children && <div className={styles.actions}>{children}</div>}
      {edition && <p className="t-micro c-faint">{edition}</p>}
    </section>
  );
}

export function LifecycleIntro({ title, stages, current, onSelect }: {
  title: string; stages: Stage[]; current: Stage; onSelect: (stage: Stage) => void;
}) {
  const { t } = useTranslation();
  const index = stages.indexOf(current);
  const previous = stages.at(index - 1) ?? stages[0];
  const next = stages[(index + 1) % stages.length];
  const back = t('landing.previousStage', { name: stageName(previous) });
  const forward = t('landing.nextStage', { name: stageName(next) });
  return (
    <section className={styles.map} aria-label={title}>
      <LifecycleMap stages={stages} labels={benchmarkStageLabels(stages)} current={current.id} onSelect={onSelect} />
      <div className={clsx(styles.legend, 't-micro c-muted')}>
        <Hint content={back}>
          <IconButton variant="quiet" label={back} onClick={() => onSelect(previous)}><ArrowIcon direction="left" /></IconButton>
        </Hint>
        <span><HalfDot half="dev" />{t('benchmarks.published')}</span>
        <span><BuildingDot />{t('benchmarks.building')}</span>
        <Hint content={forward}>
          <IconButton variant="quiet" label={forward} onClick={() => onSelect(next)}><ArrowIcon direction="right" /></IconButton>
        </Hint>
      </div>
    </section>
  );
}

export function StagePanel({ stage, benchmarks, edition, updatedOn }: {
  stage: Stage; benchmarks: BenchmarkSummary[]; edition?: string; updatedOn?: string;
}) {
  const { t } = useTranslation();
  const sharedNotice = allDemo(benchmarks);
  const metadata = [edition, updatedOn && t('benchmarks.updated', { date: updatedOn })].filter(Boolean);
  return (
    <section className={styles.stage} data-half={stage.half}>
      <h2 className={clsx(styles.heading, 't-title')} aria-live="polite" aria-atomic="true">
        {benchmarks.length ? <HalfDot half={stage.half} /> : <BuildingDot />}
        <span className="t-mono c-muted">{stage.id}</span>{stage.name}
      </h2>
      {sharedNotice && <DataNotice benchmark={benchmarks[0]} />}
      {metadata.length > 0 && <p className={clsx(styles.edition, 't-micro c-faint')}>{metadata.join(' · ')}</p>}
      <p className={clsx(styles.duty, 'c-muted')}>{stage.summary}</p>
      {benchmarks.length ? (
        <div className={styles.results}>
          {benchmarks.map(benchmark => (
            <LocaleLink key={benchmark.id} className={styles.benchmark} to={benchmarkPath(benchmark.id)}>
              <header>
                <h3 className="t-bench">{benchmark.name}<GoArrowIcon /></h3>
                {!sharedNotice && <DataNotice benchmark={benchmark} />}
                <span className="t-micro c-muted">{t('landing.benchmarkMeta', { count: benchmark.taskCount, metric: benchmark.metric.name })}</span>
              </header>
              <BenchmarkScores benchmark={benchmark} />
            </LocaleLink>
          ))}
        </div>
      ) : <p className={clsx(styles.building, 't-small c-faint')}>{t('landing.building')}</p>}
    </section>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  return <section className={styles.panel}>{children}</section>;
}

export function Pair({ children }: { children: ReactNode }) {
  return <div className={styles.pair}>{children}</div>;
}

export function Closing({ children }: { children?: ReactNode }) {
  return <section className={styles.closing}>{children}</section>;
}
