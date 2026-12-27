import "@typespec/json-schema";

using TypeSpec.JsonSchema;
using AegisBench;
using AegisBench.Console;

/**
 * The files of the data directory the mock server reads, and of a benchmark's directory kept on Hugging Face. Each
 * model ending in File is the format of one kind of file; the others are its parts. Text shown to readers carries a
 * string for each locale; records keep the language they were made in.
 *
 * The layout, relative to the data directory:
 *
 *   catalog.json                              Catalog
 *   members.json                              MemberListFile
 *   settings.json                             SettingsFile
 *   reports.json                              ReportDraftListFile
 *   benchmarks/<benchmark>/benchmark.json     BenchmarkFile
 *   benchmarks/<benchmark>/construction.json  ConstructionMonitorFile, for a recorded construction monitor
 *   benchmarks/<benchmark>/tasks.json         TaskListFile
 *   benchmarks/<benchmark>/tasks/<task>/…     the task's Harbor directory, files as they are
 *   benchmarks/<benchmark>/tables/<task>/…    Parquet copies of task files the site reads as tables, at the files' paths
 *   benchmarks/<benchmark>/runs.json          RunIndexFile
 *   benchmarks/<benchmark>/runs/<run>/run.json         RunFile
 *   benchmarks/<benchmark>/runs/<run>/trajectory.json  TrajectoryFile
 *   benchmarks/<benchmark>/runs/<run>/grading-evidence.json  GradingEvidenceFile when publicEvidence is enabled
 *   benchmarks/<benchmark>/runs/<run>/annotations.json AnnotationListFile, for a benchmark that declares annotation categories
 *   benchmarks/<benchmark>/runs/<run>/footprint.json   FootprintFile, for a benchmark that declares world layers
 *   benchmarks/<benchmark>/runs/<run>/signals.json     SignalsFile, for a benchmark whose replay panel shows metrics, logs or traces
 *   benchmarks/<benchmark>/worlds/<task>.json WorldFile, for a benchmark that declares world layers
 *   benchmarks/<benchmark>/hunts.json         HuntListFile
 *   benchmarks/<benchmark>/releases.json      ReleaseListFile
 *
 * A benchmark that keeps its runs/, tasks/ and tables/ on Hugging Face lays them out the same way under the directory its
 * benchmark.json names; the task files the public site withholds stay in the data directory.
 */
@jsonSchema
namespace AegisBench.Data;

/** catalog.json: the lifecycle stages, every vendor, model and harness, and the benchmarks in the order the site lists them. */
model Catalog {
  stages: StageRecord[];
  vendors: VendorRecord[];
  models: ModelRecord[];
  harnesses: HarnessRecord[];

  /** The directories under benchmarks/ */
  benchmarks: string[];
}

model StageRecord {
  /** "01" to "08" */
  id: string;

  half: Half;

  /** Order along the loop, 1 to 8 */
  position: int32;

  name: TextByLocale;
  summary: TextByLocale;
}

model VendorRecord {
  ...OmitProperties<VendorRef, "name">;
  name: TextByLocale;
}

model ModelRecord {
  id: string;
  name: TextByLocale;

  /** The vendor's id, as catalog.json lists it */
  vendorId: string;

  summary: TextByLocale;
}

model HarnessRecord {
  id: string;
  name: TextByLocale;
}

