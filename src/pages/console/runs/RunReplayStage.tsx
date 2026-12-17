import { Presence } from '@radix-ui/react-presence';
import { useMemo, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Footprint, RunSignals, StageCall, StepTotal, TimelineStep, Trajectory, World, WorldLayer } from '../../../api/types';
import type { ReplayFrame } from '../../../components/replay/frame';
import { readRanges, stepClockOf } from '../../../components/replay/panel';
import { STEP_BEAT_MS, type ReplaySpeed } from '../../../components/replay/playback';
import { AgentBadge } from '../../../components/stage/AgentBadge';
import { ChangesetView } from '../../../components/stage/ChangesetScene';
import { BrowsedNode } from '../../../components/stage/FileScenes';
import { changesAtCamera } from '../../../components/stage/revision';
import { SCENES } from '../../../components/stage/scenes';
import { isDrawn, type SceneProps } from '../../../components/stage/scene';
import { SidePanel } from '../../../components/stage/SidePanel';
import { StageHud } from '../../../components/stage/StageHud';
import { StagePanes, type StagePane } from '../../../components/stage/StagePanes';
import { StagePlayback } from '../../../components/stage/StagePlayback';
import { StageTabs } from '../../../components/stage/StageTabs';
import { tabName } from '../../../components/stage/tabName';
import { TerminalPanel } from '../../../components/stage/TerminalPanel';
import { callsAt, cameraFiles, enclosingFile, kindOfCall, nodesOfScene, planUpTo, terminalsUpTo, totalsAt } from '../../../components/stage/stage';
import { WorldBrowser } from '../../../components/stage/WorldBrowser';
import type { StageSideTab } from '../../../routes/consoleReplay';
import { ResizeHandle } from '../../../ui/resizer';
import { useStoredSize } from '../../../ui/storedSize';
import styles from './RunReplayStage.module.css';

/*
 * A run played as a developer would work through it: one layer of the world down the left for browsing, the step's
 * calls in the middle as files, searches and charts, the commands it ran in a terminal below, and the trajectory, the
 * plan and the open node in a separate side panel. Every scene comes from the benchmark's
 * mapper; the stage lays them out as the data says, and works out no scene of its own from a call's name.
 */

/** Where the browser keeps the terminal's height, and how tall it starts and how far it goes. */
export const TERMINAL_HEIGHT_KEY = 'aegis.replay.stage.terminalHeight';
export const TERMINAL_HEIGHT = 220;
export const TERMINAL_MIN = 80;
export const TERMINAL_MAX = 520;

export interface RunReplayStageProps {
  layers: WorldLayer[];
  world: World;
  footprint: Footprint;
  signals: RunSignals;
  totals: StepTotal[];
  trajectory: Trajectory;
  timeline: TimelineStep[];

  /** The world as it stands after the step, and the step the reader is on */
  frame: ReplayFrame;
  step: number;

  /** Every step's id, in order */
  steps: number[];

  /** The node the reader opened by hand, which the camera waits at instead of following the run */
  browse: string | undefined;
  layer: string | undefined;
  side: StageSideTab | undefined;
  open: StageSideTab[];
  raw: boolean;

  /** The run's vendor mark, which the badge shows */
  agentMark: ReactNode;
  playing: boolean;
  speed: ReplaySpeed;
  terminal: boolean;
  onView: (change: { browse?: string; layer?: string; side?: StageSideTab; tabs?: StageSideTab[]; raw?: boolean; step?: number }) => void;
  onPlay: (playing: boolean) => void;
  onSpeed: (speed: ReplaySpeed) => void;
  onTerminal: (open: boolean) => void;
}

