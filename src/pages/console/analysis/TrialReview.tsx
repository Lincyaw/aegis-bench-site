import { Suspense, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBeforeUnload, useBlocker } from 'react-router-dom';
import { useConsoleTrace, useConsoleTrajectoryPage, useHuntTrials, useReviewTrial } from '../../../api/consoleClient';
import type { Hunt, HuntTrial, TrialReviewInput } from '../../../api/types';
import { ChangeFailure } from '../../../components/change/ChangeFailure';
import { hasUnsavedChange } from '../../../components/change/unsavedChange';
import { HuggingFaceBoundary } from '../../../components/run/HuggingFace';
import { StepRecord } from '../../../components/trajectory/StepRecord';
import { LocaleLink } from '../../../i18n/LocaleRouting';
import { consoleRunPath } from '../../../routes/consoleRuns';
import { Loading, Tag } from '../../../ui/content';
import { Button, CopyButton, SmallPill, TextArea, TextField, ToggleChip } from '../../../ui/controls';
import { Dialog } from '../../../ui/dialog';
import styles from './AnalysisPages.module.css';

type ReviewProps = {
  benchmarkId: string; hunt: Hunt; runId: string; next?: string; previous?: string;
  onSave: (target?: string) => void; onClose: () => void;
};

export function TrialReview(props: ReviewProps) {
  const { t } = useTranslation();
  const { benchmarkId, hunt, runId, onClose } = props;
  const trial = useHuntTrials(benchmarkId, hunt.id, { runId, offset: 0 }, 1).items[0];
  if (!trial) {
    return <Dialog title={t('console.analysis.review')} onClose={onClose}><p role="alert">{t('console.analysis.empty')}</p></Dialog>;
  }
  return <ReviewEditor {...props} trial={trial} />;
}

interface Decision {
  verdict?: TrialReviewInput['verdict'];
  facets: string[];
  reason: string;
  evidence: string;
}

function decisionOf(trial: HuntTrial): Decision {
  return {
    verdict: trial.verdict === 'unread' ? undefined : trial.verdict,
    facets: trial.confirmedFacets, reason: trial.why ?? '', evidence: trial.review?.steps.join(', ') ?? '',
  };
}

