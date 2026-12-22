import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { localeValues } from '../../api/schema';
import type { ConsoleTaskDetail, ReferenceFile, TaskGrading } from '../../api/types';
import { I18N } from '../../i18n/i18n';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { CodeView } from '../../ui/code';
import { FactList, HintedHeading, Tag } from '../../ui/content';
import content from '../../ui/content.module.css';
import { SearchField, SmallPill } from '../../ui/controls';
import { languageOf } from '../../ui/highlight';
import { InfoHint } from '../../ui/hint';
import { ArrowIcon } from '../../ui/icons';
import { SourceFile } from '../../ui/source';
import { DetailSplit, DropdownDetail } from '../../ui/split';
import { formatSize } from './files';
import styles from './TaskContent.module.css';

/*
 * What a task is: the text and environment the agent gets, how its grading decides, and the answers the public site
 * withholds.
 */

/** Tool names are identifiers, not positions in the environment's free-text list. */
const TOOL_ACTION = {
  read_file: 'read', read: 'read', search_code: 'search', grep: 'search', glob: 'files', write_file: 'write', write: 'write',
  edit_file: 'edit', edit: 'edit', run_command: 'run', bash: 'run', exec: 'run', exec_command: 'run', submit: 'submit',
  write_test: 'writeTest', run_tests: 'test', read_topology: 'topology', query_metrics: 'metrics', query_logs: 'logs',
  query_traces: 'traces', run_ops_command: 'ops', edit_config: 'config', toolsearch: 'tools', webfetch: 'fetch',
} as const;

function toolPurpose(name: string) {
  const key = name.toLowerCase();
  return Object.hasOwn(TOOL_ACTION, key) ? TOOL_ACTION[key as keyof typeof TOOL_ACTION] : 'unknown';
}

function includesCheck(search: string, ...terms: string[]) {
  const query = search.trim().toLowerCase();
  return !query || terms.some(term => term.toLowerCase().includes(query));
}

function FindCheck({ value, count, onChange }: { value: string; count: number; onChange: (search: string) => void }) {
  const { t } = useTranslation();
  return (
    <div className={styles.find}>
      <SearchField label={t('console.task.find')} value={value} onChange={onChange} />
      <span className="t-small c-muted" role="status">{t('console.task.matches', { count })}</span>
      {value && <SmallPill onClick={() => onChange('')}>{t('console.changelog.reset')}</SmallPill>}
    </div>
  );
}

