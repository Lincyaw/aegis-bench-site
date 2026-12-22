namespace AegisBench;

enum ReplayViewMode {
  footprint,
  global,
  stage,
}

/**
 * A run replayed over the world it acted on. A task's world is a set of layers, such as its code, its services and
 * where they are deployed; every layer is a graph, and edges may cross layers. A run leaves a footprint on the world:
 * the nodes each step touched, and the events that changed the world. Both are prepared offline by a mapper the
 * benchmark chooses; the site only replays what they record.
 */

/** How a layer is drawn. The replay keeps one way of drawing per shape, so a new benchmark adds layers, not drawings. */
enum WorldLayerShape {
  /**
   * Nodes nested by parent as deep as the world goes, such as directories, files, classes and their methods; the
   * layer's other edges, such as calls between functions, are drawn between the nodes they join
   */
  tree,

  /** Nodes with directed edges, laid out from sources to sinks, such as module imports or service calls; a parent is a box round its children, such as a package round its modules */
  graph,

  /** Nodes drawn inside their parent's box, such as pods on hosts or test cases in their files */
  groups,
}

/** A layer of a benchmark's worlds: its name, how it is drawn, and what it calls its nodes' statuses. */
model WorldLayer {
  /** Unique among the benchmark's layers */
  id: string;

  name: string;
  shape: WorldLayerShape;

  /** The layer's own words for statuses, where the replay's would not fit, such as passed and failed for tests */
  statuses?: StatusWords;

  /**
   * Whether the footprint view draws the layer whole rather than only what the run touched, such as a reference the run
   * is read against
   */
  drawnWhole?: boolean;
}

/**
 * What a layer calls each status it gives its own word; a status it leaves out keeps the replay's word. A layer that
 * names healthy has its healthy nodes marked too, such as tests that all passed.
 */
model StatusWords {
  healthy?: string;
  degraded?: string;
  down?: string;
}

/** How healthy a node is, where the world records it; a replay marks healthy only in a layer that names it. */
enum NodeStatus {
  healthy,
  degraded,
  down,
}

/**
 * A node of the world. Its id names its kind and its place, such as file:config/payment.yaml, svc:payment or
 * pod:payment-7d9f4-x2k, so a mapper can name the node a tool call touched from the call's arguments alone.
 */
model WorldNode {
  /** Unique in the world */
  id: string;

  /** One of the benchmark's layers */
  layer: string;

  /** What the node is, such as dir, file, function, service, host or pod, in the world's own words */
  type: string;

  /** What a replay writes on the node */
  label: string;

  /** The node it sits in, in the same layer: a file's directory, a function's file, a pod's host */
  parent?: string;

  status?: NodeStatus;

  /** Everything else the world records about the node, shown as it is */
  attrs?: Record<unknown>;

  /** The file of the task's directory that holds the node's data, such as a table's dump; the replay links to it */
  taskFile?: string;

  /**
   * A file's text, or the text of a part of one, such as a function's in its file. A part's lines are numbered as they
   * stand in the nearest node above it whose text holds them.
   */
  content?: string;
}

/** A directed edge. One whose ends lie in different layers links the layers, such as a config file to its service. */
model WorldEdge {
  from: string;
  to: string;

  /** What the edge means, such as calls, configures or runs, in the world's own words */
  type: string;
}

/** A task's world before any run acts on it. */
model World {
  /** Each layer's in the order a replay draws them */
  nodes: WorldNode[];

  /** Within and across layers */
  edges: WorldEdge[];
}

/** How a step touched a node, which decides how a replay marks the node from that step on. */
enum TouchKind {
  /** The node appeared in the step's observation; the agent knows of it but has not looked at it */
  seen,

  /** The agent looked at the node, such as reading a file or querying a service's metrics */
  read,

  /** The agent changed the node, such as editing a file or restarting a service */
  write,
}

/** A node a step touched. */
model Touch {
  /** The step's step_id in the trajectory */
  step: int32;

  /** The tool call's tool_call_id in the step; absent when the step's message alone touched the node */
  toolCallId?: string;

  node: string;
  kind: TouchKind;

  /** The action in the mapper's words, such as edit, query or restart, shown as it is */
  verb: string;

  /** Full match condition, when the offline mapper kept it with the touch */
  condition?: string;

  /** What the touch let the agent see of the node, when the call returned part of the node's data */
  view?: TouchView;
}

