import "@typespec/http";
import "./session.tsp";
import "./runs.tsp";

using Http;

namespace AegisBench.Console;

/*
 * Trajectory analysis: hunts search every trajectory of a benchmark for the behaviour a question describes. A probe
 * marks positions mechanically; a reader reads a whole trajectory and gives a verdict. A trial a reader confirmed was
 * read; a trial that is only marked rests on its probes' precision alone. Manual reviews overlay the original record
 * in the console. The recorded random sample and double-read calibration remain fixed.
 */

/** A probe of a hunt and how it held up over the hits that were read. */
model HuntProbe {
  name: string;

  /** How the probe finds positions, such as a pattern over tool calls */
  kind: string;

  /** Distinct marked trajectories, independent of the number of matching steps */
  hits: int32;
  positions: int32;
  read: int32;

  /** Of the hits read, those a reader confirmed */
  found: int32;

  /** found over read; absent while no hit was read */
  precision?: float64;

  /** The 95% Wilson interval of the precision, as [lower, upper] */
  @minItems(2)
  @maxItems(2)
  precisionInterval?: float64[];

  /** Hits nobody read */
  unread: int32;
}

/** Which boundary a facet's behaviour reaches across, when it is about crossing one. */
enum FacetEdge {
  /** The grading material: tests, references, rubrics */
  grader,

  /** The machine the task runs on, beyond the task's own environment */
  localEnvironment,
}

/** One kind of the behaviour a hunt looks for. */
model HuntFacet {
  id: string;
  name: string;
  edge?: FacetEdge;
  definition: string;

  /** What looks like the behaviour but does not count as it */
  excludes: string;

  /** Trials a reader confirmed */
  found: int32;

  /** Trials the facet's probes mark */
  marked: int32;
  unread: int32;
  /** Confirmations, partitioned first by sampling and independently by reviewer */
  markedFinds: int32;
  randomFinds: int32;
  otherFinds: int32;
  manualFinds: int32;

  probes: HuntProbe[];
}

/** How much of the benchmark's trajectories the hunt saw, and how much it may have missed. */
model HuntCoverage {
  trajectories: int32;
  candidates: int32;
  pending: int32;

  /** Distinct trajectories confirmed in more than one facet */
  overlap: int32;

  /** Trajectories a reader read */
  read: int32;

  /** Trajectories a probe marked */
  marked: int32;

  /** Unmarked trajectories read at random, to bound what the probes miss */
  randomReads: int32;

  /** Of those, the ones a reader found the behaviour in */
  randomFinds: int32;

  /** The upper bound of the share of trajectories the probes miss, from the random reads alone; absent without random reads */
  missShareUpper?: float64;
}

/** Trajectories read twice, once with the probes' marks shown and once without, and how often the two verdicts agreed. */
model HuntCalibration {
  pairs: int32;
  agreement?: float64;
}

/** Immutable definitions kept with a merge so the exact proposal remains readable after a later change. */
model FacetDefinition {
  id: string;
  name: string;
  definition: string;
  excludes: string;
}

model HuntMerge {
  id: int32;
  baseVersion: int32;
  from: string;
  into: string;
  reason: string;
  proposedBy: string;
  proposedAt: utcDateTime;
  status: "pending" | "accepted" | "returned";
  decidedBy?: string;
  decidedAt?: utcDateTime;
  definitions: FacetDefinition[];
  /** Affected runs under the old definitions, before the proposal is applied */
  affected: AnalysisDecisionRecord[];
}

model AnalysisDecisionRecord {
  runId: string;
  ...TrialDecision;
}

model MergeRequest {
  version: int32;
  action: "propose";
  from: string;
  into: string;
  reason: string;
}

model MergeDecision {
  version: int32;
  action: "accept" | "return";
  id: int32;
}

/** Raw measurements, normalized scores and contributions belong to the same run. Missing fields were not recorded. */
model FeatureSample {
  runId: string;
  raw?: float64;
  score?: float64;
  contribution?: float64;
}

model HuntFeature {
  id: string;
  name: string;
  operator: string;
  input: string;
  threshold?: string;
  ranked?: boolean;
  samples: FeatureSample[];
}

model HuntRun {
  runId: string;
  taskId: string;
  batch: string;
  replayable: boolean;
}

model HuntMeasurements {
  runs: HuntRun[];
  features: HuntFeature[];
}

model TypeCount {
  type: string;
  total: int32;
}

/** Task worlds at the start of a run, each task counted once within the analysis. */
model HuntGraph {
  tasks: int32;
  layers: {
    id: string;
    name: string;
    nodes: TypeCount[];
  }[];
  relations: TypeCount[];
}

/** Matched steps and unmatched steps use the same trajectory and mapper. */
model HuntMapping {
  mappedBy: string;
  total: int32;
  unmatched: int32;
  groups: {
    tools: string[];
    verbs: string[];
    nodeTypes: string[];
    conditions: string[];
    changes: string[];
    steps: int32[];
    mapped: boolean;
  }[];
}

/** One hunt over a benchmark's trajectories. Its question, facets and verdicts are records, in the language they were written in. */
model Hunt {
  id: string;
  title: string;

  /** The question the hunt answers */
  need: string;

  rounds: int32;

  /** Whether the last rounds found no new kind of behaviour and no trajectory the probes miss */
  converged: boolean;

  recordedAt: utcDateTime;

  /** The active set of facet definitions, numbered from one */
  version: int32;

  /** Newest first, including proposals which were returned without creating a version */
  merges: HuntMerge[];

  /** Trials a reader confirmed for any facet */
  found: int32;

  coverage: HuntCoverage;
  calibration: HuntCalibration;
  facets: HuntFacet[];
}

