import { clsx } from 'clsx';
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { GradedTrafficInput, TrafficRequestGroup, TrafficResponse } from '../../api/types';
import { Select, TextLink } from '../../ui/controls';
import { DetailLayoutContext } from '../../ui/detailLayout';
import { ChevronIcon } from '../../ui/icons';
import { ResizeHandle } from '../../ui/resizer';
import { DropdownDetail } from '../../ui/split';
import { useStoredSize } from '../../ui/storedSize';
import { useWidth } from '../../ui/useWidth';
import { useWindowFoot } from '../../ui/windowFoot';
import { TrafficCalls, TrafficRequestDetail } from './TrafficFlow';
import { VerdictMark } from './TrafficMarks';
import styles from './TrafficExplorer.module.css';

const HANDLE_WIDTH = 16;
const LIST_MIN = 216;
const FLOW_MIN = 416;
const DETAIL_MIN = 320;
const OVERVIEW_LIST = 312;
const DETAIL_LIST = 248;
const DETAIL_WIDTH = 328;
const OVERVIEW_WIDTH_KEY = 'aegis.traffic.overviewListWidth';
const LIST_WIDTH_KEY = 'aegis.traffic.listWidth';
const DETAIL_WIDTH_KEY = 'aegis.traffic.detailWidth';

export interface TrafficSelection {
  group?: string;
  request?: number;
  call?: string;
  results?: boolean;
  failed?: boolean;
  collapsed?: boolean;
}

export function TrafficStatus({ response }: { response: TrafficResponse }) {
  const { t } = useTranslation();
  const verdict = t(response.passed ? 'traffic.result.passed' : 'traffic.result.failed');
  if (response.recorded === false) {
    return <span className="t-micro c-muted">{t('traffic.explorer.noResponse')}</span>;
  }
  return response.status === undefined
    ? <VerdictMark qualified={response.passed} label={verdict} />
    : <span role="img" aria-label={`${response.status} · ${verdict}`} title={verdict} className={clsx(styles.status, 't-numeric', response.passed ? 'c-ok' : 'c-bad')}>{response.status}</span>;
}

