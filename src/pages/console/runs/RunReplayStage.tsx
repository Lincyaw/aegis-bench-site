import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Footprint, RunSignals, StageCall, StepTotal, TimelineStep, Trajectory, World, WorldLayer } from '../../../api/types';
import type { ReplayFrame } from '../../../components/replay/frame';
import { stepClockOf } from '../../../components/replay/panel';
import type { ReplaySpeed } from '../../../components/replay/playback';
import { AgentBadge } from '../../../components/stage/AgentBadge';
import { ChangesetView } from '../../../components/stage/ChangesetScene';
import { BrowsedNode } from '../../../components/stage/FileScenes';
import { changesAtCamera } from '../../../components/stage/revision';
import { SCENES } from '../../../components/stage/scenes';
import { isDrawn, type SceneProps } from '../../../components/stage/scene';
import { SidePanel } from '../../../components/stage/SidePanel';
import { StageCaption } from '../../../components/stage/StageCaption';
import { StageHud } from '../../../components/stage/StageHud';
import { StagePanes, type StagePane } from '../../../components/stage/StagePanes';
import { StagePlayback } from '../../../components/stage/StagePlayback';
import { StageTabs } from '../../../components/stage/StageTabs';
import { tabName } from '../../../components/stage/tabName';
import { TerminalPanel } from '../../../components/stage/TerminalPanel';
import { textOf } from '../../../components/trajectory/steps';
import { AtifFields } from '../../../components/trajectory/AtifStep';
import { callsAt, cameraFiles, enclosingFile, kindOfCall, nodesOfScene, planUpTo, terminalsUpTo, totalsAt } from '../../../components/stage/stage';
import { WorldBrowser } from '../../../components/stage/WorldBrowser';
import type { StageSideTab } from '../../../routes/consoleReplay';
import { ResizeHandle } from '../../../ui/resizer';
import { useStoredSize } from '../../../ui/storedSize';
import styles from './RunReplayStage.module.css';

