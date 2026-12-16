import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { useDeferredValue, useState, type FormEvent } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import {
  useConsoleBenchmark, useConsoleUser, useDiscardReport, useReportDraft, useReviewReport, useSettings, useSubmitReport, useUpdateReport,
} from '../../../api/consoleClient';
import { ReportFrontmatter } from '../../../api/reportFrontmatter';
import type { ReportDraft } from '../../../api/types';
import { DocumentBody } from '../../../articles/Document';
import { evaluateDocument } from '../../../articles/evaluate';
import { reportFileOf } from '../../../articles/library';
import { RunCard, RunNumber } from '../../../articles/runBlocks';
import { DocumentEditor, ReportFiles, ReviewHistory } from '../../../components/report/ReportDocument';
import { ReportStatusTag } from '../../../components/report/ReportLabels';
import { ChangeFailure } from '../../../components/change/ChangeFailure';
import { DiscardAfterConfirm } from '../../../components/change/DiscardAfterConfirm';
import { hasUnsavedChange } from '../../../components/change/unsavedChange';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { useLocale, useLocalizedNavigate } from '../../../i18n/localeContext';
import { dateTimeOf } from '../../../i18n/locales';
import { consoleBenchmarkPath } from '../../../routes/console';
import { consoleReportsPath } from '../../../routes/consoleReports';
import { HintedHeading } from '../../../ui/content';
import content from '../../../ui/content.module.css';
import { Button, SubmitButton, TextArea, ToggleChip } from '../../../ui/controls';
import { InfoHint } from '../../../ui/hint';
import styles from './ReportPages.module.css';

/** A report draft: its documents in each language beside their preview, the checks before review, its reviews and its files. */
export function ReportEditorPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { benchmarkId = '', reportId = '' } = useParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const report = useReportDraft(reportId);
  const editor = useConsoleUser().can.edit;
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.reports.title'), to: consoleReportsPath(benchmark.id) }, { label: report.slug }]}
        title={report.title[locale]} about={t(`console.report.about.${report.status}`)}
      />
      <div className={styles.facts}>
        <ReportStatusTag status={report.status} />
        <span className="t-mono c-faint">{report.author} · {dateTimeOf(locale, report.updatedAt)}</span>
        {report.status !== 'draft' && <span className="t-small c-muted">{t('console.reports.approvalsOf', { approvals: report.approvals, required: report.approvalsRequired })}</span>}
      </div>
      <ReportDraftEditor key={report.id} report={report} />
      {report.status === 'inReview' && <ReportReview report={report} />}
      {report.status === 'approved' && <ReportFiles report={report} fileOf={fileLocale => reportFileOf(report.slug, fileLocale)} />}
      {report.reviews.length > 0 && <ReviewHistory report={report} />}
      {editor && <DiscardReport benchmarkId={benchmark.id} reportId={report.id} />}
    </div>
  );
}

/** The draft's documents and checks as they are being changed, saved whole, and submitted once saved with every check ticked. */
export function ReportDraftEditor({ report }: { report: ReportDraft }) {
  const { t } = useTranslation();
  const [sources, setSources] = useState(report.sources);
  const [checked, setChecked] = useState(report.checked);
  const currentChecks = useSettings().publication.reportChecks;
  const checks = report.status === 'draft' ? currentChecks : report.checked;
  const editing = report.canEdit;
  const update = useUpdateReport(report.id);
  const submit = useSubmitReport(report.id);
  const unsaved = hasUnsavedChange({ sources, checked }, { sources: report.sources, checked: report.checked });
  const ready = !unsaved && checks.every(check => checked.includes(check));
  return (
    <>
      <DocumentEditor fileOf={locale => reportFileOf(report.slug, locale)} sources={sources} editing={editing} onChange={setSources} preview={(source, format) => <ReportPreview source={source} format={format} />} />
      <section className={clsx(content.panel, styles.checks)}>
        <div className={styles.checksHead}>
          <h2 className="t-heading">{t('console.report.checks')}</h2>
          <span className="t-small c-muted">{t('console.report.checksDone', { done: checks.filter(check => checked.includes(check)).length, total: checks.length })}</span>
        </div>
        <div className={styles.chips}>
          {checks.map(check => (
            <ToggleChip key={check} pressed={checked.includes(check)} disabled={!editing} onToggle={() => setChecked(checked.includes(check) ? checked.filter(item => item !== check) : [...checked, check])}>{check}</ToggleChip>
          ))}
        </div>
      </section>
      {editing && (
        <div className={styles.buttons}>
          <Button variant={ready ? 'line' : 'solid'} onClick={() => update.mutate({ sources, checked })}>{t('console.report.save')}</Button>
          {ready
            ? <Button variant="solid" onClick={() => submit.mutate()}>{t('console.report.submit')}</Button>
            : (
              <>
                {unsaved && <p className="t-small c-muted">{t('console.report.unsaved')}</p>}
                <InfoHint label={t('ui.about', { subject: t('console.report.submit') })}>{t('console.report.checksFirst')}</InfoHint>
              </>
            )}
        </div>
      )}
      <ChangeFailure error={update.error} reasons={{ 409: t('console.report.changedElsewhere'), 422: t('console.report.badFrontmatter') }} />
      <ChangeFailure error={submit.error} reasons={{ 409: t('console.report.checksFirst') }} />
    </>
  );
}

