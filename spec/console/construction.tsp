import "@typespec/http";
import "./construction-archive.tsp";
import "./session.tsp";
import "./construction-live.tsp";

using Http;

namespace AegisBench.Console;

/** The steps of building a task, in order. Construction archives can record a trial stage. */
enum ConstructionStage {
  build,
  verify,
  traffic,
  trials,
  inclusion,
}

enum ConstructionStatus {
  unrecorded,
  pending,
  active,
  passed,
  failed,
}

model ConstructionProgress {
  build: ConstructionStatus;
  verify: ConstructionStatus;
  traffic: ConstructionStatus;
  /** Recorded by construction archives that include trial runs. */
  trials?: ConstructionStatus;
  inclusion: ConstructionStatus;
}

/**
 * What a group of the task's commits is: a stretch of the upstream history (baseline), a defect block whose commits
 * plant one or more defects, the release build the agent receives, or the reference fix of every defect.
 */
enum ConstructionGroupKind {
  baseline,
  block,
  release,
  fix,
}

model ConstructionCommit {
  hash: string;
  title: string;
}

/** A link to where a defect or a traffic class came from, such as an upstream issue. */
model ConstructionSource {
  label: string;
  url: url;
}

model ConstructionDefect {
  /** Such as "d2" */
  id: string;

  summary: string;
  source?: ConstructionSource;
}

model ConstructionFileChange {
  path: string;
  additions: int32;
  deletions: int32;
}

/** How to bring back a defect block on its own: the branch with the baseline and the block's commits, and the command. */
model ConstructionReproduction {
  branch: string;

  /** The baseline commit the branch starts from */
  base: string;

  command: string;
}

/**
 * A group of the task's commits, a node of the commit graph. Commits of a group are in order; a group's parents are the
 * groups its first commit follows from, so a block branches off the baseline and the release merges the blocks.
 */
model ConstructionGroup {
  id: string;
  kind: ConstructionGroupKind;

  /** The block's code, such as "D1", shared with its matrix row and the traffic class aimed at it */
  code?: string;

  parents: string[];
  commits: ConstructionCommit[];

  /** A block's defects, its changed files, the patch that plants them, and how to reproduce them */
  defects?: ConstructionDefect[];

  files?: ConstructionFileChange[];

  /** Unified diff lines of the patch that plants the block's defects */
  patch?: string[];

  reproduction?: ConstructionReproduction;
}

/**
 * A version the traffic runs on, a row of the matrix: the reference fix with only one block left unfixed (onlyBlock),
 * the release with every block, or the reference fix.
 */
enum ConstructionVersionKind {
  onlyBlock,
  release,
  fix,
}

/** Why a version is or is not independently detected. */
enum ConstructionVersionReason {
  /** The block's own traffic fails on it and every other class that should pass does */
  detected,

  /** The traffic aimed at the block passes on it, so leaving the block unfixed goes unnoticed */
  undetected,

  /** A class that should pass on it fails, so the blocks interfere */
  interference,

  /** Some fail-to-pass class passes on the release */
  releasePasses,

  /** Every class passes on the reference fix */
  fixPasses,

  /** Some class fails on the reference fix */
  fixFails,
}

model ConstructionVersion {
  id: string;
  kind: ConstructionVersionKind;

  /** The group of the block left unfixed, for an onlyBlock version */
  block?: string;

  qualified: boolean;
  reason: ConstructionVersionReason;
}

/** Why a traffic class is or is not qualified. */
enum TrafficClassReason {
  qualified,

  /** A fail-to-pass class still passes some of its inputs on the version it aims at */
  passesOnTarget,

  /** A pass-to-pass class fails on some version */
  regresses,

  /** The class fails on the reference fix, so the traffic is not complete */
  failsOnFix,

  /** The symptom traffic the agent sees does not fail on the release */
  symptomPasses,
}

/** How often a value of one parameter occurs among a traffic class's inputs. */
model TrafficValueCount {
  value: string;
  count: int32;
}

/** A parameter of a traffic class's requests and the values its inputs take; the record decides which parameters there are. */
model TrafficParameter {
  name: string;
  values: TrafficValueCount[];
}

/** One input of a traffic class: its request, how many times it recurs, and its response on each version, keyed by version id. */
model TrafficInput {
  request: string;
  repeats: int32;
  responses: Record<TrafficResponse>;
}

/** A traffic equivalence class, a column of the matrix. */
model ConstructionTrafficClass {
  id: string;

  /** The code of the block it aims at, such as "D1"; absent for pass-to-pass traffic */
  code?: string;

  name: string;
  kind: TrafficKind;

  /** Symptom traffic, the part the agent sees in the task; it only has to fail on the release */
  visibleToAgent: boolean;

  /** The group of the block it aims at */
  block?: string;

  source?: ConstructionSource;
  inputCount: int32;
  qualified: boolean;
  reason: TrafficClassReason;
  parameters: TrafficParameter[];

  /** Inputs that show the class, with their responses on every version */
  samples: TrafficInput[];
}

/** Expected response for the intersection. A symptom on an isolated block has no detection requirement. */
enum ConstructionExpectation {
  allPass,
  allFail,
  someFail,
  observe,
}

/** One traffic class on one version. */
model ConstructionCell {
  version: string;
  trafficClass: string;
  result: TrafficCellResult;
  /** Supplied on read for records predating explicit expectations. */
  expected?: ConstructionExpectation;
  failed: int32;
  total: int32;

  /** How many times the class was run on the version, and whether every run agreed */
  repeats: int32;

  consistent: boolean;
  signatures: FailureSignature[];

  /** Log lines of the version while it served the class */
  log: string[];
}

model ConstructionRecord {
  /** When the construction last changed */
  updatedAt: utcDateTime;

  progress: ConstructionProgress;
  defects: int32;
  groups: ConstructionGroup[];
  versions: ConstructionVersion[];
  trafficClasses: ConstructionTrafficClass[];
  cells: ConstructionCell[];
}

/** How many versions and traffic classes are qualified and how many are not. */
model ConstructionTally {
  qualified: int32;
  unqualified: int32;
  versionsQualified: int32;
  classesQualified: int32;
}

model TaskConstruction {
  task: TaskRef;
  construction?: ConstructionRecord | ArchivedConstructionRecord;

  /** Present with the construction record */
  tally?: ConstructionTally;
}

@route("/console/benchmarks/{benchmarkId}/tasks/{taskId}/construction")
@useAuth(SessionCookie)
interface ConsoleConstruction {
  @get read(@path benchmarkId: string, @path taskId: string): TaskConstruction | SignInRequiredError | NotFoundError;
}

/** A defect block's code and the verdict of its leave-one-out version; a version not yet checked has none. */
model ConstructionBlockVerdict {
  code: string;
  qualified?: boolean;
}

/** One task's construction in its benchmark's list: where it stands and the verdict of each version. */
model ConstructionSummary {
  task: TaskRef;

  /** The first stage not yet passed, or inclusion once every stage has passed */
  stage: ConstructionStage;

  status: ConstructionStatus;

  /** Each defect block, in the matrix's order */
  blocks: ConstructionBlockVerdict[];

  /** The reference fix's verdict, once it has been checked */
  fix?: boolean;

  updatedAt?: utcDateTime;
}

/** The constructions of a benchmark's tasks, the latest change first, with how many tasks have been included. */
model ConstructionList {
  items: ConstructionSummary[];
  included: int32;
}

@route("/console/benchmarks/{benchmarkId}/construction")
@useAuth(SessionCookie)
interface ConsoleConstructions {
  @get list(@path benchmarkId: string): ConstructionList | SignInRequiredError | NotFoundError;
}
