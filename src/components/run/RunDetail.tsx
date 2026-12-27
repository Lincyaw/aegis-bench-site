import { clsx } from 'clsx';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { RunDetail } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { INSTRUCTION_PATH } from '../../routes/site';
import { CodeView } from '../../ui/code';
import { FactList } from '../../ui/content';
import content from '../../ui/content.module.css';
import { TextLink, ToggleChip } from '../../ui/controls';
import { languageOf } from '../../ui/highlight';
import { InfoHint } from '../../ui/hint';
import { ChevronIcon } from '../../ui/icons';
import { DetailSplit, DropdownDetail } from '../../ui/split';
import table from '../../ui/table.module.css';
import { VendorBadge } from '../model/ModelBadge';
import { formatCost } from '../result/presentation';
import { RUN_OUTPUT_BLOCKS } from './blocks';
import { RUN_GRADING_BLOCKS, type GradingBlockProps } from './GradingBlocks';
import { DetailSection } from './DetailSection';
import { resourceTotals } from './resourceMetrics';
import { formatResource } from './resourceCosts';
import { HuggingFaceLink } from './HuggingFace';
import { OutcomeDot, OutcomeText } from './Outcome';
import { RunTimeline } from './RunTimeline';
import { FilePatch, type OutputBlockProps } from './OutputBlocks';
import styles from './RunDetail.module.css';

export function RunHeader({ run, byModel, narrow, onTrajectory }: { run: RunDetail; byModel: boolean; narrow: boolean; onTrajectory: () => void }) {
  const { t } = useTranslation();
  const status = [
    t(run.counted ? 'runs.included' : 'runs.omitted'),
    t(run.outcome !== 'failed' ? 'runs.failure.exempt' : run.failure?.review ? 'runs.failure.reviewed' : 'runs.failure.pending'),
  ].join(' · ');
  return (
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <VendorBadge model={run.model} />
        <h2 className="t-label">{run.model.name}</h2>
        <span className="t-small c-muted">{run.harness.name}</span>
        <span className="t-small">{t('runs.attemptOf', { attempt: run.attempt, count: run.attemptCount })}</span>
        <OutcomeText outcome={run.outcome}>{t(`runs.outcome.${run.outcome}`)}</OutcomeText>
        <span className={clsx(styles.status, 't-small c-muted')}>
          {!narrow && status}
          {(narrow || run.inferredCount) && (
            <InfoHint label={t('runs.countingRule')}>
              {narrow && <p>{status}</p>}
              {run.inferredCount && <p>{t('runs.grading.earlier')}</p>}
            </InfoHint>
          )}
        </span>
      </div>
      {(narrow || byModel) && <p className="t-small c-muted">{run.task.id} · {run.task.title}</p>}
      <RunMetrics run={run} compact={narrow} onTrajectory={onTrajectory} />
    </header>
  );
}

