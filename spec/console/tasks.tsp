import "@typespec/http";
import "./session.tsp";
import "./runs.tsp";
import "./results.tsp";

using Http;

namespace AegisBench.Console;

/** How a task's counted runs fall: all passed (saturated), none passed (unsolved), or some of each (discriminating). */
enum TaskSpread {
  saturated,
  unsolved,
  discriminating,
}

/** A combination's attempts on this task. Only counted passes solve a task. */
model EntrantMark {
  ...Combination;
  runs: int32;
  counted: int32;
  passed: int32;
  solved: boolean;
}

model ConsoleTaskRow {
  ...TaskRef;

  /** Tags are records, in the language they were written in */
  tags: string[];

  /** The task's current version, a short content hash */
  version: string;

  result: ResultCounts;

  /** Absent while no run counts */
  spread?: TaskSpread;

  /** Every combination, in ranking order */
  entrants: EntrantMark[];
}

model TagCount {
  tag: string;
  tasks: int32;
}

/** A page of the matching tasks; the tag counts cover every task of the benchmark, whatever the filters. */
model ConsoleTaskPage is Page<ConsoleTaskRow> {
  tags: TagCount[];
}

enum TaskOrder {
  /** Lowest pass rate first; tasks without a counted run last */
  hardest,

  easiest,

  /** By task id */
  id,
}

/** One thing the task must achieve, as its grading checks it. */
model AcceptancePoint {
  /** The check that enforces it */
  checkId: string;

  requirement: string;
}

model TaskSizes {
  checks: int32;
  files: int32;
  revisions: int32;

  /** Files the public site withholds, the reference solution and answers; a task without any has no reference tab */
  references: int32;
}

model ConsoleTaskDetail {
  ...TaskRef;
  benchmark: BenchmarkRef;
  tags: string[];
  version: string;

  /** The task text exactly as the agent receives it, instruction.md */
  instruction: string;

  /** The JSON shape of the report the task asks for */
  reportSchema?: string;

  environment: LabeledValue[];

  /** The tools the harness offers the agent on this task */
  tools: string[];

  acceptance: AcceptancePoint[];

  /** What the runs of the combinations the request keeps to come to */
  result: ResultCounts;

  /** How those runs fall; absent while none counts */
  spread?: TaskSpread;

  /** The combinations the request keeps to, in ranking order */
  entrants: EntrantMark[];

  /** How many of those combinations passed the task at least once */
  solvedEntrants: int32;

  /** How much each of the task's other views holds */
  sizes: TaskSizes;

  /** The task's Harbor directory on Hugging Face, when its files are kept there */
  huggingFaceUrl?: url;
}

/** A check as the task defines it, with the file that holds its code or, for a model review, its rubric. */
model TaskCheck {
  id: string;
  title: string;
  method: CheckMethod;

  /** Number of judge samples whose median decides a model-review check */
  samples?: int32;

  code?: CheckCode;
}

model TaskGrading {
  /** How the checks decide the verdict, in words */
  passRule: string;

  checks: TaskCheck[];

  /** How the verifier runs: its entry script, time limit and environment */
  verifier: LabeledValue[];
}

/** A file the public site withholds, which the console shows whole. */
model ReferenceFile {
  reason: WithheldReason;
  file: TaskFile;
}

/** A combination's runs on a task and what they come to. */
model TaskEntrantRuns {
  ...Combination;

  /** By attempt */
  runs: RunRow[];

  result: ResultCounts;
}

/** The agents that check a task itself: the oracle answers with the reference solution, the no-op agent does nothing. */
enum ValidationAgent {
  oracle,
  nop,
}

/** A run that checks the task rather than a model; it never counts toward a model's result. */
model ValidationRun {
  agent: ValidationAgent;
  outcome: RunOutcome;

  /** Whether the outcome is the one the agent should get: the oracle passes, the no-op agent fails */
  expected: boolean;

  version: string;
  finishedAt: utcDateTime;
  evaluationId?: safeint;
  archiveId?: safeint;
}

model TaskResults {
  /** The combinations the request keeps to that ran the task, best pass rate first */
  entrants: TaskEntrantRuns[];

  validations: ValidationRun[];
}

/** How many of a combination's counted runs passed one check. */
model CheckPassCount {
  passed: int32;
  counted: int32;

  /** Absent when no run counts */
  passRate?: float64;
}

model CheckResultRow {
  id: string;
  title: string;
  method: CheckMethod;

  /** One count per combination, in the order of TaskCheckResults.entrants */
  byEntrant: CheckPassCount[];
}

/** Each check against each combination: which requirements the models miss. */
model TaskCheckResults {
  /** The combinations the request keeps to, in ranking order */
  entrants: Combination[];

  checks: CheckResultRow[];
}

/** How a version of a task came from the one before it; the first version was created. */
enum RevisionChange {
  created,

  /** The task's text, environment or checks changed; runs on earlier versions no longer count */
  edit,

  /** Only the grading changed; runs on earlier versions count once regraded */
  reviseGrading,

  /** A different task was registered from the parent version. */
  derive,
}

