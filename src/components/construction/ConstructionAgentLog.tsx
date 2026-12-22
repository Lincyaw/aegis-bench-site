import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConstructionLogEvent, ConstructionSubmission } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { BackButton, CopyButton, Select } from '../../ui/controls';
import { useDetailLayout } from '../../ui/detailLayout';
import { ChevronIcon } from '../../ui/icons';
import { Tab, TabRow } from '../../ui/navigation';
import { AtifFields } from '../trajectory/AtifStep';
import { ConstructionFollow } from './ConstructionFollow';
import { useLogViewport } from './useLogViewport';
import { CONSTRUCTION_MONITOR_TIME_ZONE, constructionLogOperations, constructionOutputSnippet, constructionToolFailed, constructionToolOutput } from './constructionLogEvents';
import styles from './LiveConstruction.module.css';

export function NoConstructionAgentAttempts() {
  const { t } = useTranslation();
  return <p className={styles.emptyLog}>{t('console.construction.live.noAttempts')}</p>;
}

const FILE_TAB = 'file';
const TOOL_TAB = 'tool';

export function ConstructionEventEvidence({ event }: { event: ConstructionLogEvent }) {
  const blocks = event.details?.content;
  const content = Array.isArray(blocks) && blocks.every(block => block?.type === 'text' && typeof block.text === 'string')
    ? constructionToolOutput(blocks) : undefined;
  const details = content === undefined ? event.details : { ...event.details, content };
  return details ? <AtifFields record={details} /> : <p className={styles.message}>{event.text}</p>;
}

function ConstructionStepDetails({ event, tool, submitted, receipt, time, timeZoneLabel, onBack }: {
  event: ConstructionLogEvent; tool: string; submitted: boolean | undefined;
  receipt: ConstructionSubmission | undefined; time: Intl.DateTimeFormat; timeZoneLabel: string; onBack: () => void;
}) {
  const { t } = useTranslation();
  const [showTool, setShowTool] = useState(false);
  const filename = receipt?.filename ?? t('console.construction.live.submission.file');
  const tab = submitted && !showTool ? FILE_TAB : TOOL_TAB;
  const text = receipt?.text;
  return <section className={styles.step} aria-labelledby="construction-step-title">
    <BackButton onClick={onBack}>{t('console.construction.live.backToSteps')}</BackButton>
    <header className={styles.stepHead}>
      <h3 id="construction-step-title" className="t-heading">{event.details ? tool : t(`console.construction.live.event.${event.kind}`)}</h3>
      {submitted !== undefined && <span className="t-micro" data-tone={submitted ? 'submitted' : 'failed'}>
        {t(`console.construction.live.submission.${submitted ? 'succeeded' : 'failed'}`)}
      </span>}
      <p className={styles.stepMeta}>
        {t('console.construction.live.step', { index: event.index })}
        {event.time && <time dateTime={event.time}>{time.format(new Date(event.time))} {timeZoneLabel}</time>}
      </p>
    </header>
    {submitted && <TabRow current={tab} role="tablist" aria-label={t('console.construction.live.stepViews')}>
      <Tab id={FILE_TAB} current={tab} onSelect={() => setShowTool(false)}>{filename}</Tab>
      <Tab id={TOOL_TAB} current={tab} onSelect={() => setShowTool(true)}>{t('console.construction.live.toolDetails')}</Tab>
    </TabRow>}
    <div className={styles.stepBody} role={submitted ? 'tabpanel' : 'region'}
      aria-label={tab === FILE_TAB ? filename : t('console.construction.live.toolDetails')}>
      {tab === FILE_TAB ? text === undefined ? <p className="t-small c-muted">{t('console.construction.live.noSubmissionFile')}</p> : (
        <>
          <div className={styles.fileHead}><span className="t-mono">{filename}</span>
            <CopyButton label={t('console.construction.live.copySubmission')} text={() => text} />
          </div>
          <pre className={styles.fileText}><code>{text}</code></pre>
        </>
      ) : <ConstructionEventEvidence event={event} />}
    </div>
  </section>;
}