/*
 * A run played as a developer would work through it: one layer of the world down the left for browsing, the step's
 * calls in the middle as files, searches and charts, the commands it ran in a terminal below, and the trajectory, the
 * plan and the open node in a side panel the reader opens from the badge. Every scene comes from the benchmark's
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
  onView: (change: { browse?: string; layer?: string; side?: StageSideTab; raw?: boolean; step?: number }) => void;
  onPlay: (playing: boolean) => void;
  onSpeed: (speed: ReplaySpeed) => void;
  onTerminal: (open: boolean) => void;
}

export function RunReplayStage(props: RunReplayStageProps) {
  const { t } = useTranslation();
  const { layers, world, footprint, signals, totals, trajectory, frame, step, steps, browse, layer, side, open, raw } = props;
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
  const currentCalls = useMemo(() => new Set(calls.map(call => call.toolCallId)), [calls]);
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
  const drawn = calls.filter(isDrawn).filter(call => !changes.some(set => set.step === step && set.toolCallId === call.toolCallId
    && ['file', 'files', 'changeset', 'record'].includes(call.scene.type)));
  const picked = tab === undefined || patch ? undefined : tab - Number(hasPatch);
  const files = useMemo(() => drawn.length || hasPatch ? [] : cameraFiles(footprint, step, nodes), [drawn.length, hasPatch, footprint, step, nodes]);
  const shown = drawn[picked ?? 0];
  const editor = browsed ?? files[picked ?? 0];
  const camera = editor?.id ?? patch?.node ?? (shown && nodesOfScene(shown.scene)[0]);
  const treeSelection = camera && (enclosingFile(nodes, camera)?.id ?? camera);
  const sceneProps = (call: StageCall): SceneProps => ({
    scene: call.scene, call, frame, world, footprint, signals, steps: trajectory.steps, step, moment, ticks,
    onStep: next => props.onView({ step: next }), onBrowse,
  });
  const panes: StagePane[] = drawn.map(call => {
    // The record maps each scene to the component that draws it, so the props are the scene's own by construction.
    const Scene = SCENES[call.scene.type] as ComponentType<SceneProps>;
    return {
      key: `${call.step} ${call.toolCallId}`, intent: call.intent ?? tabName(call, t), toolCallId: call.toolCallId,
      kind: kinds[calls.indexOf(call)], scene: <Scene {...sceneProps(call)} />,
    };
  });
  const message = textOf(entry?.message).trim() || entry?.tool_calls?.map(tool => tool.function_name).join(', ') || '';
  const tabs = drawn.length
    ? drawn.map((call, index) => ({ key: panes[index].key, label: tabName(call, t), title: panes[index].intent, kind: panes[index].kind }))
    : files.map(file => ({ key: file.id, label: file.label, title: file.id, kind: frame.history.get(file.id) }));
  if (hasPatch) {
    const count = new Set(revisions.map(file => file.node)).size;
    const origin = t('console.replay.playback.step', { step: changes[0].step });
    const label = `${origin} · ${t('console.replay.stage.tab.changeset', { count })}`;
    tabs.unshift({ key: `changes ${changes[0].step}`, label, title: label, kind: 'write' });
  }
  return (
    <div className={styles.stage}>
      <div className={styles.hud}><StageHud now={now} before={before} layers={layers} /></div>
      <div className={styles.body}>
        <WorldBrowser
          layers={layers} layer={shownLayer?.id ?? ''} nodes={nodes} frame={frame} current={treeSelection}
          onLayer={value => props.onView({ layer: value })} onBrowse={onBrowse}
        />
        <section className={styles.main} aria-label={t('console.replay.stage.scene')}>
          <StageTabs
            tabs={tabs} browsed={browsed} current={tab ?? 0}
            onSelect={index => { setSelection({ step, index }); props.onView({ browse: undefined, raw: false }); }}
            raw={raw} onRaw={value => props.onView({ raw: value })} terminal={props.terminal} onTerminal={() => props.onTerminal(!props.terminal)}
          />
          <div className={styles.scenes} key={editor?.id ?? (patch ? changes[0].step : step)}>
            {raw && entry
              ? <div className={styles.recorded}><AtifFields record={entry.observation ?? entry} agent={trajectory.agent.name} /></div>
              : editor
                ? <BrowsedNode node={editor} nodes={frame.nodes} />
                : patch
                  ? <ChangesetView files={revisions} nodes={nodes} world={world} footprint={footprint} step={changes[0].step}
                      index={fileIndex} onSelect={index => setRevision(revisions[index].eventIndex)} />
                  : panes.length > 0
                    ? <StagePanes panes={panes} current={picked} />
                    : <div className={styles.recorded}><span className="t-small c-faint">{t('console.replay.stage.untitled')}</span></div>}
          </div>
          <StageCaption step={step} calls={calls} message={message} kinds={kinds} />
          {props.terminal && (
            <>
              <ResizeHandle
                label={t('console.replay.stage.resizeTerminal')} orientation="horizontal" size={terminalHeight} min={TERMINAL_MIN} max={TERMINAL_MAX} grows="start"
                onResize={setTerminalHeight} onReset={() => setTerminalHeight(TERMINAL_HEIGHT)}
              />
              <TerminalPanel calls={terminals} current={currentCalls} height={terminalHeight} onClose={() => props.onTerminal(false)} />
            </>
          )}
        </section>
        {side !== undefined && open.length > 0 && (
          <SidePanel
            tab={side} steps={trajectory.steps} current={step} callsOf={id => callsAt(footprint, id)} plan={plan} node={camera} open={open}
            onTab={value => props.onView({ side: value })}
            onClose={value => props.onView({ side: open.filter(tab => tab !== value).at(-1) })}
            onStep={next => props.onView({ step: next })}
          />
        )}
      </div>
      <StagePlayback
        timeline={props.timeline} steps={steps} current={step} playing={props.playing} speed={props.speed} times={clock.times}
        following={browse === undefined} onStep={next => props.onView({ step: next })} onPlay={props.onPlay} onSpeed={props.onSpeed}
        onFollow={following => props.onView({ browse: following ? undefined : camera, raw: false })}
      />
      <div className={styles.badge}>
        <AgentBadge
          mark={props.agentMark} toolCalls={now?.toolCalls ?? 0} kind={kinds.find(kind => kind !== undefined)}
          onOpen={() => props.onView({ side: side ?? 'trajectory' })}
        />
      </div>
    </div>
  );
}
