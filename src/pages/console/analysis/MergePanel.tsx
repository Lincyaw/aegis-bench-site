import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConsoleUser, useHuntMerge } from '../../../api/consoleClient';
import type { Hunt, HuntMerge } from '../../../api/types';
import { ChangeFailure } from '../../../components/change/ChangeFailure';
import { LocaleLink } from '../../../i18n/LocaleRouting';
import { useLocale } from '../../../i18n/localeContext';
import { dateTimeOf } from '../../../i18n/locales';
import { huntPath } from '../../../routes/consoleAnalysis';
import { consoleRunPath } from '../../../routes/consoleRuns';
import { Tag } from '../../../ui/content';
import { Button, Select, SmallPill, TextArea, TextLink } from '../../../ui/controls';
import { Dialog } from '../../../ui/dialog';
import styles from './AnalysisPages.module.css';

function nameOf(merge: HuntMerge, id: string) {
  return merge.definitions.find(facet => facet.id === id)?.name ?? id;
}

function MergeTitle({ merge }: { merge: HuntMerge }) {
  const { t } = useTranslation();
  return <span className={styles.direction}>{t('console.analysis.merge.direction', { from: nameOf(merge, merge.from), into: nameOf(merge, merge.into) })}</span>;
}

/** Each proposal keeps its source definitions, affected decisions and status, including proposals returned without a version. */
function MergeImpact({ benchmarkId, hunt, merge }: { benchmarkId: string; hunt: Hunt; merge: HuntMerge }) {
  const { t } = useTranslation();
  const locale = useLocale();
  return (
    <div className={styles.section}>
      <p className="t-micro c-muted">{merge.proposedBy} · {dateTimeOf(locale, merge.proposedAt)}</p>
      <p className="t-body">{merge.reason}</p>
      <details>
        <summary className="t-label">{t('console.analysis.merge.original', { version: merge.baseVersion })}</summary>
        {merge.definitions.map(facet => <div className={styles.snapshot} key={facet.id}>
          <strong className="t-label">{facet.name}</strong>
          <p className="t-small">{facet.definition}</p>
          <p className="t-micro c-muted">{t('console.analysis.excludes', { excludes: facet.excludes })}</p>
        </div>)}
      </details>
      <details open={merge.status === 'pending'}>
        <summary className="t-label">{t('console.analysis.merge.affected', { total: merge.affected.length })}</summary>
        <p className="t-small c-muted">{t('console.analysis.merge.rule')}</p>
        <ul className={styles.affected}>
          {merge.affected.map(row => <li key={row.runId} className={styles.snapshot}>
            <div className={styles.filters}>
              <LocaleLink className="t-mono" to={consoleRunPath(benchmarkId, row.runId, { tab: 'hunts', hunt: hunt.id })}>{row.runId}</LocaleLink>
              <span className="t-micro">{t(`console.analysis.verdict.${row.verdict}`)}</span>
              {row.confirmedFacets.map(id => <Tag key={id}>{nameOf(merge, id)}</Tag>)}
              {row.review && <span className="t-micro c-muted">{row.review.account}</span>}
            </div>
            {row.why && <p className="t-small c-muted">{row.why}</p>}
            {row.review?.steps.map(step => <TextLink key={step} className="t-micro" to={consoleRunPath(benchmarkId, row.runId, { tab: 'trajectory', step })}>{t('console.analysis.step', { step })}</TextLink>)}
          </li>)}
        </ul>
      </details>
      {merge.decidedAt && <p className="t-micro c-muted">{merge.decidedBy} · {dateTimeOf(locale, merge.decidedAt)}</p>}
    </div>
  );
}