export function RunReplayStage(props: RunReplayStageProps) {
  const { t } = useTranslation();
  const { layers, world, footprint, signals, totals, trajectory, frame, step, steps, browse, layer } = props;
  // Older links requested a raw record in the editor. Open that record in the trajectory.
  const side = props.raw ? 'trajectory' : props.side;
  const open = props.open.includes('trajectory') ? props.open : ['trajectory' as const, ...props.open];
  const showTrajectory = () => props.onView({ side: 'trajectory', tabs: open, raw: false });
  const [target, setTarget] = useState<{ call: StageCall; index: number }>();
  // Which of the step's scenes the reader picked, when the step makes more than one.
  const [selection, setSelection] = useState<{ step: number; index: number }>();
  const [revision, setRevision] = useState<number>();
  const tab = selection?.step === step ? selection.index : undefined;
  const entry = trajectory.steps.find(candidate => candidate.step_id === step);
  const calls = useMemo(() => {
    const mapped = callsAt(footprint, step);
    const missing = entry?.tool_calls?.filter(tool => !mapped.some(call => call.toolCallId === tool.tool_call_id)) ?? [];
    return [...mapped, ...missing.map((tool): StageCall => ({
      step, toolCallId: tool.tool_call_id, scene: { type: 'record' },
    }))];
  }, [footprint, step, entry]);
  const [terminalHeight, setTerminalHeight] = useStoredSize(TERMINAL_HEIGHT_KEY, TERMINAL_HEIGHT, TERMINAL_MIN, TERMINAL_MAX);
  const clock = useMemo(() => stepClockOf(trajectory.steps), [trajectory.steps]);
  const moment = clock.times.get(step);
  // The column draws a tree, so it opens on the first layer drawn as one, else on the first layer.
  const layerId = layer ?? (layers.find(candidate => candidate.shape === 'tree') ?? layers[0])?.id;
  const shownLayer = layers.find(candidate => candidate.id === layerId) ?? layers[0];
  const nodes = useMemo(() => new Map(frame.nodes.map(node => [node.id, node])), [frame.nodes]);
  const terminals = useMemo(() => terminalsUpTo(footprint, step), [footprint, step]);
  const { now, before } = totalsAt(totals, step);
  const plan = planUpTo(footprint, step);
  const browsed = browse === undefined ? undefined : nodes.get(browse);
  const onBrowse = (node: string) => props.onView({ browse: node, raw: false });
  const ticks = useMemo(() => [...clock.times.values()], [clock]);
  const kinds = calls.map(call => kindOfCall(call, footprint.touches));
  const changes = useMemo(() => changesAtCamera(footprint, step, nodes), [footprint, step, nodes]);
  const revisions = changes.flatMap(set => set.files);
  const changed = revisions.findIndex(file => file.eventIndex === revision);
  const fileIndex = changed < 0 ? revisions.length - 1 : changed;
  const hasPatch = revisions.length > 0;
  const patch = hasPatch && (tab ?? 0) === 0 ? revisions[fileIndex] : undefined;
  // Keep terminal output and the original call in the trajectory. A patch replaces only its own editor pane.
  const patches = changes.filter(set => set.step === step);
  const changedCalls = new Set(patches.flatMap(set => set.toolCallId === undefined ? [] : [set.toolCallId]));
  const drawn = calls.filter(isDrawn).filter(call => !changedCalls.has(call.toolCallId)
    || !['file', 'files', 'changeset'].includes(call.scene.type));
  const picked = tab === undefined || patch ? undefined : tab - Number(hasPatch);
  const candidates = useMemo(() => drawn.length || hasPatch ? [] : cameraFiles(footprint, step, nodes), [drawn.length, hasPatch, footprint, step, nodes]);
  const summaries = useMemo(() => {
    const result = new Map<string, string>();
    for (const file of candidates) {
      const parts = readRanges(footprint.touches, step, file.id);
      if (parts.length) {
        result.set(file.id, parts.length === 1 ? t('console.replay.stage.history.range', { ...parts[0] })
          : t('console.replay.stage.history.lines', { count: parts.reduce((n, part) => n + part.to - part.from + 1, 0) }));
      }
    }
    return result;
  }, [candidates, footprint, step, t]);
  const paths = candidates.filter((file, index) => (summaries.size || index > 0) && !summaries.has(file.id) && frame.current.get(file.id) === 'read');
  const files = paths.length ? candidates.filter(file => !paths.includes(file)) : candidates;
  const shown = drawn[picked ?? 0];
  const editor = browsed ?? files[picked ?? 0];
  const ranges = editor ? readRanges(footprint.touches, step, editor.id) : [];
  const camera = editor?.id ?? patch?.node ?? (shown && nodesOfScene(shown.scene)[0]);
  const treeSelection = camera && (enclosingFile(nodes, camera)?.id ?? camera);
  const sceneProps = (call: StageCall): SceneProps => ({
    scene: call.scene, frame, world, footprint, signals, step, moment, ticks,
    onStep: next => props.onView({ step: next }), onBrowse,
  });
  const panes: StagePane[] = drawn.map(call => {
    // The record maps each scene to the component that draws it, so the props are the scene's own by construction.
    const Scene = SCENES[call.scene.type] as ComponentType<SceneProps>;
    return {
      key: `${call.step} ${call.toolCallId}`, intent: tabName(call, t),
      kind: kinds[calls.indexOf(call)], scene: <Scene {...sceneProps(call)} />,
    };
  });
  const select = (index: number) => {
    setSelection({ step, index });
    props.onView({ browse: undefined, raw: false });
  };
  const showScene = (call: StageCall) => {
    const change = patches.find(set => set.toolCallId === call.toolCallId);
    if (change) {
      setRevision(change.files[0].eventIndex);
      select(0);
    } else if (isDrawn(call)) {
      select(drawn.indexOf(call) + Number(hasPatch));
    }
  };
  const tabs = drawn.length
    ? drawn.map((call, index) => ({ key: panes[index].key, label: tabName(call, t), title: panes[index].intent, kind: panes[index].kind }))
    : files.map(file => ({
      key: file.id, label: [file.label, summaries.get(file.id)].filter(Boolean).join(' · '),
      title: file.id, kind: frame.current.get(file.id) ?? frame.history.get(file.id),
    }));
  if (hasPatch) {
    const count = new Set(revisions.map(file => file.node)).size;
    const origin = t('console.replay.playback.step', { step: changes[0].step });
    const label = `${origin} · ${t('console.replay.stage.tab.changeset', { count })}`;
    tabs.unshift({ key: `changes ${changes[0].step}`, label, title: label, kind: 'write' });
  }
  return (
    <div className={styles.stage} style={{ '--beat': `${STEP_BEAT_MS / Number(props.speed)}ms` } as CSSProperties}>
      <div className={styles.hud}><StageHud now={now} before={before} layers={layers} /></div>
      <div className={styles.body} data-side={side}>
        <WorldBrowser
          layers={layers} layer={shownLayer?.id ?? ''} nodes={nodes} frame={frame} current={treeSelection}
          onLayer={value => props.onView({ layer: value })} onBrowse={onBrowse}
        />
        <section className={styles.main} aria-label={t('console.replay.stage.scene')}>
          <StageTabs
            tabs={tabs} paths={paths} onBrowse={onBrowse} browsed={browsed} current={tab ?? 0}
            onSelect={select} trajectory={side === 'trajectory'}
            onTrajectory={() => side === 'trajectory' ? props.onView({ side: undefined, raw: false }) : showTrajectory()}
            terminal={props.terminal} onTerminal={() => props.onTerminal(!props.terminal)}
          />
          <div className={styles.scenes} key={editor?.id ?? (patch ? changes[0].step : step)}>
            {editor
              ? <BrowsedNode key={ranges.length ? step : editor.id} node={editor} nodes={frame.nodes} ranges={ranges} whole={!!browsed} footprint={footprint} step={step} />
              : patch
                ? <ChangesetView files={revisions} nodes={nodes} world={world} footprint={footprint} step={changes[0].step}
                    index={fileIndex} onSelect={index => setRevision(revisions[index].eventIndex)} />
                : panes.length > 0
                  ? <StagePanes panes={panes} current={picked} />
                  : <div className={styles.recorded}><span className="t-small c-faint">{t('console.replay.stage.noFile')}</span></div>}
          </div>
          <Presence present={props.terminal}>
            <div className={styles.terminal} inert={!props.terminal}>
              <div className={styles.terminalBody}>
                <ResizeHandle
                  label={t('console.replay.stage.resizeTerminal')} orientation="horizontal" size={terminalHeight} min={TERMINAL_MIN} max={TERMINAL_MAX} grows="start"
                  onResize={setTerminalHeight} onReset={() => setTerminalHeight(TERMINAL_HEIGHT)}
                />
                <TerminalPanel calls={terminals} step={step} target={target?.call.step === step ? target : undefined}
                  height={terminalHeight} onClose={() => props.onTerminal(false)} />
              </div>
            </div>
          </Presence>
          {entry && (
            <AgentBadge mark={props.agentMark} toolCalls={now?.toolCalls ?? 0} entry={entry} calls={calls}
              changed={changedCalls} onScene={showScene} onTrajectory={showTrajectory}
              onCommand={(call, index) => { setTarget({ call, index }); props.onTerminal(true); }} />
          )}
        </section>
        <Presence present={side !== undefined}>
          <div className={styles.side} inert={side === undefined}>
            <SidePanel
              tab={side ?? 'trajectory'} steps={trajectory.steps} current={step} plan={plan} node={camera} open={open}
              onTab={value => props.onView({ side: value, raw: false })}
              onClose={value => props.onView({ side: open.filter(tab => tab !== value).at(-1), raw: false })}
              onStep={next => props.onView({ step: next })}
            />
          </div>
        </Presence>
      </div>
      <StagePlayback
        timeline={props.timeline} steps={steps} current={step} playing={props.playing} speed={props.speed} times={clock.times}
        following={browse === undefined} onStep={next => props.onView({ step: next })} onPlay={props.onPlay} onSpeed={props.onSpeed}
        onFollow={following => props.onView({ browse: following ? undefined : camera, raw: false })}
      />
    </div>
  );
}