export function TaskContentTab({ task, checkPath }: { task: ConsoleTaskDetail; checkPath: (id: string) => string }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const points = task.acceptance.filter(point => includesCheck(search, point.checkId, point.requirement));
  const tools = [...new Set(task.tools.filter(Boolean))];
  const environment = task.environment.filter(fact => !tools.length || !localeValues.some(locale => I18N[locale].t('console.task.content.tools') === fact.label));
  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <section className={clsx(content.panel, styles.panel)}>
          <HintedHeading rank="h2" className="t-heading" title={t('console.task.content.instruction')} about={t('console.task.content.instructionNote')} />
          <p className={clsx(styles.prose, 't-body')}>{task.instruction}</p>
          {task.reportSchema && (
            <>
              <h3 className="t-label">{t('console.task.content.reportSchema')}</h3>
              <CodeView text={task.reportSchema} language="json" />
            </>
          )}
        </section>
        {tools.length > 0 && (
          <section className={clsx(content.panel, styles.panel)}>
            <h2 className="t-heading">{t('console.task.content.tools')}</h2>
            <dl className={styles.tools}>
              {tools.map(tool => (
                <div key={tool}>
                  <dt className="t-mono">{tool}</dt>
                  <dd className="t-small c-muted">{t(`console.task.purpose.${toolPurpose(tool)}`)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
      <aside className={styles.aside}>
        <section className={clsx(content.panel, styles.panel)}>
          <h2 className="t-heading">{t('console.task.content.environment')}</h2>
          <FactList layout="stacked" facts={environment} />
        </section>
        <section className={clsx(content.panel, styles.panel)}>
          <HintedHeading rank="h2" className="t-heading" title={t('console.task.content.acceptance')} about={t('console.task.content.acceptanceNote')} />
          <FindCheck value={search} count={points.length} onChange={setSearch} />
          <ul className={styles.points}>
            {points.map(point => (
              <li key={point.checkId}>
                <LocaleLink to={checkPath(point.checkId)}>
                  <span className="t-mono c-muted">{point.checkId}</span>
                  <span className="t-small">{point.requirement}</span>
                  <ArrowIcon direction="right" />
                </LocaleLink>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}

/**
 * How a task is graded: its rule, how the verifier runs, and its checks; a check opens to its code beside the list, or
 * under its row where there is no room.
 */
export function TaskGradingDetail({ grading, points, open, onOpen }: {
  grading: TaskGrading; points: ConsoleTaskDetail['acceptance']; open: string | undefined; onOpen: (check: string | undefined) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const requirements = new Map(points.map(point => [point.checkId, point.requirement]));
  const filtered = grading.checks.filter(check => includesCheck(search, check.id, check.title, requirements.get(check.id) ?? ''));
  const chosen = filtered.find(check => check.id === open && check.code);
  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <section className={clsx(content.panel, styles.panel)}>
          <h2 className="t-heading">{t('console.task.grading.rule')}</h2>
          <p className="t-body">{grading.passRule}</p>
        </section>
        <section className={styles.section}>
          <h2 className="t-heading">{t('console.task.grading.checks')}</h2>
          <FindCheck value={search} count={filtered.length} onChange={setSearch} />
          <DetailSplit
            title={chosen && <><span className="t-mono c-faint">{chosen.id}</span> {chosen.title}</>} onClose={() => onOpen(undefined)}
            detail={chosen && <CheckCode check={chosen} />}
            list={(
              <ul className={styles.checks}>
                {filtered.map(check => {
                  const current = check === chosen;
                  return (
                    <li key={check.id}>
                      <button type="button" className={styles.check} disabled={!check.code} aria-expanded={current} onClick={() => onOpen(current ? undefined : check.id)}>
                        <span className="t-mono c-faint">{check.id}</span>
                        <span className="t-small">{check.title}</span>
                        <span className={styles.checkMeta}>
                          {check.samples !== undefined && <span className="t-micro c-faint">{t('console.task.grading.samples', { count: check.samples })}</span>}
                          <Tag>{t(`runs.method.${check.method}`)}</Tag>
                        </span>
                      </button>
                      <DropdownDetail open={current}><CheckCode check={check} /></DropdownDetail>
                    </li>
                  );
                })}
              </ul>
            )}
          />
        </section>
      </div>
      <aside className={styles.aside}>
        <section className={clsx(content.panel, styles.panel)}>
          <h2 className="t-heading">{t('console.task.grading.verifier')}</h2>
          <FactList layout="stacked" facts={grading.verifier} />
        </section>
      </aside>
    </div>
  );
}

/** The code a check runs, numbered and coloured by its language. */
function CheckCode({ check }: { check: TaskGrading['checks'][number] }) {
  if (!check.code) {
    return null;
  }
  return (
    <>
      <span className="t-mono c-muted">{check.code.path}</span>
      <CodeView text={check.code.source} language={languageOf(check.code.path)} />
    </>
  );
}

/**
 * The reference answer's files, listed by name, size and why the public site withholds them; a file opens to its text
 * beside the list, or under its row where there is no room.
 */
export function TaskReferenceFiles({ files, open, onOpen }: { files: ReferenceFile[]; open: string | undefined; onOpen: (path: string | undefined) => void }) {
  const { t } = useTranslation();
  const chosen = files.find(({ file }) => file.path === open);
  return (
    <DetailSplit
      title={chosen && <span className="t-mono">{chosen.file.path}</span>} onClose={() => onOpen(undefined)}
      detail={chosen && <ReferenceText file={chosen.file} />}
      list={(
        <ul className={styles.references}>
          {files.map(({ reason, file }) => {
            const current = file.path === open;
            return (
              <li key={file.path}>
                <div className={styles.reference}>
                  <button type="button" className={styles.fileHead} aria-expanded={current} onClick={() => onOpen(current ? undefined : file.path)}>
                    <span className={styles.chevron}><ArrowIcon direction="right" /></span>
                    <span className={clsx(styles.path, 't-mono')}>{file.path}</span>
                    <span className="t-micro c-faint">{formatSize(file.size)}</span>
                  </button>
                  <span className={styles.reason}>
                    <Tag>{t(`console.task.reference.reason.${reason}`)}</Tag>
                    <InfoHint label={t('ui.about', { subject: t(`console.task.reference.reason.${reason}`) })}>{t(`console.task.reference.note.${reason}`)}</InfoHint>
                  </span>
                </div>
                <DropdownDetail open={current}><ReferenceText file={file} /></DropdownDetail>
              </li>
            );
          })}
        </ul>
      )}
    />
  );
}

/** A reference file's text: a patch as a diff, any other file as numbered source. */
export function ReferenceText({ file }: { file: ReferenceFile['file'] }) {
  const { t } = useTranslation();
  return file.text === undefined ? <p className="t-micro c-faint">{t('tasks.binary')}</p> : <SourceFile path={file.path} text={file.text} />;
}
