import { useEffect, useEffectEvent, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useConsoleRun, useConsoleRunReplay, useConsoleTrajectories } from '../../../api/consoleClient';
import { VendorBadge } from '../../../components/model/ModelBadge';
import { RunReplayStage } from './RunReplayStage';
import type { WorldNode } from '../../../api/types';
import { eventsByStep, footprintFrame, footprintNodes, frameAt, layerTouchesByStep, nodeOfChange, trackedFrame, unfoldedNodes } from '../../../components/replay/frame';
import { FOLD_KEEP, FOLD_KEEP_MAX, FOLD_KEEP_MIN, ROOT_PREFIX, foldedFootprint, rootedNodes, type FoldGroup } from '../../../components/replay/fold';
import { childrenOf } from '../../../components/replay/layout';
import { NodePanel } from '../../../components/replay/NodePanel';
import { editAt, firstLineOf, nodeSignalsOf, seenViewOf, stepClockOf } from '../../../components/replay/panel';
import { useWidth } from '../../../ui/useWidth';
import { ReplayCanvas } from '../../../components/replay/ReplayCanvas';
import { REPLAY_LEGEND_KEY, ReplayLegend } from '../../../components/replay/ReplayLegend';
import { STEP_BEAT_MS, type ReplaySpeed } from '../../../components/replay/playback';
import { ReplayPlayback } from '../../../components/replay/ReplayPlayback';
import { ReplayTrajectory } from '../../../components/replay/ReplayTrajectory';
import { OutcomeBadge } from '../../../components/run/Outcome';
import { consoleBenchmarkPath } from '../../../routes/console';
import { REPLAY_VIEWS, TREE_ARRANGEMENTS, parseReplayView, replaySearch, type ReplayView, type TreeArrangement } from '../../../routes/consoleReplay';
import { consoleRunPath, consoleRunsPath } from '../../../routes/consoleRuns';
import { consoleTaskPath } from '../../../routes/consoleTasks';
import { publicRunCounterpartOf } from '../../../routes/publicCounterpart';
import { FullscreenIcon, IconButton, SegmentedControl, SmallPill, ToggleChip } from '../../../ui/controls';
import { useFullscreen } from '../../../ui/fullscreen';
import { InfoHint } from '../../../ui/hint';
import { TowerIcon, TreeIcon } from '../../../ui/icons';
import { useLegendPanel } from '../../../ui/legendPanel';
import { Breadcrumbs } from '../../../ui/navigation';
import { ResizeHandle } from '../../../ui/resizer';
import { useStoredSize } from '../../../ui/storedSize';
import { useNamePublicCounterpart } from '../publicSiteLink';
import styles from './RunReplayPage.module.css';

/** Where the browser keeps the widths the reader gives the trajectory and the side panel, and the widths they start at. */
export const TRAJECTORY_WIDTH_KEY = 'aegis.replay.trajectoryWidth';
export const PANEL_WIDTH_KEY = 'aegis.replay.panelWidth';

/** Where the browser keeps how many children of each kind the footprint's parents keep in view. */
export const FOLD_KEEP_KEY = 'aegis.replay.foldKeep';
export const TRAJECTORY_WIDTH = 420;
export const PANEL_WIDTH = 420;

/** No column narrows below this, and the canvas keeps at least this much beside a widened panel. */
export const COLUMN_MIN = 280;
export const CANVAS_MIN = 240;

/** The picture each arrangement of a tree is chosen by. */
const ARRANGEMENT_ICONS: Record<TreeArrangement, ReactNode> = { tree: <TreeIcon />, tower: <TowerIcon /> };

/**
 * A run replayed over its task's world, filling the window: the playback under the head, then the trajectory down the
 * left, the world's layers beside it and the open node in a side panel. The reader sizes the trajectory and the panel,
 * folds the trajectory to a strip, and lets the trajectory or the panel, one at a time, take the canvas's room; on the
 * whole screen the head keeps the run identity. The step, the view, the hidden layers, the folds, the fold groups the
 * reader opened, the open node and how its panel shows it live in the address; playing moves the step one beat at a
 * time. A node the reader folds stays folded from step to step, until a step touches what it holds.
 */
