import { useTranslation } from 'react-i18next';
import type { GradedTrafficClass, TrafficOutcome } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { IconButton, TextLink } from '../../ui/controls';
import { InfoHint } from '../../ui/hint';
import { CheckIcon, ChevronIcon, CloseIcon, SidebarIcon } from '../../ui/icons';
import { CountBar, KindMark, ResultMark, VerdictMark, VisibleMark } from '../traffic/TrafficMarks';
import type { GradingBlockProps } from './GradingBlocks';
import styles from './TrafficGrading.module.css';

function FailedInputs({ outcome }: { outcome: TrafficOutcome }) {
  const { t } = useTranslation();
  const label = {
    notRun: t('traffic.result.notRun'),
    passed: t('runs.traffic.noneFailed'),
    failed: t('runs.traffic.allFailed', { count: outcome.failed }),
    partial: t('runs.traffic.someFailed', { count: outcome.failed }),
  }[outcome.result];
  return <span className={styles.outcome}><ResultMark result={outcome.result} /><span className="t-numeric">{label}</span></span>;
}

/** What a class holds beyond its row: what it aims at, how the failures look, and each input against the reference fix. */
function ClassDetail({ trafficClass, constructionPath, onTrafficInput }: {
  trafficClass: GradedTrafficClass; constructionPath?: string; onTrafficInput?: GradingBlockProps['onTrafficInput'];
}) {
  const { t } = useTranslation();
  const { submission } = trafficClass;
  return (
    <div className={styles.detail}>
      <p className={styles.original}>
        <span className="t-micro c-muted">{t('runs.traffic.original')}</span>
        <span className="t-mono">{trafficClass.name}</span>
        <span className="t-small c-muted">{t(`traffic.kindHint.${trafficClass.kind}`)}</span>
      </p>
      <p className={styles.facts}>
        <span className="t-small c-muted">{[trafficClass.code && t('traffic.target', { code: trafficClass.code }), submission.result === 'notRun' ? t('traffic.result.notRun') : t('traffic.failedOf', { failed: submission.failed, total: submission.total })].filter(Boolean).join(' · ')}</span>
        {constructionPath && <TextLink className="t-small" to={constructionPath}>{t('runs.traffic.inConstruction')}</TextLink>}
      </p>
      {trafficClass.signatures.length > 0 && (
        <div className={styles.signatures}>
          <span className="t-micro c-faint">{t('traffic.signatures')}</span>
          {trafficClass.signatures.map(signature => <span key={signature.text} className="t-mono">{signature.text} <span className="c-faint">{signature.count}</span></span>)}
        </div>
      )}
      {trafficClass.inputs.length === 0 ? <p className="t-small c-muted">{t('runs.traffic.noSamples')}</p> : (
        <div className={styles.inputs} role="table" aria-label={t('traffic.request')}>
          <div className={styles.inputRow} role="row">
            <span role="columnheader" className="t-micro c-faint">{t('traffic.request')}</span>
            <span role="columnheader" className="t-micro c-faint">{t('runs.traffic.referenceResponse')}</span>
            <span role="columnheader" className="t-micro c-faint">{t('runs.traffic.observedResponse')}</span>
            {onTrafficInput && <span role="columnheader" aria-label={t('traffic.explorer.detail')} />}
          </div>
          {trafficClass.inputs.map((input, position) => (
            <div key={position} className={styles.inputRow} role="row">
              <span role="cell" className="t-mono">{input.request}</span>
              {[input.fix, input.submission].map((response, index) => (
                <span key={index} role="cell" className={styles.response} data-passed={response.recorded === false ? undefined : response.passed}>
                  <span className={styles.caption}>{t(index === 0 ? 'runs.traffic.referenceResponse' : 'runs.traffic.observedResponse')}</span>
                  {response.recorded === false ? <span className="t-small c-muted">{t('traffic.explorer.noResponse')}</span> : <>
                    <span role="img" aria-label={t(response.passed ? 'traffic.result.passed' : 'traffic.result.failed')}>{response.passed ? <CheckIcon /> : <CloseIcon />}</span>
                    <span className="t-mono">{response.text}</span>
                  </>}
                </span>
              ))}
              {onTrafficInput && <span role="cell"><IconButton label={`${t('traffic.explorer.detail')} · ${input.request}`} variant="quiet" size="small"
                onClick={() => onTrafficInput(trafficClass.id, position)}><SidebarIcon /></IconButton></span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The submission against each traffic class of the task: the reference fix's result beside the submission's, and the
 * class's verdict. A class opens in place to its failing inputs, one class at a time.
 */
export function TrafficGrading({ run, check, onCheck, constructionPath, onTrafficInput }: GradingBlockProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { traffic } = run.grading;
  if (!traffic) {
    throw new Error(`run ${run.id} has no traffic grading though its benchmark shows one`);
  }
  const most = Math.max(...traffic.classes.map(item => item.inputCount));
  return (
    <section className={styles.block} aria-label={t('runs.traffic.title')}>
      <div className={styles.summary}>
        <span className="t-label">{t('runs.traffic.title')}</span>
        <InfoHint label={t('ui.about', { subject: t('runs.traffic.title') })}>{t('runs.traffic.intro')}</InfoHint>
        <span className="t-small c-muted">{t('runs.traffic.summary', { attempt: traffic.attempt, classes: traffic.total, inputs: groupedNumber(locale, traffic.inputCount) })}</span>
        <span className={styles.tally}>
          <VerdictMark qualified label={t('runs.traffic.passed')} /><span className="t-numeric">{t('runs.traffic.qualified', { count: traffic.passCount })}</span>
          <VerdictMark qualified={false} label={t('runs.traffic.failed')} /><span className="t-numeric">{t('runs.traffic.unqualified', { count: traffic.total - traffic.passCount })}</span>
        </span>
      </div>
      <div className={styles.table} role="table" aria-label={t('runs.traffic.title')}>
        <div className={styles.row} role="row">
          <span role="columnheader" className="t-micro c-faint">{t('runs.traffic.trafficClass')}</span>
          <span role="columnheader" className="t-micro c-faint">{t('runs.traffic.reference')}</span>
          <span role="columnheader" className="t-micro c-faint">{t('runs.traffic.failedInputs')}</span>
          <span role="columnheader" className="t-micro c-faint">{t('runs.traffic.verdict')}</span>
        </div>
        {traffic.classes.map(item => {
          const open = check === item.id;
          return (
            <div key={item.id} role="rowgroup" className={styles.item}>
              <div className={styles.row} role="row" data-open={open ? '' : undefined}>
                <span role="rowheader">
                  <button type="button" className={styles.head} aria-expanded={open} onClick={() => onCheck(open ? undefined : item.id)}>
                    <span className={styles.chevron}><ChevronIcon /></span>
                    {item.code || item.visibleToAgent ? <span className={styles.code}>{item.code ?? t('traffic.symptom')}</span> : null}
                    <KindMark kind={item.kind} />
                    {item.visibleToAgent && <VisibleMark />}
                    <span className={styles.name}>{item.name}</span>
                    <span className={styles.inputCount}>{t('traffic.inputs', { count: item.inputCount })}</span>
                    <CountBar count={item.inputCount} most={most} />
                  </button>
                </span>
                <span role="cell">
                  <span className={styles.caption}>{t('runs.traffic.reference')}</span>
                  <span className={styles.outcome}><ResultMark result={item.fix.result} /><span className="t-small">{t(`traffic.result.${item.fix.result}`)}</span>{item.fix.failed > 0 && <span className="t-numeric">{item.fix.failed}/{item.fix.total}</span>}</span>
                </span>
                <span role="cell">
                  <span className={styles.caption}>{t('runs.traffic.failedInputs')}</span>
                  <FailedInputs outcome={item.submission} />
                </span>
                <span role="cell">
                  <span className={styles.caption}>{t('runs.traffic.verdict')}</span>
                  <span className={styles.outcome}><VerdictMark qualified={item.passed} label={t(item.passed ? 'runs.traffic.passed' : 'runs.traffic.failed')} /><span className="t-small">{t(item.passed ? 'traffic.result.passed' : 'traffic.result.failed')}</span></span>
                </span>
              </div>
              {open && <ClassDetail trafficClass={item} constructionPath={constructionPath?.(item.id)} onTrafficInput={onTrafficInput} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}