export function TrafficRequestList({ groups, selected, onSelect, inlineDetail }: {
  groups: (TrafficRequestGroup & { code?: string })[]; selected: TrafficSelection; onSelect: (selection: TrafficSelection) => void; inlineDetail?: ReactNode;
}) {
  const { t } = useTranslation();
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = list.current;
    const current = container?.querySelector('[aria-pressed="true"]');
    if (container && current && container.scrollHeight > container.clientHeight) {
      const row = current.getBoundingClientRect();
      const panel = container.getBoundingClientRect();
      if (row.top < panel.top || row.bottom > panel.bottom) {
        container.scrollTop += row.top - panel.top;
      }
    }
  }, [selected.group, selected.request, selected.failed]);
  return (
    <section className={styles.panel} aria-label={t('runs.traffic.trafficClass')}>
      <header className={styles.panelHeader}>
        <h3 className="t-heading">{t('runs.traffic.trafficClass')}</h3>
        <Select label={t('traffic.explorer.filter')} variant="quiet" value={selected.failed ? 'failed' : 'all'} choices={[
          { value: 'all', label: t('traffic.explorer.all') }, { value: 'failed', label: t('traffic.explorer.failedOnly') },
        ]} onChange={value => onSelect({ ...selected, failed: value === 'failed' })} />
      </header>
      <div ref={list} className={clsx(styles.panelBody, styles.requestList)}>
        {groups.map(group => {
          const open = group.id === selected.group;
          return (
            <div key={group.id} className={styles.requestGroup}>
              <button type="button" className={styles.groupButton} aria-expanded={open}
                title={group.inputCount === undefined ? undefined : t('traffic.inputs', { count: group.inputCount })}
                onClick={() => onSelect({ group: open ? undefined : group.id, failed: selected.failed, collapsed: open })}>
                <ChevronIcon />
                <span className={styles.groupName}>
                  {group.code && <span className={styles.code}>{group.code}</span>}
                  {group.code !== group.name && <span>{group.name}</span>}
                  {group.inputCount !== undefined && <span className="t-micro c-muted">{t('traffic.inputs', { count: group.inputCount })}</span>}
                </span>
                {group.passed !== undefined && <VerdictMark qualified={group.passed} label={t(group.passed ? 'runs.traffic.passed' : 'runs.traffic.failed')} />}
              </button>
              {open && !group.inputs.some(input => !selected.failed || !input.submission.passed) && (
                <p className="t-small c-muted">{t(group.inputs.length ? 'traffic.explorer.noFailures' : 'runs.traffic.noSamples')}</p>
              )}
              {open && group.inputs.length > 0 && (
                <ol className={styles.requests}>
                  {group.inputs.map((input, index) => {
                    const current = selected.request === index;
                    return (!selected.failed || !input.submission.passed) && (
                      <li key={index}>
                        <button type="button" className={styles.requestButton} aria-pressed={current} title={input.request}
                          onClick={() => onSelect(current && inlineDetail
                            ? { group: group.id, request: input.calls?.length ? index : undefined, failed: selected.failed }
                            : { group: group.id, request: index, failed: selected.failed, results: current || selected.results || selected.call !== undefined })}>
                          <span className="t-mono">{input.request}</span>
                          <TrafficStatus response={input.submission} />
                        </button>
                        {current && inlineDetail && <DropdownDetail open>{inlineDetail}</DropdownDetail>}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          );
        })}
        {groups.length === 0 && (
          <p className="t-small c-muted">{t(selected.failed ? 'traffic.explorer.noFailures' : 'traffic.explorer.noRequests')}</p>
        )}
      </div>
    </section>
  );
}

export function TrafficGraph({ input, selected, showSummary, onResult, onSource }: {
  input: GradedTrafficInput; selected?: string; showSummary: boolean; onResult: () => void; onSource: (spanId: string) => void;
}) {
  const { t } = useTranslation();
  const calls = input.calls ?? [];
  const title = t(calls.some(call => call.source !== undefined) ? 'traffic.explorer.flowTitle' : 'traffic.explorer.calls');
  return (
    <section className={styles.panel} aria-label={title}>
      <header className={styles.panelHeader}>
        <h3 className="t-heading">{title}</h3>
        <span className="t-label c-muted">{t('runs.traffic.observedResponse')}</span>
      </header>
      <div className={styles.panelBody}>
        <div className={styles.requestBar}>
          <span className={clsx(styles.requestName, 't-mono')}>{input.request}</span>
          <div className={styles.requestActions}>
            {showSummary && <span className="t-small c-muted">{t('traffic.fix')} <TrafficStatus response={input.fix} /></span>}
            <span className="t-small c-muted">{showSummary && t('runs.traffic.submission')} <TrafficStatus response={input.submission} /></span>
            {showSummary && <TextLink className="t-small" onClick={onResult}>{t('traffic.explorer.viewResult')}</TextLink>}
          </div>
        </div>
        <TrafficCalls calls={calls} selected={selected} onSelect={onSource} />
      </div>
    </section>
  );
}

/** The result of one selected request can use the resizable right pane or open under that request. */
export function TrafficExplorer({ groups, selection, onSelect }: {
  groups: TrafficRequestGroup[]; selection: TrafficSelection; onSelect: (selection: TrafficSelection) => void;
}) {
  const { t } = useTranslation();
  const [layout, width] = useWidth<HTMLDivElement>();
  const detailPane = useRef<HTMLDivElement>(null);
  const visible = selection.failed ? groups.filter(group => group.passed === false || group.inputs.some(input => !input.submission.passed)) : groups;
  const group = selection.collapsed ? undefined : visible.find(group => group.id === selection.group) ?? visible.find(group => group.inputs.some(input => !input.submission.passed))
    ?? visible.find(group => group.inputs.length > 0) ?? visible[0];
  const routeRequest = selection.group === group?.id ? group?.inputs[selection.request ?? -1] : undefined;
  const defaultRequest = group?.inputs.findIndex(input => !input.submission.passed) ?? -1;
  const request = routeRequest && (!selection.failed || !routeRequest.submission.passed) ? selection.request
    : defaultRequest >= 0 ? defaultRequest : selection.failed || !group?.inputs.length ? undefined : 0;
  const input = request === undefined ? undefined : group?.inputs[request];
  const call = request === selection.request && group?.id === selection.group ? input?.calls?.find(call => call.spanId === selection.call && call.source !== undefined) : undefined;
  const hasCalls = Boolean(input?.calls?.length);
  const detailOpen = input !== undefined && (Boolean(call) || selection.results === true || (!hasCalls && routeRequest === input));
  const side = hasCalls && detailOpen && width >= LIST_MIN + FLOW_MIN + DETAIL_MIN + 2 * HANDLE_WIDTH;
  const mainMin = hasCalls ? FLOW_MIN : DETAIL_MIN;
  const split = side || (input !== undefined && (!detailOpen || !hasCalls) && width >= LIST_MIN + mainMin + HANDLE_WIDTH);
  const [right, setRight] = useStoredSize(DETAIL_WIDTH_KEY, DETAIL_WIDTH, DETAIL_MIN, Math.max(DETAIL_MIN, width - LIST_MIN - FLOW_MIN - 2 * HANDLE_WIDTH));
  const overviewMax = Math.max(LIST_MIN, width - mainMin - HANDLE_WIDTH);
  const listMax = Math.max(LIST_MIN, width - FLOW_MIN - right - 2 * HANDLE_WIDTH);
  const [leftWide, setLeftWide] = useStoredSize(OVERVIEW_WIDTH_KEY, OVERVIEW_LIST, LIST_MIN, overviewMax);
  const [leftDetail, setLeftDetail] = useStoredSize(LIST_WIDTH_KEY, DETAIL_LIST, LIST_MIN, listMax);
  const left = side ? leftDetail : leftWide;
  const rightMax = Math.max(DETAIL_MIN, width - left - FLOW_MIN - 2 * HANDLE_WIDTH);
  const changeLeft = side ? setLeftDetail : setLeftWide;
  const selected = { group: group?.id, request, failed: selection.failed };
  const selectResult = () => onSelect({ ...selected, results: true });
  const selectSource = (spanId: string) => onSelect({ ...selected, call: spanId });
  useWindowFoot(detailPane, side, 'window');
  const resultPane = !hasCalls && split;
  const detail = input && (detailOpen || resultPane) && <TrafficRequestDetail input={input} call={call} onResult={selectResult} onSource={selectSource}
    onClose={resultPane ? undefined : () => onSelect(hasCalls ? selected : { group: group?.id, failed: selection.failed })} />;
  const sizes = { '--traffic-list-width': `${left}px`, '--traffic-detail-width': `${right}px` } as CSSProperties;
  return (
    <div ref={layout} className={styles.explorer} data-layout={side ? 'three' : split ? 'two' : 'stack'} style={sizes}>
      <DetailLayoutContext value={side ? 'split' : 'dropdown'}>
        <TrafficRequestList groups={visible} selected={{ ...selected, call: call?.spanId, results: selection.results, collapsed: selection.collapsed }}
          onSelect={onSelect} inlineDetail={!side && !resultPane && detail} />
      </DetailLayoutContext>
      {split && <ResizeHandle className={styles.handle} label={t('traffic.explorer.resizeList')} size={left} grows="end"
        min={LIST_MIN} max={side ? listMax : overviewMax} onResize={changeLeft} onReset={() => changeLeft(side ? DETAIL_LIST : OVERVIEW_LIST)} />}
      {hasCalls && input && <TrafficGraph input={input} selected={call?.spanId} showSummary={!detailOpen} onResult={selectResult} onSource={selectSource} />}
      {resultPane && detail}
      {side && (
        <>
          <ResizeHandle className={styles.handle} label={t('traffic.explorer.resizeDetail')} size={right} grows="start"
            min={DETAIL_MIN} max={rightMax} onResize={size => setRight(Math.min(rightMax, size))} onReset={() => setRight(Math.min(rightMax, DETAIL_WIDTH))} />
          <div ref={detailPane} className={styles.detailPane}>{detail}</div>
        </>
      )}
    </div>
  );
}
