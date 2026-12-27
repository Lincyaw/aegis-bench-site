import { clsx } from 'clsx';
import { Suspense, useDeferredValue, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_COMPARED_RUNS, combinationKey } from '../../api/constraints';
import type { CombinationRuns, ComparedRun, TaskComparison } from '../../api/types';
import { LIST_SEPARATOR, MAX_PANEL_TRAJECTORIES, type ComparisonIntents, type ComparisonView } from '../../routes/comparison';
import { useLocale } from '../../i18n/localeContext';
import { CodeView } from '../../ui/code';
import { Loading } from '../../ui/content';
import { IconButton, SmallPill, TextLink } from '../../ui/controls';
import { Dialog } from '../../ui/dialog';
import { useLegendPanel } from '../../ui/legendPanel';
import { Hint, InfoHint } from '../../ui/hint';
import { CloseIcon, FileIcon, LinkArrowIcon, PlusIcon } from '../../ui/icons';
import { CombinationLabel, VendorBadge } from '../model/ModelBadge';
import { FailureClassTag } from '../result/FailureClassTag';
import { combinationName, formatCost } from '../result/presentation';
import { HuggingFaceBoundary } from '../run/HuggingFace';
import { formatResource } from '../run/resourceCosts';
import { OutcomeBadge } from '../run/Outcome';
import { AttemptKey, RunChips } from '../run/RunRecords';
import { PanelTrajectories } from '../trajectory/AnnotatedTrajectory';
import { COMPARISON_BLOCKS } from './blocks';
import { numeralAt, numeralOf, type ComparisonSource } from './comparison';
import { ComparisonLegend } from './ComparisonLegend';
import { BlockHead, Cell, ComparisonTable, RunNumeral } from './ComparisonTable';
import styles from './TaskComparison.module.css';

type Entrant = Pick<CombinationRuns, 'model' | 'harness' | 'runs'>;

/*
 * A task's runs side by side, as the console's task page and the public run records both show them: the task's runs to
 * choose from, a column per run whose rows open in place, and a side panel for whole trajectories. Each site lends the
 * comparison how it reads what it shows and where a run's own page is.
 */

/** What every run received, its first lines until asked for the whole. */
export function TaskInput({ instruction, reportSchema }: { instruction: string; reportSchema?: string }) {
  const { t } = useTranslation();
  const [whole, setWhole] = useState(false);
  return (
    <section className={styles.input}>
      <header className={styles.head}>
        <h2 className="t-label">{t('compare.input')}</h2>
        <InfoHint label={t('ui.about', { subject: t('compare.input') })}>{t('compare.inputHint')}</InfoHint>
        <TextLink className={clsx(styles.whole, 't-micro')} expanded={whole} onClick={() => setWhole(!whole)}>
          {whole ? t('compare.collapseInput') : t('compare.expandInput')}
        </TextLink>
      </header>
      <p className={clsx(styles.instruction, !whole && styles.clamped)}>{instruction}</p>
      {whole && reportSchema && <CodeView className={styles.schema} text={reportSchema} language="json" />}
    </section>
  );
}

/**
 * The comparison of a task's runs as a page shows it: a way in to the choice until a run is chosen, then the chosen
 * runs side by side, or, when their records on Hugging Face cannot be read, a note saying so in their place.
 * `legendKey` is where the browser keeps that the reader has seen the comparison's legend.
 */
export function RunComparison({ entrants, source, view, intents, legendKey }: {
  entrants: Entrant[]; source: ComparisonSource; view: ComparisonView; intents: ComparisonIntents; legendKey: string;
}) {
  const { t } = useTranslation();
  const selected = view.compared.join(LIST_SEPARATOR);
  const displayed = useDeferredValue(selected);
  const busy = selected !== displayed;
  return (
    <>
      <section className={styles.choice}>
        <header className={styles.head}>
          <h2 className="t-label">{t('compare.pickTitle')}</h2>
          <InfoHint label={t('ui.about', { subject: t('compare.pickTitle') })}>{t('compare.pickHint', { max: MAX_COMPARED_RUNS, open: MAX_PANEL_TRAJECTORIES })}</InfoHint>
          <RunChooser entrants={entrants} view={view} onCompare={intents.onCompare} />
        </header>
        {!selected && <p className="t-small c-muted">{t(entrants.length ? 'compare.start' : 'runs.noRuns')}</p>}
        {busy && selected && <p className="t-micro c-muted" role="status">{t('runs.updating')}</p>}
      </section>
      {selected && displayed && (
        <HuggingFaceBoundary resetKey={displayed} context={displayed}>
          <Suspense fallback={<Loading />}>
            <ComparedRuns runIds={displayed} source={source} view={view} intents={intents} legendKey={legendKey} />
          </Suspense>
        </HuggingFaceBoundary>
      )}
    </>
  );
}

