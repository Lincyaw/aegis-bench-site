import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { PlanItemStatus, PlanScene, SubagentScene } from '../../api/types';
import { PlanIcon, ToolIcon } from '../../ui/icons';
import type { SceneProps } from './scene';
import styles from './AgentScenes.module.css';

/*
 * What the agent set out to do: its plan, each item ticked, running or waiting, and the agents it handed work to, each
 * with what it was given, how far it got and what it handed back.
 */

function StatusMark({ status }: { status: PlanItemStatus }) {
  return <span className={styles.status} data-status={status} aria-hidden="true" />;
}

export function ScenePlan(props: SceneProps<PlanScene>) {
  const { t } = useTranslation();
  const done = props.scene.items.filter(item => item.status === 'done').length;
  return (
    <div className={styles.plan}>
      <div className={styles.head}>
        <PlanIcon />
        <span className="t-label">{t('console.replay.stage.plan.title')}</span>
        <span className={clsx(styles.progress, 't-numeric c-faint')}>{t('console.replay.stage.plan.progress', { done, total: props.scene.items.length })}</span>
      </div>
      <ol className={styles.items}>
        {props.scene.items.map(item => (
          <li key={item.text} className={styles.item} data-status={item.status}>
            <StatusMark status={item.status} />
            <span className={clsx(styles.text, 't-small')}>{item.text}</span>
            <span className={clsx(styles.word, 't-micro c-faint')}>{t(`console.replay.stage.plan.${item.status}`)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function SceneSubagent(props: SceneProps<SubagentScene>) {
  const { t } = useTranslation();
  return (
    <div className={styles.agents}>
      {props.scene.agents.map(agent => (
        <section key={agent.id} className={styles.agent}>
          <header className={styles.agentHead}>
            <span className={clsx(styles.agentName, 't-mono')}>{agent.id}</span>
            <span className={clsx(styles.agentIntent, 't-small')}>{agent.intent}</span>
          </header>
          <p className={clsx(styles.agentMeta, 't-micro c-faint')}>
            <ToolIcon />
            {t('console.replay.stage.subagent.calls', { count: agent.toolCalls })}
            <span>{t('console.replay.stage.subagent.steps', { count: agent.steps })}</span>
          </p>
          {agent.result !== undefined && (
            <>
              <h3 className={clsx(styles.agentWord, 't-micro c-faint')}>{t('console.replay.stage.subagent.result')}</h3>
              <p className={clsx(styles.agentResult, 't-small')}>{agent.result}</p>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
