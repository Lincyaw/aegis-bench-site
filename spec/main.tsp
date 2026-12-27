import "@typespec/http";
import "@typespec/json-schema";
import "./atif.tsp";
import "./comparison.tsp";
import "./scoring.tsp";
import "./replay.tsp";
import "./trace.tsp";
import "./tables.tsp";
import "./console/session.tsp";
import "./console/results.tsp";
import "./console/tasks.tsp";
import "./console/construction.tsp";
import "./console/comparison.tsp";
import "./console/models.tsp";
import "./console/collections.tsp";
import "./console/analysis.tsp";
import "./console/releases.tsp";
import "./console/workspace.tsp";
import "./console/members.tsp";
import "./console/settings.tsp";
import "./console/reports.tsp";
import "./data.tsp";

using Http;

/**
 * The Aegis Bench API. The public site reads benchmarks, leaderboards, run records and models without signing in; the
 * console's operations, under /console, serve signed-in staff (see the AegisBench.Console namespace).
 */
@service(#{ title: "Aegis Bench API" })
@server("/api", "Served by the demo's mock server: in the browser's service worker, or locally with npm run mock")
namespace AegisBench;

/** The two halves of the lifecycle loop: development and operations. */
enum Half {
  dev,
  ops,
}

/** One of the eight lifecycle stages, "01" to "08". */
model StageRef {
  id: string;
  name: string;
  half: Half;

  /** Order along the loop, 1 to 8 */
  position: int32;
}

model Stage {
  ...StageRef;

  /** What the stage asks of an agent */
  summary: string;

  /** Benchmarks published at this stage; empty while the stage is under construction */
  benchmarks: BenchmarkIntroduction[];
}

enum MetricUnit {
  percent,
  ratio,
}

/** The currency a benchmark records what its runs cost in, as the bills it was paid by give it. */
enum Currency {
  USD,
  CNY,
}

/** An amount of money in its currency. */
model Cost {
  amount: float64;
  currency: Currency;
}

model Metric {
  name: string;
  unit: MetricUnit;
  higherIsBetter: boolean;
}

/** A colour as CSS writes it in hexadecimal, such as #D97757. */
@pattern("^#[0-9A-Fa-f]{6}$")
scalar HexColour extends string;

/** The company that makes a model, marked by its logo on its brand colour. */
model VendorRef {
  id: string;
  name: string;

  /** The brand colour the vendor's mark is drawn on */
  colour: HexColour;

  /** The site's path of the vendor's logo, a one-colour SVG drawn white on the colour; without one the mark shows the name's first letter */
  logo?: string;
}

model ModelRef {
  id: string;
  name: string;
  vendor: VendorRef;
}

model HarnessRef {
  id: string;
  name: string;
}

/** One model and harness combination ranked on one benchmark version. */
model LeaderboardEntry {
  rank: int32;
  /** The statistical measure for this entry when run counts vary, for example `avg@5`. */
  metricLabel?: string;
  `model`: ModelRef;
  harness: HarnessRef;

  /** In the benchmark's metric unit: a fraction for percent metrics */
  score: float64;

  runsPerTask: int32;

  /** The mean of the costs the combination's counted runs record; absent when none records one */
  avgCost?: Cost;

  /** Month of evaluation, "YYYY-MM" */
  evaluatedIn: string;
}

/** Per-run observations, also used for arithmetic means over counted runs. */
model ResourceSample {
  inputTokens: float64;
  outputTokens: float64;
  elapsedSeconds: float64;
  agentSeconds: float64;
  totalBytes: float64;
  requests: float64;
  accesses: float64;
  resourceCost: float64;
}

enum ResourceAxis {
  tokens,
  elapsedSeconds,
  totalBytes,
  requests,
  accesses,
  resourceCost,
  agentSeconds,
  inputTokens,
  outputTokens,
}

/** One published combination. Costs use exactly the runs counted in the leaderboard score. */
model ResourcePoint {
  ...PickProperties<LeaderboardEntry, "model" | "harness" | "score" | "metricLabel">;
  runs: int32;
  means: {
    ...ResourceSample;
    tokens: float64;
  };
  /** Axes for which no other point improves score or cost without worsening the other. */
  frontier: ResourceAxis[];
}

model BenchmarkRef {
  id: string;
  name: string;

  /** The name without the series prefix, such as "A" for "Bench A" */
  shortName: string;
}

model BenchmarkIntroduction {
  ...BenchmarkRef;
  summary: string;
}

model BenchmarkSummary {
  ...BenchmarkIntroduction;
  /** True when these entries are illustrative rather than measured results. */
  demo?: boolean;
  /** Present only when the benchmark declares a configurable board. */
  scorecard?: ScorecardOptions;
  version: string;
  stage: StageRef;
  taskCount: int32;
  combinationCount: int32;
  runsPerTask: int32;
  /** Distinct run counts, in ascending order, when the published entrants ran different numbers of times. */
  runsPerTaskVariants?: int32[];
  metric: Metric;
  updatedOn: plainDate;
  topThree: LeaderboardEntry[];
}

/** How a labelled value is set: running text, or code such as a repository path. */
enum ValueFormat {
  text,
  code,
}

model LabeledValue {
  label: string;
  value: string;

  /** Running text unless stated */
  format?: ValueFormat;
}

model TaskRef {
  id: string;
  title: string;
}

enum RunOutcome {
  passed,
  failed,

  /** Infrastructure or service failure; never counted as a model result */
  executionFailed,
}

/** Kinds of marks on a run's compact timeline. */
enum TimelineMark {
  action,
  change,
  submitPassed,
  submitFailed,
}

/** What each timeline mark means on this benchmark. */
model TimelineLegend {
  action: string;
  change: string;
  submitPassed: string;
  submitFailed: string;
}

/** One agent step of a run as its timeline marks it. The server decides each step's mark by the benchmark's rules. */
model TimelineStep {
  /** The trajectory step the mark stands for */
  stepId: int32;

  mark: TimelineMark;
}

model RecentRun {
  runId: string;
  `model`: ModelRef;
  harness: HarnessRef;
  attempt: int32;
  /** This attempt's score in the benchmark's metric, before aggregation */
  score: float64;
  task: TaskRef;
  outcome: RunOutcome;

  /** Result in the benchmark's own words, such as "检出 3/5" */
  resultLabel: string;

  stepCount: int32;
  durationMinutes?: int32;

  /** One entry per agent step, in step order */
  timeline: TimelineStep[];
}

/** One observation in the example that introduces a benchmark, independent of any run. */
model ChainObservation {
  system: string;
  symptom: string;
  time: string;
}

/**
 * The data of a benchmark's page. Its prose (setting, evaluation, versions, citation, questions) is editorial
 * content the site keeps in its own documents, not data the API serves.
 */
model BenchmarkDetail {
  ...BenchmarkSummary;
  /** This release includes task inputs and grading, without outputs or trajectories. */
  resultsOnly?: boolean;
  observationChain?: ChainObservation[];
  topFive: LeaderboardEntry[];
  resourceFrontier?: ResourcePoint[];
  timelineLegend: TimelineLegend;
}

enum LeaderboardView {
  combination,
  `model`,
  harness,
}

/** Counts for the selected task or combination, before filtering by outcome. */
model RunTally {
  runs: int32;
  counted: int32;
  passed: int32;
}

model TaskSummary {
  ...TaskRef;
  tally: RunTally;

  /** Share of the counted runs that passed; execution failures are not counted, and the rate is absent when no run counts */
  passRate?: float64;

  /** The task's Harbor directory on Hugging Face, when its files are kept there */
  huggingFaceUrl?: url;
}

/** No page of a list holds more than this, so no response carries a list that grows with the data; a run's whole trajectory, which is for export, and its trace, which is drawn whole, are the exceptions. */
const MAX_PAGE_SIZE = 50;

/** Which page of a list to return. */
model PageQuery<DefaultSize extends valueof int32> {
  // Query parameters are exploded, OpenAPI's default; the mock's validator reads a non-exploded one as a list.
  /** Position of the page's first item in the whole list */
  @query(#{ explode: true }) @minValue(0) offset?: int32 = 0;

  /** Items per page */
  @query(#{ explode: true }) @minValue(1) @maxValue(MAX_PAGE_SIZE) limit?: int32 = DefaultSize;
}

/** Keeps a list to the runs of one outcome. */
model OutcomeQuery {
  /** Lists only the runs with this outcome and leaves out what has none of them; pass rates stay over every run the other parameters keep */
  @query(#{ explode: true }) outcome?: RunOutcome;
}

/** One page of a list, and the length of the whole list. */
model Page<Item> {
  items: Item[];
  total: int32;
}

model TaskPage is Page<TaskSummary>;

enum TaskEntryKind {
  file,
  directory,
}

/** Why a public task lists an entry without publishing its content. */
enum WithheldReason {
  /** The reference solution under solution/ */
  solution,

  /** An answer the grading compares a submission with, such as the reference causal chain */
  referenceAnswer,
}

/** One entry of a task's Harbor directory. */
model TaskEntry {
  /** Path from the task's root, such as "tests/test.sh" */
  path: string;

  kind: TaskEntryKind;

  /** Bytes in a published file */
  size?: safeint;

  /** Present when the entry is listed but not published: a withheld file cannot be read, nor a withheld directory listed */
  withheld?: WithheldReason;

  tags: FileTag[];
}

model TaskEntryPage is Page<TaskEntry>;

/** Upper bound for a complete text file. Ordinary previews retain their 256 KiB limit. */
const MAX_FILE_TEXT_LENGTH = 2097152;

/**
 * A published file from the task directory, with its text, a binary download or a table preview.
 */
model TaskFile {
  path: string;

  /** Bytes in the whole file */
  size: safeint;

  /** The file's text or its initial preview. */
  @maxLength(MAX_FILE_TEXT_LENGTH)
  text?: string;

  /** Original bytes for a published binary file, encoded in base64. */
  binary?: bytes;

  /** Whether text holds only the start of the file */
  truncated: boolean;

  tags: FileTag[];

  /** Present when the file can be read as a table; its rows are read a page at a time */
  table?: TableShape;
}

model LeaderboardPage {
  ...Page<LeaderboardEntry>;
  /** Size of the chosen ranking before narrowing it to a model */
  ranked: int32;
  /** The requested public model, even when it has no entry in this ranking */
  scope?: ModelRef;
}

model RunRef {
  id: string;
  attempt: int32;
  outcome: RunOutcome;
  /** Inclusion decision, falling back to the recorded outcome for legacy runs */
  counted: boolean;
}

/** A model and the harness it ran in, evaluated together as one entrant. */
model Combination {
  `model`: ModelRef;
  harness: HarnessRef;
}

/** A combination's runs of one task, by attempt. */
model CombinationRuns {
  ...Combination;
  runs: RunRef[];
  tally: RunTally;

  /** Share of those runs that passed, counted as the task's pass rate is; absent when none counts */
  passRate?: float64;
}

/** A task's runs by combination; the task's pass rate is over the runs of the combinations listed. */
model TaskRuns {
  task: TaskSummary;
  runsPerTask: int32;

  /** In ranking order */
  combinations: CombinationRuns[];
}

/** One combination's runs of one task; the task's pass rate is over those runs. */
model CombinationTaskRuns {
  task: TaskSummary;
  runs: RunRef[];
}

model CombinationTaskPage is Page<CombinationTaskRuns>;

/** One approved resource. Only handlers can have billed requests and response bytes. */
model ResourceGrant {
  name: string;
  kind: "code" | "handler";
  grantCost: float64;
  step?: int32;
  answered?: int32;
  refused?: int32;
  failed?: int32;
  bytes?: safeint;
  accessCost?: float64;
}

/** Recorded tool calls and the benchmark's resource ledger. Costs are in benchmark units. */
model ResourceUsage {
  ...Console.RunUsage;
  totalBytes: safeint;
  totalCost: float64;
  grants: ResourceGrant[];
}

model RunMetrics {
  /** Steps in the run's trajectory */
  steps: int32;

  /** The duration, output tokens and cost are absent when the run's records do not say */
  durationMinutes?: int32;

  submissions: int32;
  outputTokens?: int32;
  cost?: Cost;
  resources?: ResourceUsage;
  /** Requests can fail before a grant appears in the resource ledger. */
  resourceRequests?: {
    calls: int32;
    failures?: int32;
  };
  /** The full trial and the agent phase, measured independently of queue and retry timestamps. */
  timing?: PickProperties<ResourceSample, "elapsedSeconds" | "agentSeconds">;
  endReason: RunEndReason;
}

enum RunEndReason {
  /** The agent submitted and the harness ended the run */
  submitted,

  /** The execution environment failed before the agent submitted */
  executionError,

  /** The harness ended the run when the agent had used its budget, such as its output tokens or its time */
  budgetExhausted,

  /** The runner stopped the attempt when the time limit elapsed. */
  timedOut,

  /** The agent stopped working before its budget ran out, and the harness asked it to go on as often as it allows */
  agentStopped,
}

model HarnessInfo {
  ...HarnessRef;
  version: string;
  toolDefinitionsUrl?: url;
}

/** Everything the model received; identical for every run of the task. */
model RunInput {
  /** The task text exactly as given to the agent */
  instruction: string;

  /** The JSON shape of the report the task asks for */
  reportSchema?: string;

  environment: LabeledValue[];
  harness: HarnessInfo;
}

model FileChange {
  path: string;
  additions: int32;
  deletions: int32;

  /** Unified diff lines, present for files shown expanded */
  patch?: string[];
}

model Artifact {
  name: string;
  url: url;
}

/** Views available for every outcome, when a benchmark overrides the outcome-based default. */
enum InitialRunTab {
  input,
  output,
  grading,
  trajectory,
}

/** The parts of a run's output tab; a benchmark's configuration lists the ones its runs show, in order. */
enum RunOutputBlock {
  performance,
  decisions,
  /** The files the last submission changed, with their diffs, and the patch to download */
  fileChanges,

  /** The agent's final reply */
  reply,
}

/** What the agent produced: its last submission, its final reply and the files the task asks for. */
model RunOutput {
  submission?: {
    attempt: int32;
    step: int32;
    files: FileChange[];
  };
  finalReply?: {
    step: int32;
    text: string;
  };
  artifacts: Artifact[];
  patchUrl?: url;
}

/**
 * The grading verdict of one submission. A trajectory carries it as `extra.submission` on the observation result
 * of the submit call, since ATIF leaves `extra` open.
 */
model SubmissionVerdict {
  passed: boolean;
  passedChecks: int32;
  totalChecks: int32;
}

enum CheckMethod {
  hiddenTest,
  script,
  modelReview,
}

model CheckCode {
  path: string;
  source: string;
}

model GradingCheck {
  id: string;
  title: string;
  method: CheckMethod;
  passed: boolean;

  /** Number of judge samples whose median decides a model-review check */
  samples?: int32;

  /** Published rubric text of a model-review check */
  rubric?: string;

  code?: CheckCode;

  /** What this run actually produced for the check */
  observed?: string;
}

model RunGrading {
  checks: GradingCheck[];
  passCount: int32;
  total: int32;
  codeUrl?: url;

  /** The submission on each traffic class of the task, for a benchmark whose tasks are graded by traffic */
  traffic?: TrafficGrading;
}

/** What a traffic class expects: to pass on every version (passToPass) or to fail before its fix and pass after (failToPass). */
enum TrafficKind {
  passToPass,
  failToPass,
}

enum TrafficCellResult {
  passed,
  failed,
  partial,
  notRun,
}

model TrafficResponse {
  /** The response as the record states it, such as "500 · KeyError: 'legs'" */
  text: string;

  passed: boolean;

  /** HTTP status, when the request record reports one explicitly. */
  @minValue(100) @maxValue(599) status?: int32;

  /** False when the grading records no response for this request. */
  recorded?: boolean;
}

/** Responses grouped by what they have in common, such as one exception, with how many inputs gave each. */
model FailureSignature {
  text: string;
  count: int32;
}

/** A traffic class on one version: the overall result and how many of its inputs failed. */
model TrafficOutcome {
  result: TrafficCellResult;
  failed: int32;
  total: int32;
}

/** One input of a traffic class, with the reference fix's response and the submission's. */
model GradedTrafficInput {
  request: string;
  fix: TrafficResponse;
  submission: TrafficResponse;

  /** The request parameters as recorded by the runner. */
  parameters?: string;

  /** Calls recorded for this exact input on the submission, in recorded order. */
  calls?: TrafficCall[];
}

model TrafficCall {
  /** Unique within this request's calls. */
  spanId: string;
  parentId?: string;
  name: string;
  service?: string;
  status?: SpanStatus;
  source?: TrafficSource;
}

model TrafficSource {
  /** Path and lines in the source version that actually ran this call. */
  path: string;
  lines: LineRange;
  excerpt?: TrafficSourceExcerpt;
}

model TrafficSourceExcerpt {
  @minValue(1) start: int32;
  text: string;
}

/** A group of request results that survived in an archived grading summary. */
model TrafficRequestGroup {
  id: string;
  name: string;
  inputCount?: int32;
  passed?: boolean;
  inputs: GradedTrafficInput[];
}

/**
 * A traffic class of the task, graded on the submission. A class passes only when every input passes: a fail-to-pass
 * class the submission left unfixed, or a pass-to-pass class it broke, fails.
 */
model GradedTrafficClass {
  id: string;

  /** The code of the defect block the class aims at, such as "D1"; absent for pass-to-pass traffic */
  code?: string;

  name: string;
  kind: TrafficKind;

  /** Symptom traffic, the part the agent sees in the task */
  visibleToAgent: boolean;

  inputCount: int32;
  fix: TrafficOutcome;
  submission: TrafficOutcome;
  passed: boolean;
  signatures: FailureSignature[];

  /** The inputs the submission failed, or a sample when it failed none */
  inputs: GradedTrafficInput[];
}

model TrafficGrading {
  /** The submission graded, by its attempt number */
  attempt: int32;

  classes: GradedTrafficClass[];
  passCount: int32;
  total: int32;
  inputCount: int32;
}

/** The parts of a run's grading tab; a benchmark's configuration lists the ones its runs show, in order. */
enum GradingBlock {
  /** The grading's checks, each with its verdict */
  checks,

  /** The submission on each traffic class of the task */
  traffic,
}

model FailedCheck {
  id: string;
  title: string;
  detail: string;
}

/**
 * Why a failed run failed, by its human review: it broke a requirement the task states or that common sense implies
 * (modelError), the grading's verdict disagrees with the answer and the reference (gradingError), or the requirement it
 * broke is neither stated nor derivable from the task (constructionProblem). The console shows it; the public site
 * shows the review's conclusion only.
 */
enum FailureClass {
  modelError,
  gradingError,
  constructionProblem,
}

/** Conclusion of a human review; present only for reviewed runs. */
model ReviewConclusion {
  text: string;
  reviewedOn: plainDate;

  /** Trajectory step ids the conclusion relies on */
  evidenceSteps: int32[];
}

model RunFailure {
  failedChecks: FailedCheck[];
  review?: ReviewConclusion;
}

model RunDetail {
  id: string;
  /** The public release has no model output or trajectory. */
  resultsOnly?: boolean;
  /** A separate record of failed requests, consequences and deployment failures is available. */
  publicEvidence?: boolean;
  /** Open the input's source file alongside the current run. */
  previewTaskFiles?: boolean;
  initialTab?: InitialRunTab;
  performance?: Performance;
  decisions?: Decision[];
  benchmark: BenchmarkRef;
  task: TaskRef;
  `model`: ModelRef;
  harness: HarnessRef;
  attempt: int32;
  attemptCount: int32;
  outcome: RunOutcome;
  counted: boolean;
  /** The run index predates explicit inclusion decisions */
  inferredCount: boolean;
  metrics: RunMetrics;
  input: RunInput;
  output: RunOutput;

  /** The parts of the output tab the run's benchmark shows, in order */
  outputBlocks: RunOutputBlock[];
  grading: RunGrading;

  /** The parts of the grading tab the run's benchmark shows, in order */
  gradingBlocks: GradingBlock[];

  /** One entry per agent step of the run's trajectory, in step order */
  timeline: TimelineStep[];

  /** Present when the run failed; absent for passed runs and execution failures */
  failure?: RunFailure;

  /** The run's directory on Hugging Face, when its record and trajectory are kept there */
  huggingFaceUrl?: url;
}

/** A run's trajectory read a page of steps at a time: the trajectory's own fields, and one page of its steps in step order. */
model TrajectoryPage {
  ...OmitProperties<ATIF.Trajectory, "steps">;
  ...Page<ATIF.Step>;
}

model BenchmarkStanding {
  benchmark: BenchmarkRef;
  stage: StageRef;
  metric: Metric;
  bestHarness: HarnessRef;
  rank: int32;
  entrants: int32;
  score: float64;
}

model HarnessScore {
  harness: HarnessRef;
  metricLabel?: string;
  score: float64;
}

model HarnessComparison {
  benchmark: BenchmarkRef;
  half: Half;
  metric: Metric;
  scores: HarnessScore[];
}

model ModelProfile {
  `model`: ModelRef;

  /** A record of the model, in the reader's language */
  summary: string;

  /** When the benchmarks that publish one of the model's combinations were last updated, the latest of them */
  lastEvaluatedOn: plainDate;
  harnessCount: int32;
  standings: BenchmarkStanding[];
  harnessComparison: HarnessComparison[];
}

/** The languages the API serves; the site offers exactly these. */
enum Locale {
  zhCN: "zh-CN",
  en: "en",
}

/**
 * The reader's languages, in standard HTTP negotiation form such as "en-US,en;q=0.9". The server answers in the best
 * match among the locales it serves, zh-CN when none matches. Display names, summaries and labels come back in it;
 * evaluation records (task texts, trajectories, check titles, review conclusions) stay in the language they were made in.
 */
model LanguageHeader {
  @header("Accept-Language") language?: string;
}

/** A response written in one of the API's locales, which Content-Language names. */
model Localized<T> {
  @header("Content-Language") language: Locale;
  @body body: T;
}

@error
model NotFoundError {
  @statusCode _: 404;
  message: string;
}

/** The entry exists but is not published. */
@error
model WithheldError {
  @statusCode _: 403;
  message: string;
  reason: WithheldReason;
}

/**
 * The records the operation needs are kept on Hugging Face and could not be read from it, as when the reader's network
 * does not reach Hugging Face. The reader can still open them there.
 */
@error
model HuggingFaceUnreachableError {
  @statusCode _: 502;
  message: string;

  /** The page on Hugging Face that holds the records */
  huggingFaceUrl: url;
}

/** What the site says about the people behind it; the console's settings decide it. */
model SiteInfo {
  contactEmail: Console.EmailAddress;
}

@route("/site")
interface Site {
  @get read(): SiteInfo;
}

@route("/stages")
interface Stages {
  @get list(...LanguageHeader): Localized<Stage[]>;
}

@route("/benchmarks")
interface Benchmarks {
  @get list(...LanguageHeader): Localized<BenchmarkSummary[]>;

  @get
  @route("/{benchmarkId}")
  read(@path benchmarkId: string, ...LanguageHeader): Localized<BenchmarkDetail> | NotFoundError;

  /** The runs the benchmark's page shows as examples, in the order shown; read apart from the page, since their records may be kept on Hugging Face */
  @get
  @route("/{benchmarkId}/recent-runs")
  recentRuns(@path benchmarkId: string, ...LanguageHeader): Localized<RecentRun[]> | NotFoundError | HuggingFaceUnreachableError;

  /** The ranking a page at a time, best first */
  @get
  @route("/{benchmarkId}/leaderboard")
  leaderboard(
    @path benchmarkId: string,
    @query(#{ explode: true }) view?: LeaderboardView = LeaderboardView.combination,
    /** Keep only this model after ranking and before pagination, preserving the original ranks */
    @query(#{ explode: true }) `model`?: string,
    ...PageQuery<20>,
    ...LanguageHeader,
  ): Localized<LeaderboardPage> | NotFoundError;

  /** Complete published metrics for linked charts and export, in the selected task group. */
  @get
  @route("/{benchmarkId}/scorecard")
  scorecard(
    @path benchmarkId: string,
    @query(#{ explode: true }) view?: LeaderboardView = LeaderboardView.combination,
    @query(#{ explode: true }) `model`?: string,
    @query(#{ explode: true }) group?: string,
    ...LanguageHeader,
  ): Localized<Scorecard> | NotFoundError;

  /** Every combination the current release publishes on the benchmark, in ranking order, for choosing one */
  @get
  @route("/{benchmarkId}/combinations")
  combinations(@path benchmarkId: string, ...LanguageHeader): Localized<Combination[]> | NotFoundError;

  /**
   * A published combination's tasks, a page at a time in the benchmark's order: the tasks it ran, each with its runs and
   * its pass rate over those runs only
   */
  @get
  @route("/{benchmarkId}/combinations/{combination}/tasks")
  combinationTasks(
    @path benchmarkId: string,
    @query(#{ explode: true }) group?: string,

    /** A model and harness pair as "<model id>-<harness id>" */
    @path combination: string,

    /** Matches the task id or title */
    @query(#{ explode: true }) q?: string,

    ...OutcomeQuery,
    ...PageQuery<14>,
  ): CombinationTaskPage | NotFoundError;

  /**
   * Every task, each with its pass rate over the runs of the published combinations; a combination's own tasks are
   * listed under the combination. Tasks are records: their titles stay in the language the task was written in.
   */
  @get
  @route("/{benchmarkId}/tasks")
  tasks(
    @path benchmarkId: string,
    @query(#{ explode: true }) group?: string,

    /** Matches the task id or title */
    @query(#{ explode: true }) q?: string,

    ...OutcomeQuery,
    ...PageQuery<14>,
  ): TaskPage | NotFoundError;

  @get
  @route("/{benchmarkId}/tasks/{taskId}")
  task(@path benchmarkId: string, @path taskId: string): TaskSummary | NotFoundError;

  /**
   * One directory of the task's Harbor directory, a page of entries at a time, directories first. Every public task
   * publishes its directory except the reference solution and reference answers, which are listed as withheld.
   */
  @get
  @route("/{benchmarkId}/tasks/{taskId}/files")
  taskEntries(
    @path benchmarkId: string,
    @path taskId: string,

    /** Path of the directory from the task's root; the root itself when empty */
    @query(#{ explode: true }) dir?: string = "",

    ...PageQuery<50>,
    ...LanguageHeader,
  ): Localized<TaskEntryPage> | NotFoundError | WithheldError;

  /** One file of the task's Harbor directory */
  @get
  @route("/{benchmarkId}/tasks/{taskId}/file")
  taskFile(
    @path benchmarkId: string,
    @path taskId: string,

    /** Path of the file from the task's root, such as "tests/test.sh" */
    @query(#{ explode: true }) path: string,

    ...LanguageHeader,
  ): Localized<TaskFile> | NotFoundError | WithheldError | HuggingFaceUnreachableError;

  /** A page of the rows of a task's file that can be read as a table, in the file's order */
  @get
  @route("/{benchmarkId}/tasks/{taskId}/rows")
  taskFileRows(
    @path benchmarkId: string,
    @path taskId: string,
    ...TableRowQuery,
    ...PageQuery<50>,
  ): TableRowPage | NotFoundError | WithheldError | HuggingFaceUnreachableError;

  /** The task's runs by published combination */
  @get
  @route("/{benchmarkId}/tasks/{taskId}/runs")
  taskRuns(
    @path benchmarkId: string,
    @path taskId: string,

    /**
     * A published model and harness pair as "<model id>-<harness id>": only its runs are listed, and the task's pass rate
     * is over them; every published combination's when absent
     */
    @query(#{ explode: true }) combination?: string,

    ...OutcomeQuery,
    ...LanguageHeader,
  ): Localized<TaskRuns> | NotFoundError;

  /** Runs of the task side by side, in the blocks the benchmark's configuration lists */
  @get
  @route("/{benchmarkId}/tasks/{taskId}/comparison")
  comparison(
    @path benchmarkId: string,
    @path taskId: string,

    /** The runs to compare */
    @query(#{ explode: true })
    runs: ComparedRunIds,

    ...LanguageHeader,
  ): Localized<PublicTaskComparison> | NotFoundError | HuggingFaceUnreachableError;
}

/** Runs of the combinations a benchmark's current release publishes; any other run, or none, is not found. */
@route("/runs")
interface Runs {
  @get
  @route("/{runId}")
  read(@path runId: string, ...LanguageHeader): Localized<RunDetail> | NotFoundError | HuggingFaceUnreachableError;

  /** The published record of this run's grading failures. */
  @get
  @route("/{runId}/grading-evidence")
  gradingEvidence(@path runId: string): Console.GradingEvidence | NotFoundError | HuggingFaceUnreachableError;

  /** The run's full trajectory in ATIF, for export; a record, so it stays in the language it was made in */
  @get
  @route("/{runId}/trajectory")
  trajectory(@path runId: string): ATIF.Trajectory | NotFoundError | HuggingFaceUnreachableError;

  /** The run's trajectory a page of steps at a time, for reading it without fetching it whole */
  @get
  @route("/{runId}/trajectory/steps")
  trajectorySteps(@path runId: string, ...PageQuery<25>): TrajectoryPage | NotFoundError | HuggingFaceUnreachableError;

  /** The run's trace, drawn whole on one clock */
  @get
  @route("/{runId}/trace")
  trace(@path runId: string): RunTrace | NotFoundError | HuggingFaceUnreachableError;
}

/** A model with a combination the current release of some benchmark publishes; any other model is not found. */
@route("/models")
interface Models {
  @get
  @route("/{modelId}")
  read(@path modelId: string, ...LanguageHeader): Localized<ModelProfile> | NotFoundError;
}