/** Keep the dialog open across changes to the comparison, including removal of its last column. */
function RunChooser({ entrants, view, onCompare }: { entrants: Entrant[]; view: ComparisonView; onCompare: (runId: string) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const full = view.compared.length >= MAX_COMPARED_RUNS;
  const selection = t('compare.selection', { selected: view.compared.length, max: MAX_COMPARED_RUNS });
  const hidden = view.compared.filter(id => !entrants.some(entrant => entrant.runs.some(run => run.id === id)));
  const title = t(full ? 'compare.manage' : 'compare.pick');
  return (
    <>
      <SmallPill className={styles.choose} aria-haspopup="dialog" aria-expanded={open} disabled={!entrants.length && !view.compared.length} onClick={() => setOpen(true)}>
        {!full && <PlusIcon />}{title}
      </SmallPill>
      <span className="t-small c-muted" role="status">{selection}</span>
      {open && (
        <Dialog title={title} onClose={() => setOpen(false)} picker={{
          done: t('compare.closePicker'), status: selection,
          key: <><AttemptKey /><span className={clsx(styles.numberKey, 't-micro c-faint')}>{t('runs.numberKey')}</span></>,
        }}>
          {full && <p className="t-micro c-muted" role="status">{t('compare.atLimit')}</p>}
          {hidden.map(id => <TextLink key={id} className="t-micro" onClick={() => onCompare(id)}>{t('compare.remove')} · {id}</TextLink>)}
          <ul>
            {entrants.map(({ model, harness, runs }) => (
              <li key={combinationKey(model.id, harness.id)} className={styles.entrant}>
                <CombinationLabel model={model} harness={harness} />
                <RunChips runs={runs} selection={{ ids: view.compared, limit: MAX_COMPARED_RUNS }}
                  labelOf={run => t('runs.runOf', { model: model.name, harness: harness.name, attempt: run.attempt })} onRun={onCompare} />
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  );
}

/**
 * The comparison: a column per run, a row per part of each block, each item opening in place; a run's trajectory opens
 * in the side panel. The legend of its marks stands beside the choice of runs.
 */
export function ComparedRuns({ runIds, source, view, intents, legendKey }: {
  runIds: string; source: ComparisonSource; view: ComparisonView; intents: ComparisonIntents; legendKey: string;
}) {
  const { t } = useTranslation();
  // The runs shown stay until the newly chosen ones load, while the choices show at once.
  const comparison = source.useComparison(runIds.split(LIST_SEPARATOR));
  const shown = comparison.runs.filter(run => view.panel.includes(run.id));
  const [target, panel] = useLegendPanel();
  const tools = <ComparisonLegend target={target} storageKey={legendKey} comparison={comparison} />;
  return (
    <>
      {panel}
      <ComparisonTable columns={comparison.runs.length} label={t('compare.label')}>
        <BlockHead title={t('compare.runs')} hint={t('compare.pickHint', { max: MAX_COMPARED_RUNS, open: MAX_PANEL_TRAJECTORIES })} aside={tools}>
          {comparison.runs.map((run, index) => (
            <Cell key={run.id}>
              <RunHead run={run} numeral={numeralAt(index)}>
                <RunActions run={run} column={numeralAt(index)} runPath={source.runPath} onRemove={() => intents.onCompare(run.id)} />
              </RunHead>
            </Cell>
          ))}
        </BlockHead>
        {comparison.blocks.map(block => {
          const Block = COMPARISON_BLOCKS[block].Component;
          return (
            <Block
              key={block} comparison={comparison} expanded={view.expand} allChecks={view.allChecks} usagePath={source.usagePath}
              onExpand={intents.onExpand} onTrajectory={intents.onTrajectory} onAllChecks={intents.onAllChecks}
            />
          );
        })}
      </ComparisonTable>
      {shown.length > 0 && <TrajectoryPanel comparison={comparison} shown={shown} source={source} view={view} intents={intents} />}
    </>
  );
}

/**
 * The side panel the trajectory block opens: one run's trajectory, or two side by side, over the window's right edge
 * while the comparison stays in reach. Its numerals choose the runs; Escape or its close button closes it.
 */
export function TrajectoryPanel({ comparison, shown, source, view, intents }: {
  comparison: TaskComparison; shown: ComparedRun[]; source: ComparisonSource; view: ComparisonView; intents: ComparisonIntents;
}) {
  const { t } = useTranslation();
  const close = intents.onClosePanel;
  const [previous, setPrevious] = useState<string[]>();
  const full = view.panel.length === MAX_PANEL_TRAJECTORIES;
  const canUndo = previous?.every(id => view.compared.includes(id));
  const choose = (id: string) => {
    setPrevious(full && !view.panel.includes(id) ? view.panel : undefined);
    intents.onPanelRun(id);
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !(event.target instanceof Element && event.target.closest('dialog'))) {
        close();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });
  return (
    <aside className={clsx(styles.panel, shown.length > 1 && styles.pair)} aria-label={t('compare.panel.label')}>
      <header className={styles.panelHead}>
        <h2 className="t-label">{t('compare.blocks.trajectory.title')}</h2>
        <span className={styles.panelRuns} role="group" aria-label={t('compare.panel.runs', { max: MAX_PANEL_TRAJECTORIES })}>
          {comparison.runs.map((run, index) => {
            const active = view.panel.includes(run.id);
            const label = `${t(active ? 'compare.panel.remove' : 'compare.panel.add')} · ${t('compare.column', { column: numeralAt(index), name: combinationName(run.model, run.harness), attempt: run.attempt })}`;
            return (
              <Hint key={run.id} content={label}>
                <SmallPill pressed={active} aria-label={label} onClick={() => choose(run.id)}>{numeralAt(index)}</SmallPill>
              </Hint>
            );
          })}
        </span>
        <IconButton label={t('compare.panel.close')} variant="quiet" size="small" onClick={close}><CloseIcon /></IconButton>
      </header>
      <div className={clsx(styles.panelScope, 't-micro c-muted')} role="status">
        <span>{t('compare.panel.scope', { columns: shown.map(run => numeralOf(comparison, run.id)).join(' · ') })}</span>
        {full && comparison.runs.length > MAX_PANEL_TRAJECTORIES && <span>{t('compare.panel.replace', { column: numeralAt(view.compared.indexOf(view.panel[0])) })}</span>}
        {canUndo && previous && <SmallPill onClick={() => {
          intents.onRestorePanel(previous);
          setPrevious(undefined);
        }}>{t('compare.panel.undo')}</SmallPill>}
      </div>
      <div className={styles.panelScroll}>
        <HuggingFaceBoundary resetKey={view.panel.join(LIST_SEPARATOR)}>
          <Suspense fallback={<Loading />}>
            <PanelTrajectories comparison={comparison} shown={shown} labels={view.labels} onLabel={intents.onLabel} source={source} />
          </Suspense>
        </HuggingFaceBoundary>
      </div>
    </aside>
  );
}

/** Who ran a run and what came of it, under the numeral the comparison gives it. */
export function RunHead({ run, numeral, children }: { run: ComparedRun; numeral: string; children: ReactNode }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { timing, durationMinutes, cost } = run.metrics;
  const duration = timing ? `${t('console.run.usage.axis.elapsedSeconds')} ${formatResource(locale, 'elapsedSeconds', timing.elapsedSeconds)}`
    : durationMinutes !== undefined && t('benchmarks.minutes', { count: durationMinutes });
  return (
    <div className={styles.runHead}>
      <p className={styles.runName}>
        <RunNumeral numeral={numeral} />
        <VendorBadge model={run.model} />
        <span className="t-label">{run.model.name}</span>
        <span className="t-small c-muted">{run.harness.name} · {t('compare.attempt', { attempt: run.attempt })}</span>
      </p>
      <p className={styles.runFacts}>
        <OutcomeBadge outcome={run.outcome} />
        <span className="t-micro c-muted">{t(run.outcome !== 'failed' ? 'runs.failure.exempt' : run.review || run.failureClass ? 'runs.failure.reviewed' : 'runs.failure.pending')}</span>
        {run.outcome === 'failed' && run.failureClass && <FailureClassTag failureClass={run.failureClass} />}
        {(duration || cost) && (
          <span className="t-micro c-muted">
            {[duration, cost && formatCost(cost)].filter(Boolean).join(' · ')}
          </span>
        )}
      </p>
      <p className={styles.runActions}>{children}</p>
    </div>
  );
}

/** Going to a run's own page or its files, and taking it out of the comparison. */
export function RunActions({ run, column, runPath, onRemove }: { run: ComparedRun; column: string; runPath: (runId: string) => string; onRemove: () => void }) {
  const { t } = useTranslation();
  const who = t('compare.column', { column, name: combinationName(run.model, run.harness), attempt: run.attempt });
  const open = `${t('compare.toRun')} · ${who}`;
  const raw = `${t('compare.rawFiles')} · ${who}`;
  const remove = `${t('compare.remove')} · ${who}`;
  return (
    <>
      <Hint content={open}>
        <IconButton label={open} variant="quiet" size="small" to={runPath(run.id)}><LinkArrowIcon /></IconButton>
      </Hint>
      {run.huggingFaceUrl && (
        <Hint content={raw}>
          <IconButton label={raw} variant="quiet" size="small" href={run.huggingFaceUrl}><FileIcon /></IconButton>
        </Hint>
      )}
      <Hint content={remove}>
        <SmallPill aria-label={remove} onClick={onRemove}><CloseIcon />{t('compare.remove')}</SmallPill>
      </Hint>
    </>
  );
}