/** benchmarks/<benchmark>/benchmark.json: what the benchmark is and how its runs are read. */
model BenchmarkFile {
  /** The benchmark's directory name */
  id: string;

  /** Set only for demonstration records whose models and results are placeholders. */
  demo?: boolean;

  name: string;

  /** The name without the series prefix, such as "A" for "Bench A" */
  shortName: string;

  version: string;

  /** The lifecycle stage, as catalog.json lists it */
  stageId: string;

  summary: TextByLocale;

  /** The day the results were last published */
  updatedOn: plainDate;

  /** The month the runs were evaluated in, "YYYY-MM" */
  @pattern("^[0-9]{4}-[0-9]{2}$")
  evaluatedIn: string;

  /** How many times every combination runs each task */
  @minValue(1)
  runsPerTask: int32;

  /** The currency every run's cost in runs.json is in */
  costCurrency: Currency;

  metric: MetricRecord;
  /** The score is the mean of binary pass outcomes, with the sample count shown per entrant. */
  binaryPassRate?: boolean;
  /** Omission preserves the arithmetic mean of counted run scores. */
  scoring?: ScoringConfig;
  timelineLegend: TimelineLegendRecord;

  /** The tools whose calls the timeline marks as the benchmark's key action */
  changeTools: string[];

  /** The tool that requests a resource and the argument that identifies it in the trajectory. */
  resourceRequest?: {
    tool: string;
    nameArgument: string;
  };

  /** How grading decides that a run passed */
  passRule: string;

  /** Which blocks each configurable page shows for the benchmark, in order */
  blocks: BenchmarkBlocks;

  /** The labels annotators give the benchmark's trajectory steps; when present, every run has annotations.json */
  annotationCategories?: AnnotationCategoryRecord[];

  /**
   * The layers of the benchmark's worlds, in the order a replay stacks them; when present, every task not marked
   * withoutWorld has a world and each of its runs a footprint, and the blocks name the replay's panel. A benchmark may
   * declare any layers its worlds have, such as only modules and code for a coding task; every run with a footprint also
   * keeps signals when the panel shows metrics, logs or traces.
   */
  @minItems(1)
  worldLayers?: WorldLayerRecord[];

  /** The kinds of tag the benchmark's tasks put on their files */
  fileTagKinds?: FileTagKindRecord[];

  /** The views the benchmark's tables are read in besides the plain table, each for the files its pattern matches */
  fileViews?: FileViewRecord[];

  /** Where the benchmark keeps its runs/, tasks/ and tables/ when they are not in the data directory */
  huggingFace?: HuggingFaceDirectory;
}

model FileTagKindRecord {
  id: string;
  name: TextByLocale;
  tone: FileTagTone;
}

model FileViewRecord {
  /** A glob over paths from a task's root, such as "**\/telemetry/otel_logs.native" */
  pattern: string;

  view: TableView;
}

/** The pages whose parts differ by benchmark, each with the blocks it is made of for this benchmark. */
model BenchmarkBlocks {
  /** Only task inputs and grades are published. Output and trajectory files stay private. */
  resultsOnly?: boolean;
  /** Publish each run's recorded grading evidence from its own grading-evidence.json file. */
  publicEvidence?: boolean;
  /** Offer an in-place file browser in the public run input. */
  previewTaskFiles?: boolean;

  /** Show the recorded construction board in the console. */
  constructionMonitor?: boolean;

  /** Optional default detail view, independent of whether the attempt passed. */
  initialRunTab?: InitialRunTab;

  /** The view opened by the replay action on a run. Defaults to the footprint. */
  initialReplayView?: ReplayViewMode;

  @minItems(1)
  leaderboard?: LeaderboardBlock[];

  /** An ordered, read-only example for a benchmark asking for a propagation chain */
  @minItems(1)
  observationChain?: {
    system: TextByLocale;
    symptom: TextByLocale;
    time: string;
  }[];

  /** The comparison of a task's runs, on the console's task page and the public run records alike */
  @minItems(1)
  @uniqueItems
  comparison: ComparisonBlock[];

  /** The parts of a run's output tab. Empty for a release that publishes results only. */
  @uniqueItems
  runOutput: RunOutputBlock[];

  /** The grading tab of a run; a benchmark that leaves it out shows the checks */
  @minItems(1)
  @uniqueItems
  grading?: GradingBlock[];

  /** A node's side panel in a run's replay; a benchmark that declares world layers lists it */
  @minItems(1)
  @uniqueItems
  replayPanel?: ReplayPanelBlock[];
}

model WorldLayerRecord {
  ...OmitProperties<WorldLayer, "name" | "statuses">;
  name: TextByLocale;
  statuses?: StatusWordsRecord;
}

model StatusWordsRecord {
  healthy?: TextByLocale;
  degraded?: TextByLocale;
  down?: TextByLocale;
}