/** Lines of a file, both counted from 1 and both included. */
model LineRange {
  @minValue(1) from: int32;
  @minValue(1) to: int32;
}

/**
 * What a touch let the agent see of a node: the window of time the call asked about, and the part of the node's data
 * it returned. A replay shows this beside the node's whole data, so a reader sees what the agent saw and what it missed.
 */
model TouchView {
  /** The window of time the call asked about */
  from?: utcDateTime;
  to?: utcDateTime;

  /** The node's metric series the call returned, by name */
  series?: string[];

  /** The log entries the call returned, by id */
  logs?: string[];

  /** The traces the call returned, by id */
  traces?: string[];

  /** A single excerpt or stack frame from older mappers. Omit when ranges is present. */
  lines?: LineRange;

  /** Verified lines returned by this call in the file at this step, ordered and disjoint.
   * Omit for a file-only touch. Gaps between excerpts were not observed. */
  @minItems(1) ranges?: LineRange[];
}

model AddNode {
  type: "addNode";
  node: WorldNode;
}

/** The node leaves the world with every edge that ends at it. */
model RemoveNode {
  type: "removeNode";
  node: string;
}

/** The node's status, or some of its attributes, change; the attributes named replace their old values, the rest stay. */
model SetNode {
  type: "setNode";
  node: string;
  status?: NodeStatus;
  attrs?: Record<unknown>;

  /** A file's or a part's new text, which replaces the old */
  content?: string;
}

model AddEdge {
  type: "addEdge";
  edge: WorldEdge;
}

model RemoveEdge {
  type: "removeEdge";
  edge: WorldEdge;
}