export function MergePanel({ benchmarkId, hunt }: { benchmarkId: string; hunt: Hunt }) {
  const { t } = useTranslation();
  const canEdit = useConsoleUser().can.edit;
  const mutation = useHuntMerge(benchmarkId, hunt.id);
  const [editing, setEditing] = useState(false);
  const [from, setFrom] = useState(hunt.facets[0]?.id);
  const [into, setInto] = useState(hunt.facets[1]?.id);
  const [reason, setReason] = useState('');
  const [reviewId, setReviewId] = useState<number>();
  const [decision, setDecision] = useState<'accept' | 'return'>();
  const pending = hunt.merges.find(item => item.status === 'pending');
  const current = hunt.merges.find(item => item.id === reviewId);
  const history = hunt.merges.filter(item => item.status !== 'pending');
  const choices = hunt.facets.map(facet => ({ value: facet.id, label: facet.name }));
  const error = <ChangeFailure error={mutation.error} reasons={{ 409: t('console.analysis.merge.conflict'), 422: t('console.analysis.merge.invalid') }} />;
  const close = () => {
    if (!mutation.isPending) {
      setReviewId(undefined);
      setDecision(undefined);
      mutation.reset();
    }
  };
  const eligible = choices.some(item => item.value === from) && choices.some(item => item.value === into) && from !== into;
  if (!hunt.merges.length && (!canEdit || hunt.facets.length < 2)) {
    return null;
  }
  return (
    <section className={styles.section}>
      <div className={styles.filters}>
        {canEdit && !pending && hunt.facets.length > 1 && <SmallPill pressed={editing} aria-expanded={editing} onClick={() => {
          setEditing(!editing);
          mutation.reset();
        }}>{t('console.analysis.merge.propose')}</SmallPill>}
        {pending && <>
          <Tag dashed>{t('console.analysis.merge.pending')}</Tag>
          <span className="t-label"><MergeTitle merge={pending} /></span>
          <span className="t-small c-muted">{t('console.analysis.merge.affected', { total: pending.affected.length })}</span>
          <SmallPill onClick={() => { mutation.reset(); setReviewId(pending.id); }}>
            {canEdit ? t('console.analysis.merge.review') : t('console.analysis.merge.inspect')}
          </SmallPill>
        </>}
        {history.some(item => item.status === 'accepted') && <TextLink className="t-label" to={huntPath(benchmarkId, hunt.id, { tab: 'trials', source: 'recheck' })}>
          {t('console.analysis.source.recheck')}
        </TextLink>}
      </div>
      {editing && canEdit && !pending && <div className={styles.section}>
        <div className={styles.filters}>
          <span className="t-label">{t('console.analysis.merge.from')}</span>
          <Select label={t('console.analysis.merge.from')} choices={choices} value={from} onChange={setFrom} />
          <span className="t-label">{t('console.analysis.merge.into')}</span>
          <Select label={t('console.analysis.merge.into')} choices={choices} value={into} onChange={setInto} />
        </div>
        <TextArea rows={2} label={t('console.analysis.merge.reason')} value={reason} onChange={setReason} />
        {!eligible && <p role="alert" className="t-small c-bad">{t('console.analysis.merge.invalid')}</p>}
        <div className={styles.filters}>
          <Button size="medium" variant="line" pending={mutation.isPending} disabled={!eligible || !reason.trim()} onClick={() => {
            mutation.mutate({ action: 'propose', from, into, reason, version: hunt.version }, { onSuccess: merge => {
              setEditing(false);
              setReason('');
              setReviewId(merge.id);
            } });
          }}>{t('console.analysis.merge.submit')}</Button>
        </div>
      </div>}
      {!current && error}
      {mutation.data && !current && <p className="t-small" role="status">{t(`console.analysis.merge.${mutation.data.status}`)} · <MergeTitle merge={mutation.data} /></p>}
      {history.length > 0 && <details className={styles.history}>
        <summary className="t-label">{t('console.analysis.merge.history', { versions: hunt.version, proposals: history.length })}</summary>
        <p className="t-label">{t('console.analysis.version', { version: hunt.version })}</p>
        {history.map(item => <details key={item.id} className={styles.snapshot}>
          <summary className="t-small">v{item.baseVersion} · {t(`console.analysis.merge.${item.status}`)} · <MergeTitle merge={item} /></summary>
          <MergeImpact benchmarkId={benchmarkId} hunt={hunt} merge={item} />
        </details>)}
      </details>}
      {current && <Dialog title={<MergeTitle merge={current} />} onClose={close}>
        <div className={styles.filters}>
          <Tag>{t('console.analysis.version', { version: hunt.version })}</Tag>
          <Tag dashed={current.status === 'pending'}>{t(`console.analysis.merge.${current.status}`)}</Tag>
        </div>
        <MergeImpact benchmarkId={benchmarkId} hunt={hunt} merge={current} />
        {error}
        {canEdit && current.status === 'pending' && <div className={styles.section}>
          {decision && <p role="status" className="t-small">{t(`console.analysis.merge.${decision}Impact`, {
            version: current.baseVersion + (decision === 'accept' ? 1 : 0), total: current.affected.length,
          })}</p>}
          <div className={styles.filters}>
            {decision ? <>
              <Button variant="solid" size="medium" pending={mutation.isPending} onClick={() => {
                mutation.mutate({ action: decision, version: current.baseVersion, id: current.id }, { onSuccess: () => { setReviewId(undefined); setDecision(undefined); } });
              }}>{t(`console.analysis.merge.confirm.${decision}`)}</Button>
              <Button variant="quiet" size="medium" disabled={mutation.isPending} onClick={() => setDecision(undefined)}>{t('console.analysis.merge.cancel')}</Button>
            </> : <>
              <Button variant="line" size="medium" onClick={() => setDecision('accept')}>{t('console.analysis.merge.accept')}</Button>
              <Button variant="quiet" size="medium" onClick={() => setDecision('return')}>{t('console.analysis.merge.return')}</Button>
            </>}
          </div>
        </div>}
      </Dialog>}
    </section>
  );
}