/** A document as the public site will show it, compiled as the author types; a document that does not compile or render says why. */
export function ReportPreview({ source, format }: { source: string; format: 'md' | 'mdx' }) {
  const { t } = useTranslation();
  const typed = useDeferredValue(source);
  const preview = useQuery({ queryKey: ['reportPreview', format, typed], queryFn: () => evaluateDocument(typed, format), placeholderData: keepPreviousData, gcTime: 0 });
  const frontmatter = preview.data && ReportFrontmatter.safeParse(preview.data.frontmatter);
  return (
    <div className={clsx(content.panel, styles.preview)} role="region" aria-label={t('console.report.preview')}>
      {preview.error && <p className="t-small c-bad" role="alert">{t('console.report.compileFailed', { message: preview.error.message })}</p>}
      {frontmatter && (frontmatter.success ? (
        <header className={styles.previewHead}>
          <span className="t-micro c-faint">{t('console.report.previewEyebrow', { date: frontmatter.data.date })}</span>
          <h1 className="t-title">{frontmatter.data.title}</h1>
          <p className="t-lead c-muted">{frontmatter.data.summary}</p>
        </header>
      ) : <p className="t-small c-bad">{t('console.report.badFrontmatter')}</p>)}
      {preview.data && (
        <ErrorBoundary resetKeys={[typed]} fallbackRender={({ error }) => <p className="t-small c-bad" role="alert">{t('console.report.renderFailed', { message: error instanceof Error ? error.message : String(error) })}</p>}>
          <DocumentBody Content={preview.data.Content} blocks={{ RunCard, RunNumber }} />
        </ErrorBoundary>
      )}
    </div>
  );
}

/** Reviewing a submitted draft: any editor but its author, once per submission, approves it or returns it with a comment. */
export function ReportReview({ report }: { report: ReportDraft }) {
  const { t } = useTranslation();
  const user = useConsoleUser();
  const review = useReviewReport(report.id);
  const [comment, setComment] = useState('');
  const role = report.canReview ? 'reviewer' : report.reviewed ? 'done' : user.can.edit ? 'author' : 'viewer';
  const requestChanges = (event: FormEvent) => {
    event.preventDefault();
    review.mutate({ verdict: 'requestChanges', comment });
  };
  return (
    <section className={clsx(content.panel, styles.action)}>
      <HintedHeading rank="h2" className="t-heading" title={t('console.report.review.title')} about={t(`console.report.review.note.${role}`)} />
      {role === 'reviewer' && (
        <>
          <div className={styles.buttons}><Button variant="solid" onClick={() => review.mutate({ verdict: 'approve' })}>{t('console.report.review.approve')}</Button></div>
          <form className={styles.requestChanges} onSubmit={requestChanges}>
            <TextArea label={t('console.report.review.comment')} rows={3} value={comment} onChange={setComment} />
            <div><SubmitButton variant="line" pending={review.isPending}>{t('console.report.review.requestChanges')}</SubmitButton></div>
          </form>
        </>
      )}
      <ChangeFailure error={review.error} reasons={{ 409: t('console.report.review.conflict') }} />
    </section>
  );
}

/** Dropping a draft, such as one whose files are committed, which asks again first; the reports open afterwards. */
export function DiscardReport({ benchmarkId, reportId }: { benchmarkId: string; reportId: string }) {
  const { t } = useTranslation();
  const navigate = useLocalizedNavigate();
  const discard = useDiscardReport(reportId);
  return (
    <DiscardAfterConfirm
      labels={{ discard: t('console.report.discard'), lead: t('console.report.discardLead'), confirm: t('console.report.confirmDiscard'), cancel: t('console.report.cancel') }}
      error={discard.error}
      onConfirm={() => discard.mutate(undefined, { onSuccess: () => navigate(consoleReportsPath(benchmarkId)) })}
    />
  );
}
