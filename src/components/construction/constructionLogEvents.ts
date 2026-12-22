import type { ConstructionLogEvent } from '../../api/types';
import type { Locale } from '../../i18n/locales';

export const CONSTRUCTION_MONITOR_TIME_ZONE = 'Asia/Shanghai';
const SECOND = 1000;
const MINUTE = 60;
const HOUR = 60 * MINUTE;

/** Compare events with their snapshot, not the wall clock while disconnected. */
export function constructionAgo(locale: Locale, timestamp: number, observed: number): string {
  const seconds = Math.max(0, Math.floor((observed - timestamp) / SECOND));
  const [amount, unit] = seconds >= HOUR ? [Math.floor(seconds / HOUR), 'hour'] as const
    : seconds >= MINUTE ? [Math.floor(seconds / MINUTE), 'minute'] as const : [seconds, 'second'] as const;
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-amount, unit);
}

/** Use the monitor clock for its snapshot, event times, history and charts. */
export function constructionTime(locale: Locale, moment: string | number): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: CONSTRUCTION_MONITOR_TIME_ZONE, month: '2-digit', day: '2-digit',
    hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(new Date(moment));
}

export function constructionLogOperations(events: readonly ConstructionLogEvent[]) {
  const calls = new Map(events.flatMap(event =>
    event.kind === 'toolCall' && typeof event.details?.callId === 'string' ? [[event.details.callId, event]] : []));
  return events.map(event => {
    const call = event.kind === 'toolResult' ? calls.get(event.text) : undefined;
    return { event, call, tool: call?.text ?? event.text };
  });
}

export function constructionToolOutput(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value;
  }
  if (!Array.isArray(value)) {
    return undefined;
  }
  const texts = value.flatMap((block: unknown) => {
    if (typeof block === 'string') {
      return [block];
    }
    if (typeof block === 'object' && block !== null && 'text' in block && typeof block.text === 'string') {
      return [block.text];
    }
    return [];
  });
  return texts.length ? texts.join('\n') : undefined;
}

export function constructionOutputSnippet(event: ConstructionLogEvent) {
  const { content, aggregatedOutput, contentItems, error } = event.details ?? {};
  return constructionToolOutput(error ?? aggregatedOutput ?? content ?? contentItems)?.split(/\r?\n/)
    .map(line => line.trim())
    .find(line => line && !/^(?:Script completed|Wall time\b|Output:|Chunk ID:|Original token count:)/u.test(line));
}

export function constructionToolFailed(event: ConstructionLogEvent) {
  const { isError, status, exitCode, success } = event.details ?? {};
  return isError === true || status === 'failed' || success === false || (typeof exitCode === 'number' && exitCode !== 0);
}