model AnnotationCategoryRecord {
  /** Unique among the benchmark's categories */
  id: string;

  name: TextByLocale;

  /** What a step with the label is */
  description: TextByLocale;

  severity: AnnotationSeverity;
}

model MetricRecord {
  name: TextByLocale;
  unit: MetricUnit;
  higherIsBetter: boolean;
}

/** What each mark of a run's timeline means for the benchmark. */
model TimelineLegendRecord {
  action: TextByLocale;
  change: TextByLocale;
  submitPassed: TextByLocale;
  submitFailed: TextByLocale;
}

/** A directory of a public dataset repository on Hugging Face, at one commit. */
model HuggingFaceDirectory {
  /** The dataset repository, "<owner>/<name>" */
  @pattern("^[^/]+/[^/]+$")
  repo: string;

  /** The commit the files are read at */
  @pattern("^[0-9a-f]{40}$")
  revision: string;

  /** The directory within the repository that holds runs/ and tasks/ */
  directory: string;
}

/** benchmarks/<benchmark>/tasks.json: every public task of the benchmark. */
model TaskListFile is TaskRecord[];

model TaskRecord {
  /** Stable grouping ids, independent of the task title and its language. */
  dimensions?: Record<string>;

  /** The task's directory name under tasks/ */
  id: string;

  title: string;

  /** Labels the task's authors gave it, for choosing tasks to compare models on */
  tags: string[];

  /** The task's current version */
  version: string;

  /** The task text exactly as the agent receives it */
  instruction: string;

  /** The JSON shape of the report the task asks for */
  reportSchema?: string;

  environment: LabeledValue[];

  /** The tools the harness offers the agent on this task */
  tools: string[];

  checks: CheckRecord[];

  /** How the verifier runs */
  verifier: LabeledValue[];

  /** The construction record, when the authoring pipeline has supplied one. */
  construction?: ConstructionRecord | ArchivedConstructionRecord;

  /** Every file of the task's Harbor directory */
  files: TaskFileRecord[];

  /** The tags the task puts on its files, of the kinds benchmark.json declares */
  fileTags?: FileTagRecord[];

  /** Recorded versions, newest first. The first is the current version. */
  revisions: RevisionRecord[];

  /** Total number of versions when a separate source supplies the rest of the history. */
  @minValue(0)
  revisionCount?: int32;

  validations: ValidationRun[];

  /**
   * Whether the task has no world although its benchmark declares world layers, such as a task whose runs leave nothing
   * the layers can show; its runs have no footprint and no replay
   */
  withoutWorld?: boolean;
}

/** A check of the task's grading, with a path when its code or rubric is present in the task's directory. */
model CheckRecord {
  ...OmitProperties<GradingCheck, "passed" | "code" | "observed">;
  path?: string;
}

model TaskFileRecord {
  /** The path within the task's directory */
  path: string;

  /** Bytes in the file */
  size: safeint;

  /** Supply the complete text or a binary download in place of the standard text preview. */
  content?: "fullText" | "binary";

  /** Why the public site withholds the file, if it does */
  withheld?: WithheldReason;

  /**
   * Where the site reads the file as a table: a Parquet file in the benchmark's directory, which for a Parquet file of
   * the task is the file itself under tasks/<task>/, and for a file in another format its copy under tables/<task>/
   */
  table?: string;
}

/** A tag on the files and directories its paths name, and on everything a named directory holds. */
model FileTagRecord {
  /** A kind benchmark.json declares */
  kind: string;

  label: string;
  about: string;

  /** Paths from the task's root */
  @minItems(1)
  paths: string[];
}

/** A version of the task; the runs that answered it are counted from runs.json. */
model RevisionRecord {
  ...OmitProperties<TaskRevision, "current" | "runs" | "counted">;

  /** The registered parent, including its task identity for a derivation. Older, linear histories store the preceding version in order. */
  parent?: TaskVersionRef;

  /** The short title shown beside the version identity. */
  title?: string;

  /** Paths in the recorded unified diff, stored at tasks/<task>/revisions/revision-<version>.patch. */
  changedFiles?: string[];

  /** The eligible runs for a grading revision. Missing after means the new verdict has not been recorded. */
  regrades?: RegradeRecord[];
}

