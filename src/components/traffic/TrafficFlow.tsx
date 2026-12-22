import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { GradedTrafficInput, TrafficCall, TrafficResponse } from '../../api/types';
import { CodeView } from '../../ui/code';
import { CopyButton, IconButton } from '../../ui/controls';
import { languageOf } from '../../ui/highlight';
import { CloseIcon, EdgeArrowIcon, FileIcon } from '../../ui/icons';
import { Tab, TabRow } from '../../ui/navigation';
import { callOrder } from '../replay/panel';
import { VerdictMark } from './TrafficMarks';
import styles from './TrafficExplorer.module.css';

/** Recorded calls in parent order, with each call and its source position on one row. */
export function TrafficCalls({ calls, selected, onSelect }: {
  calls: TrafficCall[]; selected?: string; onSelect: (spanId: string) => void;
}) {
  const { t } = useTranslation();
  const byId = new Map(calls.map(call => [call.spanId, call]));
  const ordered = callOrder(calls.map(call => call.parentId !== undefined && !byId.has(call.parentId) ? { ...call, parentId: undefined } : call));
  const branched = [...Map.groupBy(calls, call => call.parentId)].some(([parent, children]) => parent !== undefined && children.length > 1);
  return (
    <>
      <div className={styles.callColumns}><span>{t('traffic.explorer.calls')}</span>
        {calls.some(call => call.source !== undefined) && <span>{t('traffic.explorer.locations')}</span>}
      </div>
      <ol className={styles.calls}>
        {ordered.map(({ span, depth }, index) => {
          const source = span.source;
          const parent = span.parentId === undefined ? undefined : byId.get(span.parentId);
          const direct = index > 0 && span.parentId === ordered[index - 1].span.spanId;
          const marked = selected === span.spanId;
          const callLabel = (
            <>
              <span>
                {span.service && <span className="t-mono c-muted">{span.service}</span>}
                <span className="t-mono">{span.name}</span>
              </span>
              {span.status === 'error' && <VerdictMark qualified={false} label={t('traffic.result.failed')} />}
            </>
          );
          return (
            <li key={span.spanId} className={styles.callRow}>
              <div className={styles.callLane} style={{ '--call-depth': branched ? Math.min(depth, 4) : 0 } as CSSProperties}>
                {parent && <span className={styles.callArrow} data-direct={direct ? '' : undefined} aria-hidden="true"><EdgeArrowIcon direction="right" /></span>}
                {source ? (
                  <button type="button" className={styles.callCard} aria-pressed={marked} title={parent && t('traffic.explorer.calledBy', { call: parent.name })}
                    onClick={() => onSelect(span.spanId)}>
                    {callLabel}
                  </button>
                ) : (
                  <div className={styles.callCard} title={parent && t('traffic.explorer.calledBy', { call: parent.name })}>
                    {callLabel}
                  </div>
                )}
              </div>
              {source && (
                <>
                  <span className={styles.callLink} data-marked={marked ? '' : undefined} aria-hidden="true" />
                  <button type="button" className={styles.sourceCard} aria-pressed={marked} onClick={() => onSelect(span.spanId)}>
                    <FileIcon />
                    <span className="t-mono">{source.path}:{source.lines.from}</span>
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function TrafficResponseCard({ label, response }: { label: string; response: TrafficResponse }) {
  const { t } = useTranslation();
  return (
    <div className={styles.response} data-passed={response.passed ? '' : undefined} data-unrecorded={response.recorded === false ? '' : undefined}>
      <div className={styles.responseHead}>
        {response.recorded !== false && <VerdictMark qualified={response.passed} label={t(response.passed ? 'traffic.result.passed' : 'traffic.result.failed')} />}
        <span className="t-label">{label}</span>
        {response.recorded !== false && response.status !== undefined && <span className={clsx(styles.status, 't-numeric', response.passed ? 'c-ok' : 'c-bad')}>{response.status}</span>}
      </div>
      {response.recorded === false ? <pre className="t-mono">{t('traffic.explorer.noResponse')}</pre>
        : response.text && <pre className="t-mono">{response.text}</pre>}
    </div>
  );
}

/** The recorded response pair or the exact source range reached by the selected call. */
export function TrafficRequestDetail({ input, call, onResult, onSource, onClose }: {
  input: GradedTrafficInput; call?: TrafficCall; onResult: () => void; onSource: (spanId: string) => void; onClose?: () => void;
}) {
  const { t } = useTranslation();
  const firstSource = input.calls?.find(entry => entry.source !== undefined);
  const source = call?.source;
  const tab = source ? 'source' : 'result';
  return (
    <section className={styles.panel} aria-label={t('traffic.explorer.detail')}>
      <header className={styles.panelHeader}>
        <h3 className="t-heading">{t('traffic.explorer.detail')}</h3>
        <span className={styles.detailActions}>
          <CopyButton compact label={t('traffic.explorer.copyPair')} text={() => JSON.stringify({ request: input.request, parameters: input.parameters, fix: input.fix, submission: input.submission }, null, 2)} />
          {onClose && <IconButton label={t('ui.closeDetail')} variant="quiet" size="small" onClick={onClose}><CloseIcon /></IconButton>}
        </span>
      </header>
      <div className={styles.panelBody}>
        <p className={clsx(styles.requestName, 't-mono')}>{input.request}</p>
        {!input.calls?.length && <p className="t-small c-muted">{t('traffic.explorer.noCalls')}</p>}
        {firstSource && (
          <TabRow current={tab} role="tablist" aria-label={t('traffic.explorer.detail')}>
            <Tab id="result" current={tab} onSelect={onResult}>{t('traffic.explorer.result')}</Tab>
            <Tab id="source" current={tab} onSelect={() => onSource(firstSource.spanId)}>{t('traffic.explorer.source')}</Tab>
          </TabRow>
        )}
        {source ? (
          <>
            <div className={styles.sourcePath}>
              <FileIcon />
              <span className="t-mono">{source.path}</span>
              <span className="t-numeric">{source.lines.from === source.lines.to ? source.lines.from : `${source.lines.from}–${source.lines.to}`}</span>
            </div>
            {source.excerpt && (
              <CodeView text={source.excerpt.text} language={languageOf(source.path)} startLine={source.excerpt.start} mark={source.lines} />
            )}
          </>
        ) : (
          <>
            {input.parameters !== undefined && (
              <>
                <h4 className="t-label">{t('traffic.explorer.parameters')}</h4>
                <pre className={clsx(styles.parameters, 't-mono')}>{input.parameters}</pre>
              </>
            )}
            <h4 className="t-label">{t('traffic.explorer.comparison')}</h4>
            <TrafficResponseCard label={t('runs.traffic.reference')} response={input.fix} />
            <TrafficResponseCard label={t('runs.traffic.observedResponse')} response={input.submission} />
          </>
        )}
      </div>
    </section>
  );
}
