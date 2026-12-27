import { clsx } from 'clsx';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ComparedCheck, RunCheckVerdict, RunFileChange, TaskComparison } from '../../api/types';
import { CopyButton, SmallPill } from '../../ui/controls';
import { Dialog } from '../../ui/dialog';
import { CheckIcon } from '../../ui/icons';
import { PatchView } from '../../ui/patch';
import { combinationName } from '../result/presentation';
import { ChangeSize } from '../run/ChangeSize';
import { OutcomeText } from '../run/Outcome';
import { numeralOf, rowKeyOf, type BlockProps } from './comparison';
import { BlockHead, Cell, ExpansionRow, ItemRow, RunNumeral } from './ComparisonTable';
import styles from './ResultBlocks.module.css';

/*
 * The comparison's blocks for what a run produced and how it was graded: the files it changed, its verdict on each
 * check, and its final reply. Each shows its sizes and verdicts first and opens in place to the rest.
 */

/** The files the runs changed, as a pull request lists them: each file's size by run, opening in place to every run's diff. */
export function FileChanges({ comparison, expanded, onExpand }: BlockProps) {
  const { t } = useTranslation();
  const { runs, files } = comparison;
  return (
    <>
      <BlockHead title={t('compare.blocks.fileChanges.title')} hint={<>
        <p>{t('compare.affectedFiles', { count: files.length })} · {t('compare.blocks.fileChanges.hint')}</p>
        {runs.map(run => run.submission && (
          <p key={run.id}>{t('compare.column', { column: numeralOf(comparison, run.id), name: combinationName(run.model, run.harness), attempt: run.attempt })} · {t('compare.files', { count: run.submission.changedFiles })}</p>
        ))}
      </>}>
        {runs.map(({ id, submission }) => (
          <Cell key={id}>
            {submission ? <span className={styles.figures}>
              <RunNumeral numeral={numeralOf(comparison, id)} />
              <ChangeSize additions={submission.additions} deletions={submission.deletions} />
              <span className={clsx(styles.fileCount, 't-small c-muted')}>{t('compare.files', { count: submission.changedFiles })}</span>
            </span> : <span className="t-small c-muted">{t('runs.output.noSubmission')}</span>}
          </Cell>
        ))}
      </BlockHead>
      {files.map(file => {
        const key = rowKeyOf('file', file.path);
        const open = expanded === key;
        const name = file.path.lastIndexOf('/') + 1;
        const path = (
          <span className={styles.path} title={file.path}>
            <span className={styles.directory}>{file.path.slice(0, name)}</span>{file.path.slice(name)}
          </span>
        );
        return (
          <Fragment key={file.path}>
            <ItemRow label={path} differs={file.differs === true} expanded={open} onToggle={() => onExpand(key)}>
              {runs.map(run => {
                const change = file.changes.find(candidate => candidate.runId === run.id);
                return change ? (
                  <Cell key={run.id}>
                    <span className={styles.figures}>
                      <ChangeSize additions={change.additions} deletions={change.deletions} />
                      {change.sameAs && <SameAsTag numeral={numeralOf(comparison, change.sameAs)} paired={runs.length === 2} />}
                    </span>
                  </Cell>
                ) : <Cell key={run.id} tone="empty"><span className="t-small">{t(run.submission ? 'compare.unchanged' : 'runs.output.noSubmission')}</span></Cell>;
              })}
            </ItemRow>
            {open && (
              <ExpansionRow>
                {runs.map(run => run.submission
                  ? <ChangeDiff key={run.id} comparison={comparison} path={file.path} change={file.changes.find(candidate => candidate.runId === run.id)} />
                  : <Cell key={run.id} tone="empty"><span className="t-small">{t('runs.output.noSubmission')}</span></Cell>)}
              </ExpansionRow>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

/** The tag of a change another run made the same way, naming that run by its numeral. */
export function SameAsTag({ numeral, paired }: { numeral: string; paired?: boolean }) {
  const { t } = useTranslation();
  return <span className={styles.same}>{paired ? t('compare.sameLeft') : t('compare.sameAs', { run: numeral })}</span>;
}

/** A run's diff of a file; a change an earlier run made the same way is not repeated. */
export function ChangeDiff({ comparison, path, change }: { comparison: TaskComparison; path: string; change: RunFileChange | undefined }) {
  const { t } = useTranslation();
  const [enlarged, setEnlarged] = useState(false);
  if (!change) {
    return <Cell tone="empty"><span className="t-small">{t('compare.unchanged')}</span></Cell>;
  }
  const source = comparison.runs.find(run => run.id === (change.sameAs ?? change.runId));
  const sourceLabel = source && t('compare.column', { column: numeralOf(comparison, source.id), name: combinationName(source.model, source.harness), attempt: source.attempt });
  const text = change.patch?.join('\n');
  return (
    <Cell>
      <div className={styles.patch}>
        <span className="t-micro c-muted">{change.sameAs ? t('compare.sameDiff', { run: sourceLabel }) : sourceLabel}</span>
        {text !== undefined ? <>
          {!change.sameAs && <PatchView text={text} path={path} />}
          <SmallPill onClick={() => setEnlarged(true)}>{t('compare.showPatch')}</SmallPill>
          {enlarged && (
            <Dialog wide title={path} onClose={() => setEnlarged(false)}>
              <div className={styles.figures}><span className="t-small">{sourceLabel}</span><CopyButton label={t('compare.copyPatch')} text={() => text} /></div>
              <PatchView text={text} path={path} />
            </Dialog>
          )}
        </> : <span className="t-micro c-muted">{t('runs.output.fullPatch')}</span>}
      </div>
    </Cell>
  );
}

/** A run's verdict on a check; one the run was not graded on says so. */
export function VerdictCell({ verdict }: { verdict: RunCheckVerdict | undefined }) {
  const { t } = useTranslation();
  if (!verdict) {
    return <Cell tone="empty"><span className="t-small">{t('compare.notGraded')}</span></Cell>;
  }
  const outcome = verdict.passed ? 'passed' : 'failed';
  return <Cell tone={verdict.passed ? undefined : 'failed'}><span className="t-small"><OutcomeText outcome={outcome}>{t(`runs.outcome.${outcome}`)}</OutcomeText></span></Cell>;
}

/** What a run produced for a check and why the grading judged it so. */
export function VerdictDetail({ verdict }: { verdict: RunCheckVerdict | undefined }) {
  const { t } = useTranslation();
  if (!verdict) {
    return <Cell tone="empty"><span className="t-small">{t('compare.notGraded')}</span></Cell>;
  }
  return (
    <Cell>
      <div className={styles.said}>
        {verdict.observed && <p>{t('runs.grading.observed', { observed: verdict.observed })}</p>}
        {verdict.detail && <p className="c-muted">{verdict.detail}</p>}
      </div>
    </Cell>
  );
}

export function CheckLabel({ check }: { check: ComparedCheck }) {
  return <span className={styles.check}><span className="t-mono c-faint">{check.id}</span><span className="t-small">{check.title}</span></span>;
}

/**
 * Checks the runs disagree on, or all of them, how many each run passed heading the block; a check opens in place to
 * what each run produced for it, and the failures' reviews follow.
 */
export function Checks({ comparison, expanded, onExpand, allChecks, onAllChecks }: BlockProps) {
  const { t } = useTranslation();
  const { runs, checks } = comparison;
  const differing = checks.filter(check => check.differs);
  const reviewKey = rowKeyOf('review');
  return (
    <>
      <BlockHead
        title={t('compare.blocks.checks.title')} hint={t('compare.blocks.checks.hint')}
        aside={runs.length > 1 && (
          <SmallPill className={styles.filter} pressed={!allChecks} onClick={() => onAllChecks(!allChecks)}>
            {!allChecks && <CheckIcon />}
            <span className={styles.filterLabel}>{t('compare.onlyDifferent', { count: differing.length })}</span>
            <span className={styles.shortLabel}>{t('compare.differences')}</span>
          </SmallPill>
        )}
      >
        {runs.map(run => (run.outcome === 'executionFailed'
          ? <Cell key={run.id} tone="empty"><span className="t-small">{t('compare.notGraded')}</span></Cell>
          : <Cell key={run.id}>
            <span className={clsx(styles.figures, 't-label')}>
              <RunNumeral numeral={numeralOf(comparison, run.id)} />
              {t('compare.checksPassed', { passed: run.passCount, total: checks.filter(check => check.verdicts.some(verdict => verdict.runId === run.id)).length })}
            </span>
          </Cell>))}
      </BlockHead>
      {runs.length > 1 && !allChecks && differing.length === 0 && (
        <ItemRow label={<span className="t-small c-muted">{t('compare.allSame')}</span>} differs={false}>
          {runs.map(run => <Cell key={run.id} />)}
        </ItemRow>
      )}
      {(allChecks || runs.length === 1 ? checks : differing).map(check => {
        const key = rowKeyOf('check', check.id);
        const open = expanded === key;
        // Only a check some run produced something for has anything to open to.
        const said = check.verdicts.some(verdict => verdict.observed || verdict.detail);
        return (
          <Fragment key={check.id}>
            <ItemRow label={<CheckLabel check={check} />} differs={check.differs} expanded={open} onToggle={said ? () => onExpand(key) : undefined}>
              {runs.map(run => <VerdictCell key={run.id} verdict={check.verdicts.find(verdict => verdict.runId === run.id)} />)}
            </ItemRow>
            {open && (
              <ExpansionRow>
                {runs.map(run => <VerdictDetail key={run.id} verdict={check.verdicts.find(verdict => verdict.runId === run.id)} />)}
              </ExpansionRow>
            )}
          </Fragment>
        );
      })}
      {runs.some(run => run.outcome === 'failed') && (
        <ItemRow label={<span className="t-small">{t('compare.review')}</span>} differs={false} expanded={expanded === reviewKey} onToggle={runs.some(run => run.review) ? () => onExpand(reviewKey) : undefined}>
          {runs.map(run => (
            <Cell key={run.id} tone={run.review ? undefined : 'empty'}>
              {run.review ? <>
                {expanded !== reviewKey && <span className={clsx(styles.shortLabel, 't-micro c-muted')}>{t('runs.failure.reviewed')}</span>}
                <p className={clsx(styles.said, expanded !== reviewKey && styles.clampedShort)}>{run.review.text}</p>
              </>
                : <span className="t-micro">{t(run.outcome !== 'failed' ? 'runs.failure.exempt' : run.failureClass ? 'runs.failure.reviewed' : 'runs.failure.pending')}</span>}
            </Cell>
          ))}
        </ItemRow>
      )}
    </>
  );
}

/** Each run's final reply, its first lines until asked for the whole. */
export function Reply({ comparison, expanded, onExpand }: BlockProps) {
  const { t } = useTranslation();
  const key = rowKeyOf('reply');
  const open = expanded === key;
  return (
    <BlockHead title={t('compare.blocks.reply.title')} hint={t('compare.blocks.reply.hint')} disclosure={{ expanded: open, onToggle: () => onExpand(key) }}>
      {comparison.runs.map(run => <Cell key={run.id}>
        {run.finalReply ? <>
          <span className="t-micro c-muted">{t('runs.step', { step: run.finalReply.step })}</span>
          <p className={clsx(styles.reply, !open && styles.clamped)}>{run.finalReply.text}</p>
        </> : <span className="t-small c-muted">{t('runs.output.noReply')}</span>}
      </Cell>)}
    </BlockHead>
  );
}