model RegradeRecord {
  ...OmitProperties<RevisionRunChange, "after">;
  after?: RunOutcome;
}

/** benchmarks/<benchmark>/runs.json: every run of the benchmark with what lists and totals read of it. */
model RunIndexFile is RunFact[];

model RunFact {
  /** Indexed observations for resource comparisons without fetching every trajectory. */
  resourceSample?: ResourceSample;

  /** Additional per-run observations. Missing values are absent, never imputed. */
  measurements?: Record<float64>;

  /** Final ranks of the evaluated participant and its opponents. */
  placement?: Placement;

  /** Final output token counts of the evaluated participant's calls, in order. */
  callOutputs?: uint32[];

  /** Whether the recorded amount was estimated. */
  costEstimated?: boolean;

  /** The run's directory name under runs/ */
  id: string;

  taskId: string;
  modelId: string;
  harnessId: string;

  @minValue(1)
  attempt: int32;

  outcome: RunOutcome;

  /** The evaluation's recorded inclusion decision. Absent in legacy indexes. */
  counted?: boolean;

  /** The run's result in the benchmark's metric, from 0 to 1 */
  @minValue(0)
  @maxValue(1)
  score: float64;

  steps: int32;

  /** What the run cost, in the benchmark's costCurrency; absent when the run's records do not say */
  cost?: float64;

  /** Absent when the run's records do not say */
  finishedAt?: utcDateTime;

  /** The task version the run answered */
  taskVersion: string;

  /** The evaluation batch the run belongs to */
  batch: string;

  /** The recorded identity of the full evaluation conditions for this run, including harness configuration, turn budget, judge and execution environment. */
  @minLength(1)
  comparisonKey?: string;

  /** The class a review gave a failed run; absent while the failure is unreviewed and for other outcomes */
  failureClass?: FailureClass;

  /** The checks the run failed */
  failedChecks: string[];
}

/** benchmarks/<benchmark>/construction.json: one observation, with details keyed by construction id. */
model ConstructionMonitorFile {
  board: ConstructionRunList;
  details: Record<ConstructionSnapshot>;
}

model ConstructionSnapshot {
  run: ConstructionLiveRun;
  output: ConstructionOutput[];
  /** Each attempt's events in increasing index order. */
  logs: Record<ConstructionLogSnapshot>;
}

model ConstructionLogSnapshot {
  events: ConstructionLogEvent[];
  submission?: ConstructionSubmission;
}

/** benchmarks/<benchmark>/runs/<run>/run.json: the rest of a run's record; runs.json holds its facts, trajectory.json its steps. */
model RunFile {
  /** Public actions and replay link only. */
  decisions?: Decision[];
  replayUrl?: url;

  /** Absent when the run's records do not say */
  startedAt?: utcDateTime;

  /** Who reviewed the run's failure */
  reviewer?: string;

  /** The run's result in the benchmark's own words, such as 检出 3/5 */
  resultLabel: TextByLocale;

  metrics: OmitProperties<RunMetrics, "steps" | "cost" | "resourceRequests" | "timing">;
  input: RunInputRecord;
  output: RunOutput;
  grading: RunGrading;

  /** Optional request samples and failure evidence for the console. */
  trafficSamples?: TrafficRequestGroup[];
  gradingEvidence?: GradingEvidence;

  /** Present when the run failed */
  failure?: RunFailure;
}

/** What the model received; the harness is named in runs.json, so only its version is here. */
model RunInputRecord {
  ...OmitProperties<RunInput, "harness">;
  harness: OmitProperties<HarnessInfo, "id" | "name">;
}

/**
 * benchmarks/<benchmark>/runs/<run>/trajectory.json: the run's trajectory in ATIF-v1.8. A step may carry the spans
 * it ran under `extra.spans`, which ATIF leaves open, each a StepSpan.
 */
model TrajectoryFile is ATIF.Trajectory;

/** The evidence attached to a published run's grading checks. */
model GradingEvidenceFile is GradingEvidence;

