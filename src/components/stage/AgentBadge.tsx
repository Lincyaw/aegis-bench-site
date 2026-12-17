import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { StageCall, TrajectoryStep } from '../../api/types';
import { ChevronIcon, ToolIcon } from '../../ui/icons';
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

/** Keep the disclosure open across playback, but never carry an earlier message into a new step. */
export function AgentBadge({ mark, toolCalls, entry, calls, changed, onScene, onCommand, onTrajectory }: AgentBadgeProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const message = entry.source === 'agent' ? textOf(entry.message).trim() : '';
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
        {!expanded && !message && <ToolIcon />}
        <span className={styles.preview}>{expanded ? t('console.replay.stage.assistant.collapse')
          : message || t('console.replay.stage.assistant.total', { count: toolCalls })}</span>
        <ChevronIcon />
      </button>
      {expanded && (
        <section key={entry.step_id} id={id} className={styles.card} aria-label={t('console.replay.stage.assistant.name')}>
          <header className={styles.header}>
            {mark}
            <span className="t-small">{t('console.replay.playback.step', { step: entry.step_id })}</span>
            <span className="t-micro c-muted">{t('console.replay.stage.toolCalls', { count: calls.length })}</span>
          </header>
          {message && <p className={styles.message}>{message}</p>}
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
              <div key={call.toolCallId} className={styles.call}>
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
        </section>
      )}
    </div>
  );
}
