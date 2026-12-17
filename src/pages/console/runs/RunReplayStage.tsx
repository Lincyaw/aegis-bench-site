import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Footprint, RunSignals, StageCall, StepTotal, TimelineStep, Trajectory, World, WorldLayer } from '../../../api/types';
import type { ReplayFrame } from '../../../components/replay/frame';
import { childrenOf } from '../../../components/replay/layout';
import { stepClockOf } from '../../../components/replay/panel';
import type { ReplaySpeed } from '../../../components/replay/playback';
import { AgentBadge } from '../../../components/stage/AgentBadge';
import { BrowsedNode } from '../../../components/stage/FileScenes';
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
import { callsAt, kindOfCall, nodesOfScene, planUpTo, terminalsUpTo, totalsAt } from '../../../components/stage/stage';
import { WorldBrowser, type BrowserRow } from '../../../components/stage/WorldBrowser';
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
  const picked = selection?.step === step ? selection.index : undefined;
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
  // The column shows one layer whole: its roots in the world's order, each directory's contents beneath it. A
  // directory counts the nodes inside it the run read or wrote by the step.
  const rows = useMemo((): BrowserRow[] => {
    if (!shownLayer) {
      return [];
    }
    const inLayer = frame.nodes.filter(node => node.layer === shownLayer.id);
    const ids = new Set(inLayer.map(node => node.id));
    const touches = footprint.touches.filter(touch => touch.step <= step);
    const touched = new Map<string, Set<string>>();
    for (const touch of touches) {
      const parts = touch.node.split('/');
      for (let depth = 1; depth < parts.length; depth += 1) {
        const held = parts.slice(0, depth).join('/');
        touched.set(held, (touched.get(held) ?? new Set()).add(touch.node));
      }
    }
    const children = childrenOf(inLayer);
    const flat: BrowserRow[] = [];
    const walk = (node: (typeof inLayer)[number], depth: number) => {
      const held = children.get(node.id) ?? [];
      flat.push({ node, depth, children: held.length, touched: touched.get(node.id)?.size ?? 0 });
      for (const child of held) {
        walk(child, depth + 1);
      }
    };
    for (const root of inLayer.filter(node => node.parent === undefined || !ids.has(node.parent))) {
      walk(root, 0);
    }
    return flat;
  }, [shownLayer, frame.nodes, footprint.touches, step]);
  const terminals = useMemo(() => terminalsUpTo(footprint, step), [footprint, step]);
  const currentCalls = useMemo(() => new Set(calls.map(call => call.toolCallId)), [calls]);
  const { now, before } = totalsAt(totals, step);
  const plan = planUpTo(footprint, step);
  const browsed = browse === undefined ? undefined : frame.nodes.find(node => node.id === browse);
  const onBrowse = (node: string) => props.onView({ browse: node, raw: false });
  const ticks = useMemo(() => [...clock.times.values()], [clock]);
  const kinds = calls.map(call => kindOfCall(call, footprint.touches));
  const drawn = calls.filter(isDrawn);
  // The scene the stage shows: the one the reader picked among several, else the step's only one.
  const shown = drawn[picked ?? 0];
  // The camera follows the node of the scene the reader is looking at, else the last node the run named, and waits where
  // the reader went when they browsed to a node of their own.
  const camera = browse ?? (shown ? nodesOfScene(shown.scene)[0] : (footprint.calls ?? []).filter(call => call.step <= step).flatMap(call => nodesOfScene(call.scene)).at(-1));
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
  const message = textOf(entry?.message);
  return (
    <div className={styles.stage}>
      <div className={styles.hud}><StageHud now={now} before={before} layers={layers} /></div>
      <div className={styles.body}>
        <WorldBrowser
          layers={layers} layer={shownLayer?.id ?? ''} rows={rows} frame={frame} current={camera}
          onLayer={value => props.onView({ layer: value })} onBrowse={onBrowse}
        />
        <section className={styles.main} aria-label={t('console.replay.stage.scene')}>
          <StageTabs
            calls={drawn} kinds={drawn.map(call => kinds[calls.indexOf(call)])} current={browsed ? -1 : picked ?? 0}
            onSelect={index => { setSelection({ step, index }); props.onView({ browse: undefined, raw: false }); }}
            raw={raw} onRaw={value => props.onView({ raw: value })} terminal={props.terminal} onTerminal={() => props.onTerminal(!props.terminal)}
          />
          <div className={styles.scenes} key={browsed?.id ?? step}>
            {!raw && browsed
              ? <BrowsedNode node={browsed} nodes={frame.nodes} />
              : !raw && panes.length > 0
                ? <StagePanes panes={panes} current={picked} />
                : entry && <div className={styles.recorded}><AtifFields record={entry} agent={trajectory.agent.name} /></div>}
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
