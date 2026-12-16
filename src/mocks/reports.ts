import { readReportHeader } from '../api/reportHeader';
import { localeValues } from '../api/schema';
import type { ConsoleUser, NewReport, ReportDraft, ReportDraftRecord, ReportDraftSummary, ReportEdit, ReportReview, ReportSources, ReviewRequest } from '../api/types';
import { hasBenchmark } from './benchmarks';
import { openedIndexes } from './records';
import { currentSettings } from './settings';

/*
 * Report drafts: written and reviewed here, then committed as files, which the console does not do itself. The drafts
 * live in memory, so a reload brings back the ones reports.json holds.
 */

let reports: ReportDraftRecord[] | undefined;
let nextReportNumber: number | undefined;

/** The drafts as changed since the server opened the data directory. */
export function currentReports(): ReportDraftRecord[] {
  reports ??= structuredClone(openedIndexes().reports);
  return reports;
}

/** What is wrong with a document's frontmatter, if anything; a draft is saved only when nothing is. */
export function frontmatterProblemOf(locale: string, source: string): string | undefined {
  const { issue } = readReportHeader(source, hasBenchmark);
  return issue ? `${locale} line ${issue.line}: invalid ${issue.field}` : undefined;
}

export function sourcesProblemOf(sources: ReportSources): string | undefined {
  return localeValues.map(locale => frontmatterProblemOf(locale, sources[locale])).find(problem => problem !== undefined);
}

/** The frontmatter of a document the store accepted, which is always well formed. */
export function frontmatterOf(source: string) {
  const { data } = readReportHeader(source, hasBenchmark);
  if (!data) {
    throw new Error('a document the store accepted has invalid frontmatter');
  }
  return data;
}

/** The reviews of a draft's last submission. */
export function currentReviewsOf(report: ReportDraftRecord): ReportReview[] {
  return report.reviews.filter(review => report.submittedAt !== undefined && review.at >= report.submittedAt);
}

/** Why a member's review of a draft is refused, if it is: the draft is not in review, or the member wrote it or reviewed it already. */
export function reviewRefusalOf(report: ReportDraftRecord, account: string): string | undefined {
  return report.status !== 'inReview' ? `report ${report.id} is ${report.status}, not in review`
    : report.author === account ? 'an author does not review their own report'
    : currentReviewsOf(report).some(review => review.reviewer === account) ? `${account} has reviewed this submission already` : undefined;
}

function reportMetadataOf(report: ReportDraftRecord) {
  const zh = frontmatterOf(report.sources['zh-CN']);
  const en = frontmatterOf(report.sources.en);
  return { title: { 'zh-CN': zh.title, en: en.title }, benchmarkIds: [...new Set([...zh.benchmarks, ...en.benchmarks])] };
}

export function reportSummaryOf(report: ReportDraftRecord, user: ConsoleUser): ReportDraftSummary {
  return {
    id: report.id, slug: report.slug, ...reportMetadataOf(report),
    status: report.status, author: report.author, updatedAt: report.updatedAt, submittedAt: report.submittedAt,
    revision: revisionOf(report), updatedBy: report.updatedBy ?? report.author,
    approvals: currentReviewsOf(report).filter(review => review.verdict === 'approve').length,
    approvalsRequired: report.status === 'draft' ? currentSettings().publication.reportReviewers : report.approvalsRequired,
    canReview: user.can.edit && reviewRefusalOf(report, user.account) === undefined,
    reviewed: currentReviewsOf(report).some(review => review.reviewer === user.account),
  };
}

/** A draft as a member reads it, with whether they may review it and whether they have. */
export function reportDraftOf(report: ReportDraftRecord, user: ConsoleUser): ReportDraft {
  return {
    ...reportSummaryOf(report, user), sources: report.sources, checked: report.checked, reviews: report.reviews,
    selections: report.selections ?? { 'zh-CN': report.checked, en: report.checked },
    canEdit: user.can.edit && report.status === 'draft',
  };
}

/** The drafts, newest first, those naming the benchmark and those in the status when they are given. */
export function reportsNaming(benchmarkId: string, status: ReportDraft['status'] | undefined): ReportDraftRecord[] {
  return currentReports()
    .filter(report => (!benchmarkId || reportMetadataOf(report).benchmarkIds.includes(benchmarkId)) && (!status || report.status === status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function reportById(reportId: string): ReportDraftRecord | undefined {
  return currentReports().find(report => report.id === reportId);
}

export function reportBySlug(slug: string): ReportDraftRecord | undefined {
  return currentReports().find(report => report.slug === slug);
}

/** Legacy drafts start at revision one. Every successful write, including a review, advances the revision. */
export function revisionOf(report: ReportDraftRecord): number {
  return report.revision ?? 1;
}

function stamp(report: ReportDraftRecord, account: string) {
  return { updatedBy: account, updatedAt: new Date().toISOString(), revision: revisionOf(report) + 1 };
}

/** The checks of the settings a draft has not ticked off. */
export function uncheckedOf(report: ReportDraftRecord): string[] {
  return currentSettings().publication.reportChecks.filter(check => !localeValues.every(locale => (report.selections?.[locale] ?? report.checked).includes(check)));
}

export function createReport(report: NewReport, author: string): ReportDraftRecord {
  nextReportNumber ??= currentReports().length + 1;
  const record: ReportDraftRecord = {
    id: `report-${nextReportNumber++}`, slug: report.slug, sources: report.sources, status: 'draft', author,
    updatedAt: new Date().toISOString(), checked: [], reviews: [], approvalsRequired: currentSettings().publication.reportReviewers,
  };
  currentReports().push(record);
  return record;
}

export function editReport(report: ReportDraftRecord, edit: ReportEdit, account: string): ReportDraftRecord {
  const checks = currentSettings().publication.reportChecks;
  const selections = {
    'zh-CN': checks.filter(check => edit.selections['zh-CN'].includes(check)),
    en: checks.filter(check => edit.selections.en.includes(check)),
  };
  const checked = checks.filter(check => localeValues.every(locale => selections[locale].includes(check)));
  return Object.assign(report, { ...stamp(report, account), sources: edit.sources, checked, selections });
}

export function submitReport(report: ReportDraftRecord, account: string): ReportDraftRecord {
  const saved = stamp(report, account);
  const { reportChecks, reportReviewers } = currentSettings().publication;
  return Object.assign(report, {
    ...saved, status: 'inReview', submittedAt: saved.updatedAt, checked: [...reportChecks], approvalsRequired: reportReviewers,
    selections: { 'zh-CN': [...reportChecks], en: [...reportChecks] },
  });
}

/** Records a review: a request for changes returns the draft to its author, and enough approvals approve it. */
export function reviewReport(report: ReportDraftRecord, request: ReviewRequest, reviewer: string): ReportDraftRecord {
  const saved = stamp(report, reviewer);
  report.reviews.push({ reviewer, verdict: request.verdict, comment: request.comment, at: saved.updatedAt });
  const approvals = currentReviewsOf(report).filter(review => review.verdict === 'approve').length;
  const status = request.verdict === 'requestChanges' ? 'draft' : approvals >= report.approvalsRequired ? 'approved' : 'inReview';
  return Object.assign(report, { status, ...saved });
}

export function discardReport(report: ReportDraftRecord) {
  currentReports().splice(currentReports().indexOf(report), 1);
}