export function RunReplayPage() {
  const { t } = useTranslation();
  const { benchmarkId = '', runId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const run = useConsoleRun(runId);
  useNamePublicCounterpart(publicRunCounterpartOf(run));
  const [trajectory] = useConsoleTrajectories([runId]);
  const { layers, panel, world, footprint, signals, totals } = useConsoleRunReplay(runId);
  const [terminal, setTerminal] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<ReplaySpeed>('1');
  // One of the two columns at a time takes the canvas's room; the other stays as wide as the reader left it.
  const [maximized, setMaximized] = useState<'trajectory' | 'panel' | undefined>(undefined);
  const [collapsed, setCollapsed] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [fullscreen, setFullscreen] = useFullscreen();
  const [legendTarget, legendPanel] = useLegendPanel();
  const [keep, setKeep] = useStoredSize(FOLD_KEEP_KEY, FOLD_KEEP, FOLD_KEEP_MIN, FOLD_KEEP_MAX);
  const [body, bodyWidth] = useWidth<HTMLDivElement>();
  // Until the columns have laid out their room is unknown, and no width is cut down to fit it.
  const widest = (room: number) => (bodyWidth > 0 ? Math.max(COLUMN_MIN, room) : Number.POSITIVE_INFINITY);
  const [trajectoryWidth, setTrajectoryWidth] = useStoredSize(TRAJECTORY_WIDTH_KEY, TRAJECTORY_WIDTH, COLUMN_MIN, widest(bodyWidth / 2));
  const trajectoryRoom = collapsed ? 0 : trajectoryWidth;
  const [panelWidth, setPanelWidth] = useStoredSize(PANEL_WIDTH_KEY, PANEL_WIDTH, COLUMN_MIN, widest(bodyWidth - trajectoryRoom - CANVAS_MIN));
  const parsed = parseReplayView(params);
  const stepIds = trajectory.steps.map(entry => entry.step_id);
  const position = parsed.step ?? stepIds[0];
  const step = parsed.view === 'stage' ? position : parsed.inspect ?? position;
  const index = stepIds.indexOf(position);
  if (index < 0 || !stepIds.includes(step)) {
    throw new Error(`run ${runId} has no step ${index < 0 ? position : step}`);
  }
  const previous = index > 0 ? stepIds[index - 1] : undefined;
  const next = stepIds.at(index + 1);
  const last = stepIds[stepIds.length - 1];
  const view: ReplayView = { ...parsed, step: position };
  // The stage lays the run out as a developer's tools rather than as the world's canvas, and keeps no canvas controls.
  const notStage = view.view !== 'stage';
  // Moving to a step folds again the fold groups the reader opened, and opens every node the reader folded that holds
  // what the step touches; a loose node at a layer's root sits in the layer's root directory.
  const parentOf = new Map<string, string>([
    ...world.nodes.map(node => [node.id, node.parent ?? `${ROOT_PREFIX}${node.layer}`] as const),
    ...footprint.events.flatMap(({ change }) => (change.type === 'addNode' ? [[change.node.id, change.node.parent ?? `${ROOT_PREFIX}${change.node.layer}`] as const] : [])),
  ]);
  const movedTo = (at: ReplayView, to: number): Partial<ReplayView> => {
    const reached = new Set<string>();
    for (const touch of footprint.touches.filter(candidate => candidate.step === to)) {
      for (let parent = parentOf.get(touch.node); parent !== undefined && !reached.has(parent); parent = parentOf.get(parent)) {
        reached.add(parent);
      }
    }
    return { opened: [], folded: at.folded.filter(id => !reached.has(id)) };
  };
  const onView = (change: Partial<ReplayView>) => {
    const moved = change.step !== undefined && change.step !== position ? movedTo(view, change.step) : {};
    const inspect = change.step !== undefined || change.view === 'stage' ? undefined : view.inspect;
    setParams(replaySearch({ ...view, inspect, ...moved, ...change }), { replace: true, preventScrollReset: true });
  };
  const inspectStep = (id: number) => {
    setPlaying(false);
    onView({ inspect: id === step || id === position ? undefined : id });
  };
  const onPlay = (play: boolean) => {
    if (play && step !== position) {
      onView({ inspect: undefined });
    }
    setPlaying(play);
  };
  const onBeat = useEffectEvent((to: number) => {
    setParams(current => {
      const at = parseReplayView(current);
      return replaySearch({ ...at, ...movedTo(at, to), step: to, inspect: undefined });
    }, { replace: true, preventScrollReset: true });
  });

  useEffect(() => {
    if (!playing || next === undefined) {
      return undefined;
    }
    const timer = setTimeout(() => {
      onBeat(next);
      if (next === last) {
        setPlaying(false);
      }
    }, STEP_BEAT_MS / Number(speed));
    return () => clearTimeout(timer);
  }, [playing, next, last, speed]);

  const frame = useMemo(() => frameAt(world, footprint, step), [world, footprint, step]);
  const clock = useMemo(() => stepClockOf(trajectory.steps), [trajectory.steps]);
  const layerTouches = useMemo(() => layerTouchesByStep(world, footprint), [world, footprint]);
  const events = useMemo(() => eventsByStep(footprint), [footprint]);
  const everyNode = useMemo(() => new Map<string, WorldNode>([
    ...world.nodes.map(node => [node.id, node] as const),
    ...footprint.events.flatMap(({ change }) => (change.type === 'addNode' ? [[change.node.id, change.node] as const] : [])),
  ]), [world, footprint]);
  const wholeLayers = useMemo(() => new Set(layers.filter(layer => layer.drawnWhole).map(layer => layer.id)), [layers]);
  // What stands at a layer's root and holds nothing is drawn in the layer's root directory, in both views.
  const rooted = useMemo(() => rootedNodes(frame.nodes, layers), [frame.nodes, layers]);
  // The footprint draws what the run touched in the legend's cells the reader tracks, and what holds it.
  const untracked = useMemo(() => new Set(view.untracked), [view.untracked]);
  const tracked = useMemo(() => (view.view === 'footprint' ? trackedFrame(frame, untracked) : frame), [view.view, frame, untracked]);
  const inView = useMemo(() => (view.view === 'footprint' ? rootedNodes(footprintNodes(tracked, wholeLayers), layers) : rooted)
    .filter(node => !view.hidden.includes(node.layer)), [view.view, rooted, tracked, wholeLayers, layers, view.hidden]);
  const drawn = useMemo(() => (view.view === 'footprint' ? footprintFrame(tracked) : frame), [view.view, tracked, frame]);
  const touchesByNode = useMemo(() => Map.groupBy(footprint.touches.filter(touch => touch.step <= step), touch => touch.node), [footprint, step]);
  const lastStep = useMemo(() => new Map([...touchesByNode].map(([id, touches]) => [id, touches[touches.length - 1].step])), [touchesByNode]);
  // The footprint folds what the run touched longer ago; the whole world shows every node, as the reader folds it.
  const opened = useMemo(() => new Set(view.opened), [view.opened]);
  const grouped = useMemo(
    () => (view.view === 'footprint' ? foldedFootprint(inView, rooted, tracked, layers, lastStep, keep, opened) : { nodes: inView, groups: new Map<string, FoldGroup>() }),
    [view.view, inView, rooted, tracked, layers, lastStep, keep, opened],
  );
  const folded = useMemo(() => new Set(view.folded), [view.folded]);
  const unfolded = useMemo(() => unfoldedNodes(grouped.nodes, folded), [grouped.nodes, folded]);
  const shownLayers = useMemo(() => layers.filter(layer => !view.hidden.includes(layer.id)), [layers, view.hidden]);
  const nodeOf = (id: string) => {
    const node = rooted.find(candidate => candidate.id === id) ?? everyNode.get(id);
    if (!node) {
      throw new Error(`run ${runId} names node ${id}, which its world never has`);
    }
    return node;
  };
  const selected = view.node === undefined ? undefined : nodeOf(view.node);
  // A panel maximized without a node open is no panel; a folded trajectory takes no room to widen into.
  const widened = maximized === 'panel' ? (selected ? maximized : undefined) : maximized === 'trajectory' && !collapsed ? maximized : undefined;
  const layerNameOf = (node: WorldNode) => {
    const layer = layers.find(candidate => candidate.id === node.layer);
    if (!layer) {
      throw new Error(`node ${node.id} lies in layer ${node.layer}, which the benchmark does not declare`);
    }
    return layer.name;
  };
  const onSelect = (id: string) => onView({ node: id === view.node ? undefined : id });
  const toggled = <T extends string>(list: T[], id: T) => (list.includes(id) ? list.filter(entry => entry !== id) : [...list, id]);
  const selectedTouches = selected ? footprint.touches.filter(touch => touch.node === selected.id) : [];
  const seen = seenViewOf(selectedTouches, step, trajectory.steps);
  const scope = seen ? view.scope ?? 'seen' : 'whole';
  // An edit is shown in the file's line numbers as they stood once the edit was made.
  const edited = selected && seen?.touch.kind === 'write' ? editAt(world, footprint, selected.id, seen.touch.step) : undefined;
  const editedNodes = edited && seen ? frameAt(world, footprint, seen.touch.step).nodes : [];
  const editedNode = selected && editedNodes.find(node => node.id === selected.id);

  return (
    <div className={styles.page} data-half={benchmark.stage.half} data-fullscreen={fullscreen ? '' : undefined}>
      <header className={styles.head}>
        <div className={styles.text}>
          {!fullscreen && <Breadcrumbs crumbs={[
            { label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) },
            { label: t('console.runs.title'), to: consoleRunsPath(benchmark.id) },
            { label: run.task.id, to: consoleRunPath(benchmark.id, run.id) },
            { label: t('console.replay.title') },
          ]} />}
          <div className={styles.heading}>
            <h1 className="t-heading">{run.task.title}</h1>
            <span className="t-small c-muted">{t('console.run.label', { model: run.model.name, harness: run.harness.name, attempt: run.attempt })}</span>
            <OutcomeBadge outcome={run.outcome} />
            {footprint.events.some(event => event.alignment) && (
              <InfoHint label={t('console.replay.fileAlignment')}>{t('console.replay.fileAlignmentNote')}</InfoHint>
            )}
          </div>
        </div>
        <div className={styles.controls}>
          <SegmentedControl
            label={t('console.replay.view.label')} choices={REPLAY_VIEWS.map(value => ({ value, label: t(`console.replay.view.${value}`) }))}
            value={view.view} onChange={value => onView({ view: value })}
          />
          {notStage && <SegmentedControl
            label={t('console.replay.arrangement.label')} value={view.arrangement} onChange={value => onView({ arrangement: value })}
            choices={TREE_ARRANGEMENTS.map(value => ({ value, label: t(`console.replay.arrangement.${value}`), icon: ARRANGEMENT_ICONS[value] }))}
          />}
          {notStage && <div className={styles.layers} role="group" aria-label={t('console.replay.layers')}>
            {layers.map(layer => {
              const shown = !view.hidden.includes(layer.id);
              return (
                <ToggleChip key={layer.id} pressed={shown} disabled={shown && shownLayers.length === 1} onToggle={() => onView({ hidden: toggled(view.hidden, layer.id) })}>
                  {layer.name}
                </ToggleChip>
              );
            })}
          </div>}
          {notStage && <ReplayLegend timeline={benchmark.timelineLegend}
            storageKey={REPLAY_LEGEND_KEY} target={legendTarget} view={view.view} keep={keep} onKeep={setKeep}
            untracked={new Set(view.untracked)} onTrack={cell => onView({ untracked: toggled(view.untracked, cell) })}
          />}
          <IconButton label={t(fullscreen ? 'console.replay.leaveFullscreen' : 'console.replay.fullscreen')} onClick={() => setFullscreen(!fullscreen)}>
            <FullscreenIcon leave={fullscreen} />
          </IconButton>
        </div>
        {notStage && <div className={styles.context}>
          <span className="t-micro c-muted">{t(playing ? 'console.replay.playing' : next === undefined ? 'console.replay.ended' : 'console.replay.paused')}</span>
          <span className="t-label">{t('console.replay.playback.position', { step: position, last })}</span>
          <span className="t-label">{t('console.replay.inspect', { step })}</span>
          {step !== position && <SmallPill onClick={() => inspectStep(position)}>{t('console.replay.resumeAt', { step: position })}</SmallPill>}
          <span className="t-micro c-muted">{t('console.replay.visibleLayers', { layers: shownLayers.map(layer => layer.name).join(t('console.replay.layerCells.separator')) })}</span>
          {view.hidden.length > 0 && <SmallPill onClick={() => onView({ hidden: [] })}>{t('console.replay.showLayers')}</SmallPill>}
          {(selected || widened || view.folded.length > 0 || view.opened.length > 0) && <SmallPill onClick={() => {
            setMaximized(undefined);
            setFitRequest(value => value + 1);
            onView({ opened: [], folded: [], node: undefined, scope: undefined });
          }}>{t('console.replay.zoom.fit')}</SmallPill>}
        </div>}
        {legendPanel}
      </header>
      {view.view === 'stage' ? (
        <div ref={body} className={styles.stageBody}>
        <RunReplayStage
          layers={layers} world={world} footprint={footprint} signals={signals} totals={totals} trajectory={trajectory} timeline={run.timeline}
          frame={frame} step={step} steps={stepIds} browse={view.browse} layer={view.layer} side={view.side} open={view.tabs} raw={view.raw}
          agentMark={<VendorBadge model={run.model} />}
          playing={playing} speed={speed} terminal={terminal}
          onView={change => onView(change)} onPlay={setPlaying} onSpeed={setSpeed} onTerminal={setTerminal}
        />
        </div>
      ) : (
      <>
      <ReplayPlayback
        timeline={run.timeline} layers={shownLayers} layerTouches={layerTouches} events={events} current={position}
        playing={playing} speed={speed} onStep={id => { setPlaying(false); onView({ step: id }); }} onPlay={onPlay} onSpeed={setSpeed}
        onPrevious={previous === undefined ? undefined : () => onView({ step: previous })} onNext={next === undefined ? undefined : () => onView({ step: next })}
      />
      <div
        ref={body} className={styles.body} data-panel={selected ? '' : undefined} data-maximized={widened}
        data-collapsed={collapsed ? '' : undefined} style={{ '--trajectory-width': collapsed ? 'auto' : `${trajectoryWidth}px`, '--panel-width': `${panelWidth}px` } as CSSProperties}
      >
        <ReplayTrajectory
          steps={trajectory.steps} agent={trajectory.agent.name} layers={shownLayers} layerTouches={layerTouches} current={step} position={position} onStep={inspectStep} onSelect={onSelect}
          touches={footprint.touches.filter(touch => touch.step === step)} events={events.get(step) ?? []} collapsed={collapsed} onCollapse={setCollapsed}
          maximized={widened === 'trajectory'} onMaximize={on => setMaximized(on ? 'trajectory' : undefined)}
        />
        <ResizeHandle
          label={t('console.replay.resizeTrajectory')} size={trajectoryWidth} min={COLUMN_MIN} max={Math.max(COLUMN_MIN, bodyWidth / 2)} grows="end"
          onResize={setTrajectoryWidth} onReset={() => setTrajectoryWidth(TRAJECTORY_WIDTH)}
        />
        <ReplayCanvas key={fitRequest}
          layers={shownLayers} arrangement={view.arrangement} frame={drawn} nodes={unfolded.nodes} groups={grouped.groups} parents={new Set(childrenOf(inView).keys())} folded={folded} hidden={unfolded.hidden} touchesByNode={touchesByNode}
          selected={view.node} onSelect={onSelect} onFold={id => onView({ folded: toggled(view.folded, id) })} onOpen={key => onView({ opened: [...view.opened, key] })}
        />
        {selected && (
          <>
            <ResizeHandle
              label={t('console.replay.resizePanel')} size={panelWidth} min={COLUMN_MIN} max={Math.max(COLUMN_MIN, bodyWidth - trajectoryRoom - CANVAS_MIN)} grows="start"
              onResize={setPanelWidth} onReset={() => setPanelWidth(PANEL_WIDTH)}
            />
            <NodePanel
              node={selected} layerName={layerNameOf(selected)} blocks={panel} step={step} clock={clock} scope={scope} seen={seen}
              signals={nodeSignalsOf(signals, selected.id)} touches={selectedTouches}
              events={footprint.events.filter(event => nodeOfChange(event.change) === selected.id)}
              edges={frame.edges.filter(edge => edge.from === selected.id || edge.to === selected.id)}
              members={rooted.filter(node => node.parent === selected.id)}
              firstLine={firstLineOf(selected, frame.nodes)} edit={edited && { ...edited, firstLine: editedNode ? firstLineOf(editedNode, editedNodes) : 1 }}
              maximized={widened === 'panel'} onMaximize={on => setMaximized(on ? 'panel' : undefined)} onScope={value => onView({ scope: value })}
              fileAddress={selected.taskFile && consoleTaskPath(benchmark.id, run.task.id, { tab: 'files', file: selected.taskFile })}
              onStep={inspectStep} onSelect={id => onView({ node: id, scope: undefined })} onClose={() => {
                if (maximized === 'panel') {
                  setMaximized(undefined);
                }
                onView({ node: undefined, scope: undefined });
              }}
            />
          </>
        )}
      </div>
      </>
      )}
    </div>
  );
}