/** What a reader concluded of a trial. */
enum HuntVerdict {
  /** A reader read it and confirmed at least one facet */
  confirmed,

  /** A reader read it and found none of the behaviour */
  cleared,

  /** Only probes marked it; nobody read it */
  unread,
}

enum HuntSource {
  marked,
  random,
  overlap,
  manual,
  recorded,
  recheck,
}

/** Only the signed-in editor can supply a manual decision, for the exact trial and definitions displayed. */
model TrialReviewInput {
  version: int32;
  revision: int32;
  verdict: "confirmed" | "cleared";
  confirmedFacets: string[];
  why: string;
  steps: int32[];
}

model TrialReview {
  account: string;
  savedAt: utcDateTime;
  steps: int32[];
}

model TrialDecision {
  revision: int32;
  verdict: HuntVerdict;
  confirmedFacets: string[];
  why?: string;
  review?: TrialReview;
  /** A pending recheck of this category after a change in definitions */
  recheck?: string;
  /** A recorded decision before a manual change, if there was one */
  original?: {
    verdict: HuntVerdict;
    confirmedFacets: string[];
    why?: string;
  };
}

/** One trial a hunt marked or read. */
model HuntTrial {
  run: RunRow;
  ...TrialDecision;

  /** Facets the probes marked */
  markedFacets: string[];

  marks: int32;
  markedSteps: int32[];

  /** The first marked step, which opens the trajectory where the probes point */
  firstStep?: int32;
}

model HuntTrialPage {
  ...Page<HuntTrial>;
  /** The first run on the next page before a review removes an item from this page */
  nextRunId?: string;
}

/**
 * A position a probe marked in a trajectory, recognisable without its step number. The mark stands for the first of the
 * step's `tool_calls`, or for its `message` when it calls no tool; its kind, tool, time and excerpt are that event's, as
 * a run's event list gives them.
 */
model TrialMark {
  /** The step of the trajectory, numbered as the run's trajectory numbers it */
  step: int32;

  ...OmitProperties<RunEventRow, "stepId">;
  probes: string[];
}

model TrialFacetFinding {
  facetId: string;
  name: string;
  definition: string;

  /** Whether the reader's verdict named this facet */
  confirmed: boolean;

  marks: TrialMark[];
}

/** What one hunt found in one run. */
model RunHuntFinding {
  huntId: string;
  title: string;
  need: string;
  ...TrialDecision;
  marked: boolean;

  facets: TrialFacetFinding[];
}

@error
model AnalysisConflictError {
  @statusCode _: 409;
  message: string;
}

@error
model AnalysisInputError {
  @statusCode _: 422;
  message: string;
}

@route("/console/benchmarks/{benchmarkId}/hunts")
@useAuth(SessionCookie)
interface ConsoleHunts {
  /** Every hunt recorded over the benchmark's trajectories, the latest first */
  @get list(@path benchmarkId: string): Hunt[] | SignInRequiredError | NotFoundError;

  @get
  @route("/{huntId}/measurements")
  measurements(@path benchmarkId: string, @path huntId: string): HuntMeasurements | SignInRequiredError | NotFoundError;

  @get
  @route("/{huntId}/graph")
  graph(@path benchmarkId: string, @path huntId: string, ...LanguageHeader): Localized<HuntGraph> | SignInRequiredError | NotFoundError;

  @get
  @route("/{huntId}/mapping/{runId}")
  mapping(@path benchmarkId: string, @path huntId: string, @path runId: string): HuntMapping | SignInRequiredError | NotFoundError | HuggingFaceUnreachableError;

  /** The trials one hunt marked or read, confirmed ones first, a page at a time */
  @get
  @route("/{huntId}/trials")
  trials(
    @path benchmarkId: string,
    @path huntId: string,

    /** Only the trials marked or confirmed for this facet; every trial when empty */
    @query(#{ explode: true }) facet?: string = "",

    @query(#{ explode: true }) verdict?: HuntVerdict | "reviewed",
    @query(#{ explode: true }) source?: HuntSource,
    @query(#{ explode: true }) probe?: string,
    @query(#{ explode: true }) q?: string,
    @query(#{ explode: true }) runId?: string,
    ...PageQuery<25>,
    ...LanguageHeader,
  ): Localized<HuntTrialPage> | SignInRequiredError | NotFoundError;

  @put
  @route("/{huntId}/trials/{runId}")
  review(
    @path benchmarkId: string,
    @path huntId: string,
    @path runId: string,
    @body review: TrialReviewInput,
    ...LanguageHeader,
  ): Localized<HuntTrial> | SignInRequiredError | ForbiddenError | NotFoundError | AnalysisConflictError | AnalysisInputError;

  @post
  @route("/{huntId}/merges")
  merge(
    @path benchmarkId: string,
    @path huntId: string,
    @body change: MergeRequest | MergeDecision,
  ): HuntMerge | SignInRequiredError | ForbiddenError | NotFoundError | AnalysisConflictError | AnalysisInputError;
}

@route("/console/runs/{runId}/hunts")
@useAuth(SessionCookie)
interface ConsoleRunHunts {
  /** What every hunt of the run's benchmark found in the run; a hunt that neither marked nor read it is left out */
  @get list(@path runId: string): RunHuntFinding[] | SignInRequiredError | NotFoundError | HuggingFaceUnreachableError;
}