function ReviewEditor({ benchmarkId, hunt, runId, next, previous, onSave, onClose, trial }: ReviewProps & { trial: HuntTrial }) {
  const { t } = useTranslation();
  const save = useReviewTrial(benchmarkId, hunt.id, runId);
  const [base, setBase] = useState({ trial, version: hunt.version });
  const [draft, setDraft] = useState(() => decisionOf(trial));
  const [error, setError] = useState(false);
  const [step, setStep] = useState(trial.review?.steps[0] ?? trial.firstStep ?? 1);
  const submitted = useRef(false);
  const changed = hasUnsavedChange(draft, decisionOf(base.trial));
  const conflict = base.trial.revision !== trial.revision || base.version !== hunt.version;
  const blocker = useBlocker(() => !submitted.current && (changed || save.isPending));
  useBeforeUnload(event => {
    if (changed || save.isPending) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  const { verdict, reason, facets, evidence } = draft;
  const numbers = evidence.trim() ? evidence.trim().split(/[\s,，]+/) : [];
  const validSteps = numbers.every(item => /^[1-9]\d*$/.test(item) && Number(item) <= trial.run.steps);
  const steps = [...new Set(numbers.map(Number))];
  const selected = steps.includes(step);
  const submit = (target?: string) => {
    if (!verdict || (verdict === 'confirmed' && !facets.length) || !reason.trim() || !validSteps) {
      setError(true);
      return;
    }
    save.mutate({
      version: base.version, revision: base.trial.revision, verdict, confirmedFacets: verdict === 'confirmed' ? facets : [], why: reason, steps,
    }, { onSuccess: () => {
      submitted.current = true;
      onSave(target);
    } });
  };
  const update = (patch: Partial<Decision>) => {
    setDraft({ ...draft, ...patch });
    setError(false);
    save.reset();
  };
  const saved = trial.review?.account ?? t('console.analysis.source.recorded');
  return (
    <Dialog title={t('console.analysis.reviewTitle', { id: runId })} wide onClose={() => {
      if (blocker.state === 'blocked') {
        blocker.reset();
      } else if (!save.isPending) {
        onClose();
      }
    }}>
      <div className={styles.filters}>
        <strong className="t-label">{trial.run.task.title}</strong>
        <span className="t-small">{t('console.run.label', { model: trial.run.model.name, harness: trial.run.harness.name, attempt: trial.run.attempt })}</span>
        <Tag dashed={changed}>{changed ? t('console.analysis.unsaved') : t(`console.analysis.verdict.${trial.verdict}`)}</Tag>
        <span className="t-micro c-muted">{t('console.analysis.remaining', { pending: hunt.coverage.pending })}</span>
      </div>
      {previous && previous !== runId && <p role="status" className="t-micro c-muted">{t('console.analysis.saved', { id: previous })}</p>}
      <div className={styles.review}>
        <section className={styles.section}>
          <div className={styles.filters}>
            <SmallPill disabled={step <= 1} onClick={() => setStep(step - 1)}>{t('console.analysis.prevStep')}</SmallPill>
            <span className="t-label">{t('console.analysis.step', { step })} / {trial.run.steps}</span>
            <SmallPill disabled={step >= trial.run.steps} onClick={() => setStep(step + 1)}>{t('console.analysis.nextStep')}</SmallPill>
            <LocaleLink className={styles.full} target="_blank" rel="noopener" to={consoleRunPath(benchmarkId, runId, { tab: 'trajectory', step, hunt: hunt.id })}>
              {t('console.analysis.fullTab')}
            </LocaleLink>
          </div>
          <div className={styles.filters}>
            <span className="t-micro c-muted">{trial.markedSteps.length ? t('console.analysis.marks') : t('console.analysis.noMarks')}</span>
            {trial.markedSteps.map(id => <SmallPill key={id} pressed={id === step} onClick={() => setStep(id)}>{id}</SmallPill>)}
          </div>
          <div className={styles.step} key={step}>
            <HuggingFaceBoundary resetKey={runId}>
              <Suspense fallback={<Loading />}>
                <StepRecord stepId={step} source={{ usePage: (offset, size) => useConsoleTrajectoryPage(runId, offset, size), useTrace: () => useConsoleTrace(runId) }} />
              </Suspense>
            </HuggingFaceBoundary>
          </div>
        </section>
        <section className={styles.section}>
          {trial.verdict !== 'unread' && <div className={styles.section}>
            <p className="t-label">{t('console.analysis.current')} · {t(`console.analysis.verdict.${trial.verdict}`)} · {saved}</p>
            <p className="t-small c-muted">{trial.why}</p>
          </div>}
          <fieldset className={styles.form} disabled={save.isPending || blocker.state === 'blocked'}>
            <legend className="t-label">{t('console.analysis.newVerdict')}</legend>
            <div className={styles.filters}>
              {(['confirmed', 'cleared'] as const).map(value =>
                <SmallPill key={value} pressed={verdict === value} onClick={() => update({ verdict: value })}>{t(`console.analysis.choose.${value}`)}</SmallPill>)}
            </div>
            {verdict === 'confirmed' && <div className={styles.filters}>
              {hunt.facets.map(facet => <ToggleChip key={facet.id} pressed={facets.includes(facet.id)}
                onToggle={() => update({ facets: facets.includes(facet.id) ? facets.filter(id => id !== facet.id) : [...facets, facet.id] })}>
                {facet.name}
              </ToggleChip>)}
            </div>}
            <TextArea label={t('console.analysis.reason')} rows={3} value={reason} onChange={value => update({ reason: value })} />
            <TextField label={t('console.analysis.evidence', { last: trial.run.steps })} value={evidence} required={false} type="text" autoComplete="off" onChange={value => update({ evidence: value })} />
            <div className={styles.filters}>
              <SmallPill pressed={selected} disabled={!validSteps} onClick={() => update({
                evidence: (selected ? steps.filter(id => id !== step) : [...steps, step]).join(', '),
              })}>{t(selected ? 'console.analysis.removeStep' : 'console.analysis.addStep', { step })}</SmallPill>
              {validSteps && steps.map(id => <SmallPill key={id} onClick={() => setStep(id)}>{t('console.analysis.step', { step: id })}</SmallPill>)}
            </div>
          </fieldset>
          {(error || !validSteps) && <p role="alert" className="t-small c-bad">{t('console.analysis.invalid')}</p>}
          {!save.isPending && conflict && <div className={styles.section}>
            <p role="alert" className="t-small c-bad">{t('console.analysis.conflict')}</p>
            <div className={styles.filters}>
              <CopyButton label={t('console.release.copy')} text={() => JSON.stringify({ runId, ...draft }, null, 2)} />
              <SmallPill onClick={() => {
                setBase({ trial, version: hunt.version });
                update({ facets: facets.filter(id => hunt.facets.some(facet => facet.id === id)) });
              }}>{t('console.analysis.rebase')}</SmallPill>
            </div>
          </div>}
          {!conflict && <ChangeFailure error={save.error} reasons={{ 409: t('console.analysis.conflict'), 422: t('console.analysis.invalid') }} />}
          <div className={styles.filters}>
            <Button size="medium" variant="solid" disabled={conflict || !changed} pending={save.isPending} onClick={() => submit(next)}>
              {next ? t('console.analysis.saveNext') : t('console.analysis.saveClose')}
            </Button>
            {next && <Button size="medium" variant="quiet" disabled={save.isPending || conflict || !changed} onClick={() => submit()}>{t('console.analysis.saveClose')}</Button>}
          </div>
        </section>
      </div>
      {blocker.state === 'blocked' && !save.isPending && <Dialog title={t('console.analysis.unsaved')} onClose={blocker.reset}>
        <p className="t-body">{t('console.analysis.discardInfo', { id: runId })}</p>
        <div className={styles.filters}>
          <Button size="medium" variant="line" onClick={blocker.reset}>{t('console.analysis.stay')}</Button>
          <Button size="medium" variant="quiet" onClick={blocker.proceed}>{t('console.analysis.discard')}</Button>
        </div>
      </Dialog>}
    </Dialog>
  );
}