/**
 * A span a trajectory step records under `extra.spans`: something the step ran, such as a command or a call to a
 * tool, timed as the agent's harness records it. A span without a `parentId` sits directly in the step.
 */
model StepSpan {
  ...OmitProperties<TraceSpan, "stepId" | "attributes">;
  attributes?: Record<unknown>;
}

/** The `extra.spans` of one trajectory step. */
model StepSpanList is StepSpan[];

/** benchmarks/<benchmark>/runs/<run>/annotations.json: the labels annotators gave the run's steps, in step order. */
model AnnotationListFile is StepAnnotation[];

/**
 * benchmarks/<benchmark>/worlds/<task>.json: the task's world before any run acts on it. Every node lies in one of the
 * benchmark's layers, and its parent, when it has one, in the same layer.
 */
model WorldFile is World;

/**
 * benchmarks/<benchmark>/runs/<run>/footprint.json: what the run did to its task's world. Every touch and event names a
 * step of the trajectory, and a tool call of that step when it names one; every node it names is in the world at that
 * step.
 */
model FootprintFile is Footprint;

/**
 * benchmarks/<benchmark>/runs/<run>/signals.json: what the run's world reported while the run went on. Every entry
 * names a node the world has at some point of the run, and every view of a touch names series, entries and traces the
 * signals have.
 */
model SignalsFile is RunSignals;

/** benchmarks/<benchmark>/hunts.json: the hunts recorded over the benchmark's trajectories. */
model HuntListFile is HuntRecord[];

model HuntRecord {
  id: string;
  title: string;

  /** The question the hunt answers */
  need: string;

  rounds: int32;
  converged: boolean;
  recordedAt: utcDateTime;
  calibration: HuntCalibration;
  facets: FacetRecord[];

  /** Feature values supplied by this analysis, with their scores and contributions when available */
  features?: HuntFeature[];

  /** Every trajectory the hunt's probes marked or a reader read */
  trials: TrialRecord[];
}

model FacetRecord {
  id: string;
  name: string;
  edge?: FacetEdge;
  definition: string;
  excludes: string;
  probes: ProbeRecord[];
}

model ProbeRecord {
  name: string;
  kind: string;
}

model TrialRecord {
  runId: string;

  /** Whether a reader read the whole trajectory */
  read: boolean;

  markedFacets: string[];
  confirmedFacets: string[];
  marks: MarkRecord[];

  /** Why the reader's verdict is what it is, when the trajectory was read */
  why?: string;
}

/** A position a probe marked: the facet, the step of the trajectory and the probes that hit it. */
model MarkRecord {
  facetId: string;
  step: int32;
  probes: string[];
}

/** members.json: the members the demo's console opens with, administrators first; the console changes them in memory only. */
model MemberListFile is Member[];

/** settings.json: the settings the demo's console opens with. */
model SettingsFile is Settings;

/** reports.json: the report drafts the demo's console opens with, each naming runs that runs.json files list. */
model ReportDraftListFile is ReportDraftRecord[];

model ReportDraftRecord {
  id: string;
  slug: ReportSlug;
  sources: ReportSources;
  status: ReportStatus;
  author: AccountName;
  updatedAt: utcDateTime;

  /** Older files begin at revision one, with the author as the last editor */
  @minValue(1)
  revision?: int32;
  updatedBy?: AccountName;

  /** When the draft was last submitted; absent for one never submitted */
  submittedAt?: utcDateTime;

  /** Approvals required when the draft was last submitted */
  approvalsRequired: int32;

  checked: ReportCheck[];
  /** Before individual checks were recorded the shared list applied to both languages */
  selections?: ReportSelections;
  reviews: ReportReview[];
}

/** benchmarks/<benchmark>/releases.json: empty before the first publication, otherwise exactly one version is current. */
model ReleaseListFile is PublishedRelease[];

model PublishedRelease {
  @minValue(1)
  version: int32;

  /** A published release is current or was superseded; drafts live only in the console */
  status: ReleaseStatus.current | ReleaseStatus.superseded;

  note?: string;
  author: string;
  updatedAt: utcDateTime;

  /** The version this one published again */
  restoresVersion?: int32;

  content: ReleaseContent;
}