model TaskRevision {
  version: string;
  change: RevisionChange;

  /** What changed and why, as the author recorded it */
  note: string;

  /** Absent when the register did not record an author. */
  author?: string;
  registeredAt: utcDateTime;
  current: boolean;

  /** Runs that ran on this version */
  runs: int32;

  /** Of those, the runs the task's results count */
  counted: int32;
}

/** The task-scoped identity recorded by the version's source. */
model TaskVersionRef {
  taskId: string;
  version: string;
}

enum RevisionRelation {
  edit,
  reviseGrading,
  derive,
}

model TaskLineageVersion {
  ...TaskVersionRef;
  /** Supplied when the benchmark catalogue has this task. */
  task?: TaskRef;
  title?: string;
  current: boolean;
  parent?: TaskVersionRef;
  relation?: RevisionRelation;
}

model TaskLineage {
  /** Registered versions of the task, their ancestors and directly derived versions, parents first. */
  versions: TaskLineageVersion[];

  /** The benchmark's registered selection, or the newest registered version when the selection cannot be resolved. */
  defaultVersion?: TaskVersionRef;
}

/** One comparison population. Execution failures are excluded from the rate. */
model RevisionResult {
  ...CheckPassCount;
  executionFailed: int32;
  runs: int32;

  /** Condition keys actually recorded on independent counted runs. */
  conditions?: string[];
  missingConditions?: int32;
}

model RevisionRunChange {
  runId: string;
  before: RunOutcome;
  after: RunOutcome;
}

enum RevisionComparisonStatus {
  /** Both sets share the recorded evaluation conditions. */
  comparable,
  /** Both sets exist, with different recorded conditions. */
  differentConditions,
  /** Both sets exist, but their evaluation conditions are incompletely recorded. */
  unknownConditions,
  /** At least one side has no counted run. */
  insufficientRuns,
}

/** The model identity recorded for a revision's evaluation. */
model RevisionModelRef is PickProperties<ModelRef, "id" | "name">;

enum RevisionExclusion {
  preflight,
  validation,
  notRecorded: "not-recorded",
  wrongVersion: "wrong-version",
  executionFailed: "execution-failed",
  noStandard: "no-standard",
  missingCondition: "missing-condition",
  differentCondition: "different-condition",
}

model RevisionResultReason {
  reason: RevisionExclusion;
  field?: string;
  actual?: string | safeint | boolean;
  expected?: string | safeint | boolean;
}

enum RevisionFileChangeKind {
  added,
  removed,
  modified,
}

model RevisionFileChange {
  path: string;
  kind: RevisionFileChangeKind;
  beforeMode?: string;
  afterMode?: string;
  beforeTarget?: string;
  afterTarget?: string;
  contentChanged: boolean;
}

model UnpairedRegrade {
  runId: string;
  before: RunOutcome;
  after?: RunOutcome;
}

model RevisionComparisonRow {
  `model`: RevisionModelRef;
  harness: HarnessRef;
  before: RevisionResult;
  after: RevisionResult;
  status: RevisionComparisonStatus;

  /** After minus before as a fraction, absent unless both rates are comparable. */
  delta?: float64;

  /** Recorded regrades with changed outcomes on the same run. */
  changes: RevisionRunChange[];
  unchanged?: RevisionRunChange[];
  unpaired?: UnpairedRegrade[];
  beforeExclusions?: Record<int32>;
  afterExclusions?: Record<int32>;
  reasons?: RevisionResultReason[];
}

model RevisionPairCount {
  /** Same-run pairs with a counted result on both sides. */
  paired: int32;
  eligible: int32;
}

model TaskRevisionComparison {
  parent: TaskVersionRef;
  target: TaskVersionRef;
  relation: RevisionRelation;
  rows: RevisionComparisonRow[];

  /** What changed and why, as the author recorded it. */
  note?: string;

  /** Absent when the regrade roster has not been recorded. */
  regrade?: RevisionPairCount;

  /** Changed paths recorded for this transition. */
  files: string[];
  fileChanges?: RevisionFileChange[];
}

model TaskRevisionPatch {
  /** The unified text diff from the parent's recorded files to this version's. */
  patch: string;

  /** Changed paths whose contents cannot be represented in the bounded text diff. */
  omittedFiles?: string[];
}

/** One entry of a task's Harbor directory in the console: every file can be read, and the ones the public site withholds say why. */
model ConsoleTaskEntry {
  path: string;
  kind: TaskEntryKind;

  /** Bytes in a file */
  size?: safeint;

  /** Why the public site withholds the entry; absent for what it publishes */
  withheldFromPublic?: WithheldReason;

  tags: FileTag[];
}

model ConsoleTaskEntryPage is Page<ConsoleTaskEntry>;