export function ConstructionAgentLog({ events, submission, pending, unavailable, active, choices, selected, onSelect, opened, onOpen }: {
  events: readonly ConstructionLogEvent[]; pending: boolean; unavailable: boolean; active: boolean;
  submission?: ConstructionSubmission;
  choices: readonly { value: string; label: string }[]; selected: string; onSelect: (value: string) => void;
  opened: string | null; onOpen: (index: number | undefined) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const layout = useDetailLayout();
  const { rows, viewport, onScroll, paused, pause, resume, jumpOnce } = useLogViewport<ConstructionLogEvent, HTMLOListElement>(events, active, opened);
  const steps = constructionLogOperations(rows);
  const count = events.length - rows.length;
  const operations = steps.map(({ event, tool }) => {
    const receipt = event.index === submission?.eventIndex ? submission : undefined;
    const submitted = event.submitted ?? (receipt && true);
    return { event, tool, submitted, receipt };
  });
  const current = operations.find(({ event }) => String(event.index) === opened);
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    timeZone: CONSTRUCTION_MONITOR_TIME_ZONE });
  const timeZoneLabel = t('console.construction.monitor.timeZone');
  if (current) {
    return <ConstructionStepDetails key={current.event.index} {...current} time={time} timeZoneLabel={timeZoneLabel}
      onBack={() => onOpen(undefined)} />;
  }
  if (opened !== null && pending && !unavailable) {
    return <div className={styles.step}>
      <BackButton onClick={() => onOpen(undefined)}>{t('console.construction.live.backToSteps')}</BackButton>
      <p className={styles.emptyLog} role="status">{t('console.construction.live.logLoading')}</p>
    </div>;
  }
  return (
    <div className={styles.workspace} data-layout={layout}>
      <div className={styles.toolbar}>
        <Select label={t('console.construction.live.attempts')} choices={choices} value={selected} onChange={onSelect} />
        {events.length > 0 && <ConstructionFollow paused={paused} active={active} disconnected={unavailable}
          additions={count > 0 ? t('console.construction.board.newSteps', { count }) : undefined}
          pause={pause} resume={resume} jumpOnce={jumpOnce} />}
      </div>
      {rows.length ? (
        <ol ref={viewport} className={styles.events} aria-label={t('console.construction.live.steps')} onScroll={onScroll}>
          {operations.map(({ event, tool, submitted }) => {
            const snippet = event.kind === 'toolResult' ? constructionOutputSnippet(event) : undefined;
            return <li key={event.index}>
              <button className={styles.eventButton} type="button" onClick={() => { pause(); onOpen(event.index); }}>
                <span className={styles.eventMeta}>
                  {event.time && <time className="t-mono c-muted" dateTime={event.time}>{time.format(new Date(event.time))}</time>}
                  <span className="t-mono c-muted">{event.index}</span>
                  <span className="t-micro c-muted" data-kind={event.kind}>{t(`console.construction.live.event.${event.kind}`)}</span>
                  {submitted !== undefined && <span className="t-micro" data-tone={submitted ? 'submitted' : 'failed'}>
                    {t(`console.construction.live.submission.${submitted ? 'succeeded' : 'failed'}`)}
                  </span>}
                  {submitted === undefined && constructionToolFailed(event) && (
                    <span className="t-micro" data-tone="failed">{t('console.construction.live.state.failed')}</span>
                  )}
                </span>
                <span className={styles.operation}>{snippet ? `${tool} · ${snippet}` : tool}</span>
                <ChevronIcon />
              </button>
            </li>;
          })}
        </ol>
      ) : <p className={styles.emptyLog} role="status">{t(unavailable ? 'console.construction.live.logUnavailable' : pending ? 'console.construction.live.logLoading' : 'console.construction.live.noEvents')}</p>}
    </div>
  );
}