/** The figures of a run, in one format on the public site and in the console; the console adds what only it reads. */
export function RunMetrics({ run, inputTokens, compact, onTrajectory }: {
  run: RunDetail; inputTokens?: number; compact?: boolean; onTrajectory?: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { resources, resourceRequests, timing, durationMinutes, submissions, cost, steps, outputTokens, endReason } = run.metrics;
  const tokens = inputTokens ?? resources?.inputTokens;
  const duration = timing ? formatResource(locale, 'elapsedSeconds', timing.elapsedSeconds)
    : durationMinutes === undefined ? undefined : t('benchmarks.minutes', { count: durationMinutes });
  const extra = [
    ...(timing ? [{ label: t('console.run.usage.axis.agentSeconds'), value: formatResource(locale, 'agentSeconds', timing.agentSeconds) }] : []),
    ...(tokens === undefined ? [] : [{ label: t('runs.metrics.inputTokens'), value: groupedNumber(locale, tokens) }]),
    ...(outputTokens === undefined ? [] : [{ label: t('runs.metrics.outputTokens'), value: groupedNumber(locale, outputTokens) }]),
    ...(resourceRequests ? [{ label: t('console.run.usage.requests'), value: t('benchmarks.times', { count: resourceRequests.calls }) }] : []),
    ...(resources ? [
      { label: t('console.run.usage.grants'), value: resources.grants.length },
      { label: t('console.run.usage.accesses'), value: t('benchmarks.times', { count: resourceTotals(resources).accesses }) },
      { label: t('console.run.usage.resourceCost'), value: groupedNumber(locale, resources.totalCost) },
    ] : []),
    { label: t('runs.metrics.endReason'), value: t(`runs.endReason.${endReason}`) },
  ];
  const original = run.huggingFaceUrl && <HuggingFaceLink about={t('runs.huggingFace')} url={run.huggingFaceUrl} />;
  if (!onTrajectory) {
    return <>
      <FactList layout="inline" facts={[
        { label: t('runs.metrics.steps'), value: steps },
        ...(duration ? [{ label: t(timing ? 'console.run.usage.axis.elapsedSeconds' : 'runs.metrics.duration'), value: duration }] : []),
        { label: t('runs.metrics.submissions'), value: t('benchmarks.times', { count: submissions }) },
        ...(cost ? [{ label: t('runs.metrics.cost'), value: formatCost(cost) }] : []),
        ...extra,
      ]} />
      {original}
    </>;
  }
  const timeline = !run.resultsOnly && run.timeline.length > 0 && (
    <button type="button" className={styles.timeline} aria-label={t('runs.tab.trajectory')} onClick={onTrajectory}>
      <RunTimeline timeline={run.timeline} />
    </button>
  );
  return (
    <>
      <div className={clsx(styles.metrics, 't-small c-muted')}>
        <span>{t('benchmarks.steps', { count: steps })}</span>
        {duration && <span>{timing && <>{t('console.run.usage.axis.elapsedSeconds')} </>}{duration}</span>}
        <span>{t('runs.metrics.submissions')} {t('benchmarks.times', { count: submissions })}</span>
        {cost && <span>{formatCost(cost)}</span>}
        {!compact && <FactList layout="inline" facts={extra} />}
      </div>
      {(compact || original || timeline) && (
        <div className={styles.sources}>
          {compact ? (
            <details>
              <summary className="t-small">{t('runs.detailLabel')}<ChevronIcon /></summary>
              <FactList layout="inline" facts={extra} />
              {timeline}
            </details>
          ) : timeline}
          {original}
        </div>
      )}
    </>
  );
}

/** A run's tabs link the task's files where the reader can open them: the public task page, or the console's. */
type TaskFilePath = (path: string) => string;

export function InputTab({ run, filePath, instructionAction }: { run: RunDetail; filePath: TaskFilePath; instructionAction?: ReactNode }) {
  const { t } = useTranslation();
  const { input } = run;
  return (
    <>
      <DetailSection title={t('runs.input.instruction')} about={t('runs.input.note')} aside={t('runs.input.instructionSource')}>
        <div className={content.panel}>
          <p className={clsx(styles.prose, 't-body')}>{input.instruction}</p>
          {input.reportSchema && <CodeView text={input.reportSchema} language="json" />}
        </div>
        {instructionAction ?? <TextLink className="t-micro" to={filePath(INSTRUCTION_PATH)}>{t('tasks.viewFile')}</TextLink>}
      </DetailSection>
      <DetailSection title={t('runs.input.environment')}>
        <FactList layout="rows" facts={input.environment} />
      </DetailSection>
      <DetailSection title={t('runs.input.harness')} about={input.harness.toolDefinitionsUrl && t('runs.input.harnessNote')} aside={`${input.harness.name} · v${input.harness.version}`}>
        {input.harness.toolDefinitionsUrl && <TextLink className="t-micro" href={input.harness.toolDefinitionsUrl}>{t('runs.input.toolDefinitions')}</TextLink>}
      </DetailSection>
    </>
  );
}

/**
 * What the model produced: the parts the run's benchmark shows, in its order, then the files the task asks for. A
 * changed file opens to its diff beside them.
 */
export function OutputTab({ run, onStep, file, onFile }: OutputBlockProps) {
  const { t } = useTranslation();
  return (
    <DetailSplit
      title={<span className="t-mono">{file}</span>} onClose={() => onFile(undefined)}
      detail={file === undefined || !run.output.submission ? undefined : <FilePatch run={run} path={file} />}
      list={(
        <div className={styles.output}>
          {run.outputBlocks.map(block => {
            const Block = RUN_OUTPUT_BLOCKS[block];
            return <Block key={block} run={run} onStep={onStep} file={file} onFile={onFile} />;
          })}
          <div className={styles.links}>
            {run.output.artifacts.map(artifact => <TextLink key={artifact.name} className="t-micro" href={artifact.url}>{t('runs.output.artifact', { name: artifact.name })}</TextLink>)}
          </div>
        </div>
      )}
    />
  );
}

/** The blocks of the grading tab that the run's benchmark shows, in its order. */
export function GradingTab(props: GradingBlockProps) {
  return (
    <div className={styles.output}>
      {props.run.gradingBlocks.map(block => {
        const Block = RUN_GRADING_BLOCKS[block];
        return <Block key={block} {...props} />;
      })}
    </div>
  );
}

/** Each check of the run with its verdict; a check opens to its rubric, its code and what the run produced, beside the list. */
export function ChecksGrading({ run, filePath, check, onCheck, checkDetail }: GradingBlockProps) {
  const { t } = useTranslation();
  const { grading } = run;
  const chosen = grading.checks.find(item => item.id === check);
  const separateIds = grading.checks.some(entry => entry.id !== entry.title);
  const [onlyFailed, setOnlyFailed] = useState(false);
  const visible = onlyFailed && grading.passCount < grading.total ? grading.checks.filter(item => !item.passed) : grading.checks;
  const detail = (item: RunDetail['grading']['checks'][number]) => (
    <>
      <CheckDetail check={item} reason={run.failure?.failedChecks.find(failed => failed.id === item.id)?.detail} filePath={filePath} hasEvidence={!!checkDetail} />
      {checkDetail?.(item)}
    </>
  );
  return (
    <>
      <div className={styles.summary}>
        <span className={styles.total}>
          <span className="t-label">{t('runs.grading.total', { count: grading.total })}</span>
          <InfoHint label={t('ui.about', { subject: t('runs.grading.checks') })}><p>{t('runs.grading.intro')}</p><p>{t('runs.grading.note')}</p></InfoHint>
        </span>
        <span className="t-micro c-ok">{t('runs.grading.passed', { count: grading.passCount })}</span>
        {grading.total > grading.passCount && <span className="t-micro c-bad">{t('runs.grading.failed', { count: grading.total - grading.passCount })}</span>}
        {grading.total > grading.passCount && (
          <ToggleChip pressed={onlyFailed} onToggle={() => {
            if (!onlyFailed && chosen?.passed) {
              onCheck(undefined);
            }
            setOnlyFailed(!onlyFailed);
          }}>{t('runs.grading.onlyFailed')}</ToggleChip>
        )}
        {grading.codeUrl && <TextLink className="t-micro" href={grading.codeUrl}>{t('runs.grading.downloadCode')}</TextLink>}
      </div>
      <DetailSplit
        title={chosen && <>{separateIds && <span className="t-mono c-faint">{chosen.id} </span>}{chosen.title}</>} onClose={() => onCheck(undefined)}
        detail={chosen && detail(chosen)}
        list={(
          <div className={clsx(table.table, styles.checks)} data-named={separateIds ? undefined : ''} role="table" aria-label={t('runs.grading.checks')}>
            <div className={clsx(table.row, table.head, styles.checkRow, 't-micro c-faint')} role="row">
              {separateIds && <span role="columnheader">{t('runs.grading.id')}</span>}<span role="columnheader">{t('runs.grading.check')}</span>
              <span role="columnheader" className={styles.method}>{t('runs.grading.method')}</span><span role="columnheader">{t('runs.grading.result')}</span>
            </div>
            {visible.map(item => {
              const open = check === item.id;
              return (
                <div key={item.id} role="row">
                  <button type="button" className={clsx(table.row, table.link, styles.checkRow)} onClick={() => onCheck(open ? undefined : item.id)} aria-expanded={open}>
                    {separateIds && <span className="t-mono c-faint">{item.id}</span>}
                    <span className={clsx(styles.checkTitle, separateIds ? 't-small' : 't-mono')}>{item.title}</span>
                    <span className={clsx(styles.method, 't-micro c-muted')}>{t(`runs.method.${item.method}`)}{item.samples ? t('runs.grading.samples', { count: item.samples }) : ''}</span>
                    <span className="t-micro"><OutcomeText outcome={item.passed ? 'passed' : 'failed'}>{t(`runs.outcome.${item.passed ? 'passed' : 'failed'}`)}</OutcomeText></span>
                  </button>
                  <DropdownDetail open={open}>{detail(item)}</DropdownDetail>
                </div>
              );
            })}
          </div>
        )}
      />
    </>
  );
}

/** What a check holds beyond its row: the rubric a model review follows, the code a script runs, and what this run produced. */
export function CheckDetail({ check, filePath, reason, hasEvidence }: { check: RunDetail['grading']['checks'][number]; filePath: TaskFilePath; reason?: string; hasEvidence?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className={styles.checkDetail}>
      <p className="t-small">{check.title}</p>
      {check.rubric && <p className="t-small c-muted">{t('runs.grading.rubric', { rubric: check.rubric })}</p>}
      {reason && reason !== check.observed && <p className="t-small c-muted">{reason}</p>}
      {check.observed && <p className={clsx('t-small', check.passed ? 'c-muted' : 'c-bad')}>{t('runs.grading.observed', { observed: check.observed })}</p>}
      {check.code && (
        <>
          <TextLink className="t-mono" to={filePath(check.code.path)}>{check.code.path}</TextLink>
          <CodeView text={check.code.source} language={languageOf(check.code.path)} />
        </>
      )}
      {!hasEvidence && !check.code && !check.rubric && <p className="t-micro c-faint">{t('runs.grading.codeInPackage')}</p>}
    </div>
  );
}

export function FailureTab({ run, onCheck, onStep }: { run: RunDetail; onCheck: (id: string) => void; onStep: (step: number) => void }) {
  const { t } = useTranslation();
  if (run.outcome === 'passed') {
    return <p className="t-body c-muted">{t('runs.failure.passed', { count: run.grading.total })}</p>;
  }
  if (run.outcome === 'executionFailed') {
    return <p className="t-body c-muted">{t('runs.failure.executionFailed')} <InfoHint label={t('ui.about', { subject: t('runs.tab.failure') })}>{t('runs.failure.note')}</InfoHint></p>;
  }
  if (!run.failure) {
    throw new Error(`Run ${run.id} failed without a failure record`);
  }
  const { failedChecks, review } = run.failure;
  // CheckDetail includes the reason. Other grading blocks and public evidence may add information only available here.
  const linked = !run.publicEvidence && run.gradingBlocks.includes('checks') ? new Set(run.grading.checks.map(check => check.id)) : undefined;
  return (
    <>
      <DetailSection title={t('runs.failure.failedChecks')} aside={t('runs.failure.failedOf', { failed: failedChecks.length, count: run.grading.total })}>
        <ul className={styles.failedList}>
          {failedChecks.map(item => (
            <li key={item.id}>
              <OutcomeDot outcome="failed" />
              <div>
                <p className="t-small"><span className="t-mono c-faint">{item.id}</span> {item.title !== item.id && item.title}</p>
                {item.detail && !linked?.has(item.id) && <p className="t-micro c-muted">{item.detail}</p>}
              </div>
              <TextLink className="t-small" onClick={() => onCheck(item.id)}>{t('runs.failure.viewCheck')}<span className="visually-hidden"> {item.id}</span></TextLink>
            </li>
          ))}
        </ul>
      </DetailSection>
      <DetailSection title={t('runs.failure.review')} about={t('runs.failure.note')} aside={review && t('runs.failure.reviewedOn', { date: review.reviewedOn })}>
        {review ? (
          <div className={styles.review}>
            <p className="t-body">{review.text}</p>
            {!run.resultsOnly && review.evidenceSteps.length > 0 && (
              <p className={styles.evidence}>
                <span className="t-micro c-faint">{t('runs.failure.evidence')}</span>
                {review.evidenceSteps.map(step => <TextLink key={step} className="t-micro" onClick={() => onStep(step)}>{t('runs.step', { step })}</TextLink>)}
              </p>
            )}
          </div>
        ) : <p className="t-small c-muted">{t('runs.failure.notReviewed')}</p>}
      </DetailSection>
    </>
  );
}