@route("/console/benchmarks/{benchmarkId}/tasks")
@useAuth(SessionCookie)
interface ConsoleTasks {
  /** The benchmark's tasks a page at a time, with what their counted runs come to */
  @get list(
    @path benchmarkId: string,

    /** Matches the task id or title */
    @query(#{ explode: true }) q?: string = "",

    /** Only tasks carrying this tag; every task when empty */
    @query(#{ explode: true }) tag?: string = "",

    /** Only tasks whose runs fall this way */
    @query(#{ explode: true }) spread?: TaskSpread,

    @query(#{ explode: true }) order?: TaskOrder = TaskOrder.hardest,
    ...PageQuery<20>,
    ...LanguageHeader,
  ): Localized<ConsoleTaskPage> | SignInRequiredError | NotFoundError;

  /** The task, with what the runs of the combinations a scope keeps to come to; a scope that keeps to none of the benchmark's combinations is not found */
  @get
  @route("/{taskId}")
  read(@path benchmarkId: string, @path taskId: string, ...CombinationScopeQuery, ...LanguageHeader): Localized<ConsoleTaskDetail> | SignInRequiredError | NotFoundError;

  @get
  @route("/{taskId}/grading")
  grading(@path benchmarkId: string, @path taskId: string): TaskGrading | SignInRequiredError | NotFoundError | HuggingFaceUnreachableError;

  /** The reference solution and reference answers, which the public site withholds */
  @get
  @route("/{taskId}/reference")
  reference(@path benchmarkId: string, @path taskId: string, ...LanguageHeader): Localized<ReferenceFile[]> | SignInRequiredError | NotFoundError;

  /** The runs on the task of each combination a scope keeps to, and the runs that check the task itself */
  @get
  @route("/{taskId}/results")
  results(@path benchmarkId: string, @path taskId: string, ...CombinationScopeQuery, ...LanguageHeader): Localized<TaskResults> | SignInRequiredError | NotFoundError | DisplayUnavailableError;

  /** Each check against each combination a scope keeps to */
  @get
  @route("/{taskId}/check-results")
  checkResults(@path benchmarkId: string, @path taskId: string, ...CombinationScopeQuery, ...LanguageHeader): Localized<TaskCheckResults> | SignInRequiredError | NotFoundError;

  /** One directory of the task's Harbor directory, a page of entries at a time, directories first */
  @get
  @route("/{taskId}/files")
  entries(
    @path benchmarkId: string,
    @path taskId: string,

    /** Path of the directory from the task's root; the root itself when empty */
    @query(#{ explode: true }) dir?: string = "",

    ...PageQuery<50>,
    ...LanguageHeader,
  ): Localized<ConsoleTaskEntryPage> | SignInRequiredError | NotFoundError;

  @get
  @route("/{taskId}/file")
  file(
    @path benchmarkId: string,
    @path taskId: string,

    /** Path of the file from the task's root */
    @query(#{ explode: true }) path: string,

    ...LanguageHeader,
  ): Localized<TaskFile> | SignInRequiredError | NotFoundError | HuggingFaceUnreachableError;

  /** A page of the rows of a task's file that can be read as a table, in the file's order */
  @get
  @route("/{taskId}/rows")
  rows(
    @path benchmarkId: string,
    @path taskId: string,
    ...TableRowQuery,
    ...PageQuery<50>,
  ): TableRowPage | SignInRequiredError | NotFoundError | HuggingFaceUnreachableError;
}

/** The full registered node selected by the benchmark, supplied by the Console gateway when known. */
model SelectedTaskVersionQuery {
  @query(#{ explode: true }) currentVersion?: string;
}

@tag("task-versions")
@route("/console/benchmarks/{benchmarkId}/tasks/{taskId}")
@useAuth(SessionCookie | DisplayBearer)
interface ConsoleTaskVersions {
  /** Validation attempts for the selected version, or the most recently validated version. */
  @get @route("/validation-runs")
  validationRuns(@path benchmarkId: string, @path taskId: string, ...SelectedTaskVersionQuery):
    ValidationRun[] | SignInRequiredError | NotFoundError | DisplayUnavailableError;

  /** Registered versions of this task, newest first. */
  @get @route("/revisions")
  revisions(@path benchmarkId: string, @path taskId: string, ...SelectedTaskVersionQuery):
    TaskRevision[] | SignInRequiredError | NotFoundError | DisplayUnavailableError;

  @get @route("/lineage")
  lineage(@path benchmarkId: string, @path taskId: string, ...SelectedTaskVersionQuery):
    TaskLineage | SignInRequiredError | NotFoundError | DisplayUnavailableError;

  /** Compare this version to its registered parent, applying the requested combination scope to both sides. */
  @get @route("/revisions/{version}/comparison")
  revisionComparison(@path benchmarkId: string, @path taskId: string, @path version: string, @query(#{ explode: true }) standard?: string, ...CombinationScopeQuery, ...LanguageHeader):
    Localized<TaskRevisionComparison> | SignInRequiredError | NotFoundError | DisplayUnavailableError;

  @get @route("/revisions/{version}/patch")
  revisionPatch(@path benchmarkId: string, @path taskId: string, @path version: string, @query(#{ explode: true }) path?: string):
    TaskRevisionPatch | SignInRequiredError | NotFoundError | DisplayUnavailableError | HuggingFaceUnreachableError;
}