/** One change of the world. */
@discriminated(#{ envelope: "none", discriminatorPropertyName: "type" })
union WorldChange {
  addNode: AddNode,
  removeNode: RemoveNode,
  setNode: SetNode,
  addEdge: AddEdge,
  removeEdge: RemoveEdge,
}

/** A change of the world at a step: one the agent caused, or one the environment made on its own, placed by its time. */
model WorldEvent {
  /** The step after which the change holds */
  step: int32;

  /** The tool call that caused the change; absent when the environment changed on its own */
  toolCallId?: string;

  change: WorldChange;

  /** When the recorded change was observed, independently of its position in the trajectory. */
  observedAt?: utcDateTime;

  /** A content match identifies the step. A snapshot or delivery only locates the change in playback order. */
  alignment?: "content" | "snapshot" | "delivery";
}

/** What a run did to its task's world. */
model Footprint {
  /** Who drew the footprint from the trajectory, such as a mapper and its version */
  mappedBy: string;

  /** In step order */
  touches: Touch[];

  /** In step order; the changes of one step in the order they happened */
  events: WorldEvent[];

  /**
   * How the stage shows each tool call, in step order. The mapper decides it from the call; the replay never guesses it
   * from a call's name or arguments, and shows a call left out here as the trajectory records it.
   */
  calls?: StageCall[];

  /**
   * File revisions in event order, independent of how a call is displayed. A terminal call can also change files.
   * Older recordings omit this field. An empty list means no text changes could be established.
   */
  changesets?: StageChangeset[];
}

/** How the stage shows one tool call of the trajectory. */
model StageCall {
  /** The step's step_id in the trajectory */
  step: int32;

  /** The tool call's tool_call_id in the step */
  toolCallId: string;

  /** What the call was for, in the agent's own words where the call states them, such as a description among its arguments */
  intent?: string;

  scene: StageScene;
}

/** One ATIF invocation can report several commands. Keep its single call id and preserve result order. */
model TerminalScene {
  type: "terminal";
  ...TerminalCommand;

  /** Additional commands after the first, each with its own output and process metadata. */
  following?: TerminalCommand[];
}

/** One execution or continuation as observed at this step. Never copy future results into an earlier step. */
model TerminalCommand {

  /** The shell the command ran in; the commands of one session share a terminal, such as a server left running */
  session: string;

  command: string;

  /** The command's language for highlighting, such as shellscript or javascript */
  language?: string;

  /** Text returned at this step, with transport envelopes removed. Empty output can be a successful result. */
  output: string;

  /** Omitted for a returned result. Distinguish an ongoing execution from a missing observation. */
  status?: "pending" | "missing";
  exitCode?: int32;
  @minValue(0) durationSeconds?: float64;
}

/** A file the call read or wrote, shown as a file; what a write changed is the call's setNode of the file. */
model FileScene {
  type: "file";
  node: string;

  /** The lines the call returned, when it returned part of the file */
  lines?: LineRange;
}

/** Files one call read together, shown one after another. */
model FilesScene {
  type: "files";

  /** In the order the call returned them */
  reads: FileRead[];
}

model FileRead {
  node: string;
  lines?: LineRange;
}

/** A search a dedicated tool ran over the world's files, with what it found. */
model SearchScene {
  type: "search";
  pattern: string;

  /** The search's other arguments as the call gave them, such as the path it searched or a limit on what it returns */
  options: Record<string>;

  /** How many matches there were, whether or not the call returned them */
  @minValue(0) total: int32;

  /** In the order the tool listed them, those it did not return after those it did */
  hits: SearchHit[];
}

model SearchHit {
  node: string;
  @minValue(1) line: int32;

  /** The matching line as the tool printed it */
  text: string;

  /** Whether the call returned the match to the agent */
  returned: boolean;
}

/** Files one call changed together, such as a patch that edits, adds, deletes and renames files. */
model ChangesetScene {
  type: "changeset";

  /** In the order the call changed them */
  files: ChangesetFile[];
}

enum ChangesetChange {
  modified,
  added,
  deleted,
  renamed,
}

model ChangesetFile {
  /** The file as it is after the change; for a deleted file, the file that was deleted */
  node: string;

  change: ChangesetChange;

  /** The file a renamed file was before */
  from?: string;

  @minValue(0) added: int32;
  @minValue(0) removed: int32;
}

/** Text changes observed together. Omit the call id for a snapshot known only at step granularity. */
model StageChangeset {
  step: int32;
  toolCallId?: string;
  @minItems(1) files: RecordedFileChange[];
}

/** The old text is the node immediately before this event, the new text immediately after it. */
model RecordedFileChange extends ChangesetFile {
  /** Zero-based index in Footprint.events. A file written twice has two distinct revisions. */
  @minValue(0) eventIndex: int32;

  /** Ordered, non-overlapping replacements. Unchanged lines are implicit. */
  edits: LineEdit[];
}

/** One-based line cursors in the old and new text. A zero count denotes an insertion or deletion point. */
model LineEdit {
  @minValue(1) oldStart: int32;
  @minValue(1) newStart: int32;
  @minValue(0) removed: int32;
  @minValue(0) added: int32;
}

/** The agent's plan as a call set it: every item and how far it has got. */
model PlanScene {
  type: "plan";

  /** In the agent's order */
  items: PlanItem[];
}

enum PlanItemStatus {
  pending,
  inProgress,
  done,
}

model PlanItem {
  text: string;
  status: PlanItemStatus;
}

/** Agents a call handed work to, each running on its own. */
model SubagentScene {
  type: "subagent";
  agents: Subagent[];
}

model Subagent {
  /** Unique among the call's agents */
  id: string;

  /** What the agent was handed, in the words the call gave it */
  intent: string;

  /** How far the agent had got when the call returned */
  @minValue(0) steps: int32;

  @minValue(0) toolCalls: int32;

  /** What the agent handed back, as the call returned it */
  result?: string;
}

/** The kinds of what a world reports that a call can query. */
enum SignalKind {
  logs,
  metrics,
  traces,
}

/** What a node reported that the call queried; the window and what the call returned are the call's touch of the node. */
model SignalScene {
  type: "signals";
  kind: SignalKind;
  node: string;
}

/** A layer drawn as a graph around the nodes a call acted on, such as a service it restarted. */
model TopologyScene {
  type: "topology";

  /** A layer of shape graph or groups */
  layer: string;

  /** The nodes the call acted on */
  focus: string[];
}

/** A call shown as the trajectory records it: its arguments and what it returned. */
model RecordScene {
  type: "record";
}

@discriminated(#{ envelope: "none", discriminatorPropertyName: "type" })
union StageScene {
  terminal: TerminalScene,
  file: FileScene,
  files: FilesScene,
  search: SearchScene,
  changeset: ChangesetScene,
  plan: PlanScene,
  subagent: SubagentScene,
  signals: SignalScene,
  topology: TopologyScene,
  record: RecordScene,
}

/** How many of a layer's nodes are in each status at a step, among the nodes the world records a status for. */
model StatusTally {
  layer: string;
  @minValue(0) healthy: int32;
  @minValue(0) degraded: int32;
  @minValue(0) down: int32;
}

/**
 * What the run had spent by the end of a step, summed over the steps up to it, and how its world's layers stood then.
 * A total the trajectory records for no step up to it is absent.
 */
model StepTotal {
  /** The step's step_id */
  step: int32;

  /** The tool calls the agent had made */
  @minValue(0) toolCalls: int32;

  /** Prompt and completion tokens */
  tokens?: int32;

  costUsd?: float64;

  /** Since the trajectory's first timestamp */
  elapsedSeconds?: float64;

  /** Each layer that records statuses, in the replay's order */
  statuses: StatusTally[];
}

/**
 * A run's replay: the benchmark's layers, the task's world before the run, and the run's footprint on it. A replay
 * reads the run's trajectory and timeline from the run's own operations.
 */
model RunReplay {
  /** In the order a replay stacks them */
  layers: WorldLayer[];

  /** The blocks a node's panel is made of on this benchmark, in order */
  panel: ReplayPanelBlock[];

  world: World;
  footprint: Footprint;

  /** Empty when the benchmark's panel shows none of what a world reports, as for a world that is only code */
  signals: RunSignals;

  /** One for each step of the trajectory, in step order */
  totals: StepTotal[];
}

/**
 * The blocks a node's side panel is made of. Each shows the node's part of one kind of data, both as the agent saw it
 * at a step and whole, and shows nothing for a node that has none of it. A benchmark's configuration lists the blocks
 * it uses, in order.
 */
enum ReplayPanelBlock {
  /** The node's record as the world keeps it at the step */
  record,

  /** A file's text at the step, with the lines the agent saw */
  content,

  /** The node's metric series over the run, with the step's moment marked */
  metrics,

  /** The node's log entries, and for a file the entries whose stack runs through it */
  logs,

  /** The traces that pass through the node, span by span */
  traces,

  /** Every step that touched the node */
  touches,

  /** Every event that changed the node */
  events,

  /** The node's edges within and across layers, and the nodes it holds */
  edges,
}

/** How loud a log entry is. */
enum LogLevel {
  debug,
  info,
  warn,
  error,
}

/** A frame of a stack trace, innermost last. */
model StackFrame {
  function: string;
  file: string;
  line: int32;

  /** The node of the code layer the frame lies in, when the world holds the file */
  node?: string;
}

/** A log entry a node wrote. */
model LogEntry {
  /** Unique in the run's signals */
  id: string;

  at: utcDateTime;
  node: string;
  level: LogLevel;
  message: string;
  stack?: StackFrame[];
}

/** A metric a node reported at a fixed interval. */
model MetricSeries {
  node: string;

  /** Unique among the node's series, such as p99_latency */
  name: string;

  unit: string;

  /** When the first value was taken; each next one follows the interval after */
  start: utcDateTime;

  @minValue(1) intervalSeconds: int32;
  values: float64[];
}

enum SpanStatus {
  ok,
  error,
}

/** One operation of a trace on one node. */
model Span {
  traceId: string;

  /** Unique in its trace */
  spanId: string;

  /** The span that called this one; absent for the trace's root */
  parentId?: string;

  node: string;
  name: string;
  start: utcDateTime;
  end: utcDateTime;
  status: SpanStatus;
}

/**
 * What the run's world reported while the run went on: metrics, logs and traces, each from a node. Their times are the
 * same clock as the trajectory's steps, so a replay marks a step's moment on them.
 */
model RunSignals {
  series: MetricSeries[];
  logs: LogEntry[];
  spans: Span[];
}
