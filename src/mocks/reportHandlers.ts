import { delay } from 'msw';
import { mayEdit, refusalFor } from './members';
import { http } from './protocol';
import {
  createReport, discardReport, editReport, reportById, reportBySlug, reportDraftOf, reportSummaryOf, reportsNaming, reviewReport, reviewRefusalOf,
  revisionOf, sourcesProblemOf, submitReport, uncheckedOf,
} from './reports';
import { SIGN_IN_REQUIRED, sessionUserOf } from './session';

/** The report drafts' operations: every member reads them, and editors write, submit, review and discard them. */
export const reportHandlers = [
  http.get('/console/reports', async ({ cookies, query, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    await delay(80);
    const reports = reportsNaming(query.get('benchmarkId') ?? '', query.get('status') ?? undefined);
    return response(200).json(reports.map(report => reportSummaryOf(report, user)));
  }),

  http.post('/console/reports', async ({ cookies, request, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const report = await request.json();
    await delay(160);
    if (reportBySlug(report.slug)) {
      return response(409).json({ code: 'duplicate', message: `${report.slug} has a draft already` });
    }
    const problem = sourcesProblemOf(report.sources);
    if (problem) {
      return response(422).json({ message: problem });
    }
    return response(200).json(reportDraftOf(createReport(report, user.account), user));
  }),

  http.get('/console/reports/{reportId}', ({ cookies, params, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    const report = reportById(params.reportId);
    return report ? response(200).json(reportDraftOf(report, user)) : response(404).json({ message: `no report ${params.reportId}` });
  }),

  http.put('/console/reports/{reportId}', async ({ cookies, params, request, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const edit = await request.json();
    await delay(140);
    const report = reportById(params.reportId);
    if (!report) {
      return response(404).json({ message: `no report ${params.reportId}` });
    }
    if (report.status !== 'draft') {
      return response(409).json({ code: 'status', message: `report ${report.id} is ${report.status}; only a draft changes` });
    }
    if (revisionOf(report) !== edit.baseRevision) {
      return response(409).json({ code: 'revision', message: 'a newer draft is available' });
    }
    const problem = sourcesProblemOf(edit.sources);
    if (problem) {
      return response(422).json({ message: problem });
    }
    return response(200).json(reportDraftOf(editReport(report, edit, user.account), user));
  }),

  http.post('/console/reports/{reportId}/submit', async ({ cookies, params, request, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const { baseRevision } = await request.json();
    await delay(160);
    const report = reportById(params.reportId);
    if (!report) {
      return response(404).json({ message: `no report ${params.reportId}` });
    }
    if (report.status !== 'draft' || baseRevision !== revisionOf(report)) {
      return response(409).json({ code: report.status !== 'draft' ? 'status' : 'revision', message: 'the report changed before submission' });
    }
    const unchecked = uncheckedOf(report);
    if (unchecked.length > 0) {
      return response(409).json({ code: 'checks', message: `${unchecked.length} checks are not ticked off` });
    }
    return response(200).json(reportDraftOf(submitReport(report, user.account), user));
  }),

  http.post('/console/reports/{reportId}/reviews', async ({ cookies, params, request, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    const review = await request.json();
    await delay(160);
    const report = reportById(params.reportId);
    if (!report) {
      return response(404).json({ message: `no report ${params.reportId}` });
    }
    if (revisionOf(report) !== review.baseRevision) {
      return response(409).json({ code: 'revision', message: 'the submission has changed' });
    }
    const conflict = reviewRefusalOf(report, user.account);
    if (conflict) {
      return response(409).json({ code: 'review', message: conflict });
    }
    return response(200).json(reportDraftOf(reviewReport(report, review, user.account), user));
  }),

  http.delete('/console/reports/{reportId}', async ({ cookies, params, query, response }) => {
    const user = sessionUserOf(cookies);
    if (!user) {
      return response(401).json(SIGN_IN_REQUIRED);
    }
    if (!mayEdit(user.role)) {
      return response(403).json(refusalFor(user, 'editor'));
    }
    await delay(120);
    const report = reportById(params.reportId);
    if (!report) {
      return response(404).json({ message: `no report ${params.reportId}` });
    }
    if (Number(query.get('baseRevision')) !== revisionOf(report)) {
      return response(409).json({ code: 'revision', message: 'the report changed before it could be discarded' });
    }
    discardReport(report);
    return response(200).json(reportsNaming('', undefined).map(item => reportSummaryOf(item, user)));
  }),
];
