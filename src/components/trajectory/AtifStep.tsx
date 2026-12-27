import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { TimelineMark, TrajectoryStep } from '../../api/types';
import { languageOf } from '../../ui/highlight';
import { NodeId, PathText } from '../../ui/name';
import { ArgumentCode } from './ArgumentCode';
import { argumentRenderOf, fileOf, PREVIEW_ARGUMENTS, type ArgumentRender } from './arguments';
import { textOf, toolLabels } from './steps';
import styles from './AtifStep.module.css';

/*
 * A trajectory step as ATIF records it. Its row names it by its own fields, and opened it lists every field under its
 * own name and nested as the record nests it; nothing is renamed or summarised. A tool call's argument that the
 * framework writes as source or as a path shows as such, and a number as a number.
 */

/** A tool call, as the arguments of its record are written. */
interface Call {
  function_name: string;
  arguments: object;
}

/** How a record's values are shown: under a call by the framework's row for the tool and the field, and the fields that name a node. */
interface Rendering {
  agent: string | undefined;
  call: Call | undefined;

  /** The record's fields whose every value is a node's id */
  nodeFields: string[];
}

/** Keep long reasoning and scripts out of the row's accessible name. The open record has the full text. */
const PREVIEW_LENGTH = 240;

function Excerpt({ name, text }: { name: string; text: string }) {
  const prose = name === 'message' || name === 'reasoning_content' || name === 'description';
  return (
    <span className={clsx(styles.excerpt, prose ? 't-small' : 't-mono')} title={name}>
      {text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}…` : text}
    </span>
  );
}

/** Use the agent's own words first. Some turns record only a tool call, sometimes without even a description. */
function StepPreview({ step }: { step: TrajectoryStep }) {
  const message = textOf(step.message).trim();
  const prose = message || step.reasoning_content?.trim();
  if (prose) {
    return <Excerpt name={message ? 'message' : 'reasoning_content'} text={prose} />;
  }
  for (const name of PREVIEW_ARGUMENTS) {
    for (const { arguments: args } of step.tool_calls ?? []) {
      const value = args[name];
      const command = name === 'command' || name === 'cmd';
      const text = typeof value === 'string' ? value.trim()
        : command && Array.isArray(value) && value.length > 0 && value.every(word => typeof word === 'string') ? JSON.stringify(value) : '';
      if (text) {
        const description = command && typeof args.description === 'string' && args.description.trim();
        return (
          <>
            {description && description !== text && <Excerpt name="description" text={description} />}
            <Excerpt name={name} text={text} />
          </>
        );
      }
    }
  }
  return null;
}

/** The row shows the tools used in this step and the server's mark on a submission. */
export function AtifStepSummary({ step, mark, compact }: { step: TrajectoryStep; mark?: TimelineMark; compact?: boolean }) {
  const { t } = useTranslation();
  return (
    <span className={clsx(styles.summary, compact && styles.compact)}>
      <span className={clsx(styles.id, 't-mono c-faint')}>{step.step_id}</span>
      <span className={clsx(styles.source, 't-mono c-muted')}>{step.source}</span>
      {step.tool_calls?.length ? (
        <span className={styles.calls}>
          {toolLabels(step.tool_calls.map(call => call.function_name)).map(({ name, label }) => (
            <span key={name} className={clsx(styles.call, mark === 'submitPassed' && styles.passed, mark === 'submitFailed' && styles.failed, 't-mono')}>{label}</span>
          ))}
        </span>
      ) : null}
      {step.observation?.results.some(result => result.extra?.truncated === true) && <span className="t-micro c-muted">{t('runs.truncated')}</span>}
      <span className={styles.preview}><StepPreview step={step} /></span>
    </span>
  );
}

/** Every field of a record under its own name; a call's arguments are shown as its tool takes them. */
export function AtifFields({ record, agent, call, nodeFields = [] }: { record: object } & Partial<Rendering>) {
  return (
    <dl className={styles.fields}>
      {Object.entries(record).map(([name, value]) => (
        <div key={name} className={styles.field}>
          <dt className="t-mono c-faint">{name}</dt>
          <dd className={styles.value}><AtifValue name={name} value={value} agent={agent} call={call} nodeFields={nodeFields} /></dd>
        </div>
      ))}
    </dl>
  );
}

/** A field's value: a record's fields, a list's items in order, or the value as written. */
export function AtifValue({ name, value, agent, call, nodeFields = [] }: { name: string; value: unknown } & Partial<Rendering>) {
  if (Array.isArray(value)) {
    return <ol className={styles.items}>{value.map((item, index) => <li key={index}><AtifValue name={name} value={item} agent={agent} call={call} nodeFields={nodeFields} /></li>)}</ol>;
  }
  if (value !== null && typeof value === 'object') {
    return <AtifFields record={value} agent={agent} call={isCall(value) ? value : call} nodeFields={nodeFields} />;
  }
  if (typeof value === 'number') {
    return <pre className={styles.scalar}><span className={styles.number}>{String(value)}</span></pre>;
  }
  if (typeof value === 'boolean') {
    return <pre className={styles.scalar}>{String(value)}</pre>;
  }
  if (typeof value === 'string' && nodeFields.includes(name)) {
    return <NodeId id={value} />;
  }
  const render = call && typeof value === 'string' ? argumentRenderOf(call, agent, name) : undefined;
  return typeof value === 'string' ? <Argument text={value} render={render} file={call && fileOf(call)} /> : <pre className={styles.scalar}>{String(value)}</pre>;
}

const isCall = (value: object): value is Call => 'function_name' in value && 'arguments' in value;

/** A value in its argument's shape: source in its language, a path as a path, or the text as written. */
function Argument({ text, render, file }: { text: string; render: ArgumentRender | undefined; file: string | undefined }) {
  if (render?.kind === 'path') {
    return <PathText text={text} />;
  }
  const language = render?.kind === 'source' ? (render.language === 'fromFile' ? (file === undefined ? undefined : languageOf(file)) : render.language) : undefined;
  return language === undefined ? <pre className={styles.scalar}>{text}</pre> : <ArgumentCode text={text} language={language} />;
}
