import { Presence } from '@radix-ui/react-presence';
import { clsx } from 'clsx';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { StageCall, TrajectoryStep } from '../../api/types';
import { ChevronIcon, ToolIcon } from '../../ui/icons';
import hint from '../../ui/hint.module.css';
import { AtifFields } from '../trajectory/AtifStep';
import { textOf } from '../trajectory/steps';
import { commandsOf } from './sessions';
import { tabName } from './tabName';
import styles from './AgentBadge.module.css';

interface AgentBadgeProps {
  mark: ReactNode;
  toolCalls: number;
  entry: TrajectoryStep;
  calls: StageCall[];
  changed: ReadonlySet<string>;
  onScene: (call: StageCall) => void;
  onCommand: (call: StageCall, index: number) => void;
  onTrajectory: () => void;
}

/** Only the latest outgoing text participates in the fade, even when several steps are skipped. */
function StepText({ text, className }: { text: string; className: string }) {
  const [pair, setPair] = useState({ current: text, previous: '' });
  if (pair.current !== text) {
    setPair({ current: text, previous: pair.current });
  }
  return (
    <span className={className}>
      {pair.previous && (
        <span className={styles.outgoing} key={pair.previous} aria-hidden="true"
          onAnimationEnd={() => setPair({ current: text, previous: '' })}>
          <span>{pair.previous}</span>
        </span>
      )}
      {text && <span className={styles.incoming} key={text}>{text}</span>}
    </span>
  );
}

/** Keep the disclosure open across playback. */
export function AgentBadge({ mark, toolCalls, entry, calls, changed, onScene, onCommand, onTrajectory }: AgentBadgeProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    content.current?.scrollTo(0, 0);
  }, [entry.step_id]);
  const message = entry.source === 'agent' ? textOf(entry.message).trim() : '';
  const preview = expanded ? t('console.replay.stage.assistant.collapse')
    : message || t('console.replay.stage.assistant.total', { count: toolCalls });
  // Measure the incoming label before paint. A long message must not stretch the transition beyond the badge.
  useLayoutEffect(() => {
    const container = label.current;
    const text = container?.firstElementChild;
    if (!container || !text) {
      return;
    }
    const measure = () => container.style.setProperty('--label-width', `${text.scrollWidth}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    return () => observer.disconnect();
  }, []);
  const close = () => {
    setExpanded(false);
    trigger.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!expanded) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [expanded]);
  return (
    <div className={styles.assistant}>
      <button ref={trigger} type="button" className={styles.badge} aria-expanded={expanded} aria-controls={expanded ? id : undefined}
        title={t('console.replay.stage.assistant.name')} onClick={() => setExpanded(!expanded)}>
        {mark}
        <span ref={label} className={styles.label}>
          <span>
            {!expanded && !message && <ToolIcon key={entry.step_id} />}
            <StepText className={styles.caption} text={preview} />
          </span>
        </span>
        <ChevronIcon />
      </button>
      <Presence present={expanded}>
        <section id={id} className={clsx(hint.popover, styles.card)} inert={!expanded} aria-label={t('console.replay.stage.assistant.name')}>
          <div ref={content} className={styles.content}>
            <header key={entry.step_id} className={styles.header}>
              {mark}
              <span className="t-small">{t('console.replay.playback.step', { step: entry.step_id })}</span>
              <span className="t-micro c-muted">{t('console.replay.stage.toolCalls', { count: calls.length })}</span>
            </header>
            <StepText className={styles.message} text={message} />
            {calls.map(call => {
              const tool = entry.tool_calls?.find(candidate => candidate.tool_call_id === call.toolCallId);
              const patch = changed.has(call.toolCallId);
              const scene = call.scene;
              const file = scene.type === 'file' || scene.type === 'files';
              const label = patch || scene.type === 'changeset' ? 'changes' : file ? 'file' : 'scene';
              const results = scene.type === 'record' ? entry.observation?.results.filter(result =>
                result.source_call_id === call.toolCallId || (result.source_call_id === undefined && calls.length === 1)) : undefined;
              const argument = scene.type === 'record' && tool && Object.values(tool.arguments).find(value => typeof value === 'string');
              const summary = call.intent || (file ? tabName(call, t) : argument);
              return (
                <div key={`${entry.step_id} ${call.toolCallId}`} className={styles.call}>
                  <div className={styles.row}>
                    <ToolIcon />
                    <span className="t-mono">{tool?.function_name ?? tabName(call, t)}</span>
                    {(patch || (scene.type !== 'record' && scene.type !== 'terminal')) && (
                      <button className={styles.link} type="button" onClick={() => { close(); onScene(call); }}>
                        {t(`console.replay.stage.assistant.${label}`)}
                      </button>
                    )}
                  </div>
                  {summary && <div className={styles.preview}><span className="t-micro c-muted">{summary}</span></div>}
                  {scene.type === 'terminal' && commandsOf(call).map((command, index) => (
                    <button key={index} type="button" className={styles.command} onClick={() => { close(); onCommand(call, index); }}>
                      <span className={styles.preview}>{command.command.trimStart().split('\n', 1)[0]}</span>
                      <span className={styles.link}>{t('console.replay.stage.assistant.command')}</span>
                    </button>
                  ))}
                  {results?.map((result, index) => {
                    const text = textOf(result.content).trim();
                    return text && text.length <= 180 && <div key={index} className="t-micro c-muted">{text}</div>;
                  })}
                  {tool && Object.keys(tool.arguments).length > 0 && (
                    <details className={styles.details}>
                      <summary>{t('console.replay.stage.assistant.details')}</summary>
                      <AtifFields record={tool.arguments} call={tool} />
                    </details>
                  )}
                </div>
              );
            })}
            <button className={styles.link} type="button" onClick={() => { close(); onTrajectory(); }}>
              {t('console.replay.stage.side.trajectory')}
            </button>
          </div>
        </section>
      </Presence>
    </div>
  );
}
