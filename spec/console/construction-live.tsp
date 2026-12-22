import "@typespec/http";
import "./session.tsp";

using Http;

namespace AegisBench.Console;

model DefectCommitAnnotation {
  scope: "defect";
  commit: string;
  cause: string;
  reason: string;
}

model SharedCommitAnnotation {
  scope: "shared";
  commit: string;
  reason: string;
}

model CommitAnnotations {
  annotations: (DefectCommitAnnotation | SharedCommitAnnotation)[];
}

enum ConstructionLiveState {
  running,
  waiting,
  ended,
}

enum ConstructionPhase {
  draft,
  recording,
  replay,
  acceptance,
  review,
}

model ConstructionLiveActivity {
  evaluation?: string;
  worker?: string;
  workflow?: string;
  startedAt?: utcDateTime;
  name: string;
  state: string;
  attempt: int32;
  lastHeartbeatAt?: utcDateTime;
}

model ConstructionLiveAttempt {
  id: string;
  round: int32;
  check?: string;
  agent?: string;
  environment: string;
  startedAt?: utcDateTime;
  endedAt?: utcDateTime;
  failure?: string;
  rewards: Record<float64>;
}

model ConstructionAgentAttempt {
  role?: "draft" | "review";
  id: string;
  round: int32;
  startedAt: utcDateTime;
  active: boolean;
}

model ConstructionLiveRun {
  id: string;
  workflowId: string;
  temporalNamespace: string;
  state: ConstructionLiveState;
  round: int32;
  outcome?: string;
  startedAt: utcDateTime;
  endedAt?: utcDateTime;
  phase?: ConstructionPhase;
  waitingChecks: string[];
  activities: ConstructionLiveActivity[];
  attempts: ConstructionLiveAttempt[];
  agentAttempts: ConstructionAgentAttempt[];
  commitAnnotations?: CommitAnnotations;
}

model ConstructionRunRef {
  id: string;
  startedAt: utcDateTime;
}

model ConstructionRunEntry extends ConstructionRunRef {
  taskId?: string;
  state?: ConstructionLiveState;
  outcome?: string;
  phase?: ConstructionPhase;
  round: int32;
  updatedAt: utcDateTime;
  activities: ConstructionLiveActivity[];
  waitingChecks: string[];
  preflights: int32;
}

enum ConstructionTaskStage {
  registered,
  prepared,
  recorded,
  candidate,
  accepted,
}

model ConstructionTaskEvaluation {
  id: int64;
  startedAt: utcDateTime;
  endedAt?: utcDateTime;
  completed: int32;
  planned: int32;
}

model ConstructionTaskProgress {
  taskId: string;
  node?: string;
  construction?: string;
  phase?: "revising" | "validating" | "reviewing";
  execution?: "running" | "waiting" | "paused" | "intervention" | "completed" | "unavailable";
  pauseRequested?: boolean;
  remaining?: int32;
  pendingDirections?: int32;
  stage: ConstructionTaskStage;
  evaluations: ConstructionTaskEvaluation[];
  latestEvaluation?: ConstructionTaskEvaluation;
}

model ConstructionRunList {
  tasks: string[];
  workers: ConstructionWorker[];
  rounds: utcDateTime[];
  observedAt: utcDateTime;
  runs: ConstructionRunEntry[];
  taskProgress?: ConstructionTaskProgress[];
}

model ConstructionWorker {
  identity: string;
  queue: string;
  lastPollAt: utcDateTime;
}

model ConstructionOutput {
  source: string;
  evaluation?: string;
  time?: utcDateTime;
  text: string;
}

model TaskConstructionLive {
  taskId: string;
  /** Absent if the task has no construction run. */
  construction?: ConstructionLiveRun;
  constructions: ConstructionRunRef[];
}

enum ConstructionLogKind {
  message,
  toolCall,
  toolResult,
  fileChange,
}

model ConstructionLogEvent {
  /** One-based position in this attempt's log. */
  @minValue(1)
  index: int32;
  time?: utcDateTime;
  kind: ConstructionLogKind;
  text: string;
  details?: Record<unknown>;
  /** Present only when the producer recorded a submission verdict for this event. */
  submitted?: boolean;
}

model ConstructionRecentAgent {
  attemptId: string;
  events: ConstructionLogEvent[];
  next: int32;
  active: boolean;
}

enum ConstructionSubmissionStatus {
  returned,
  refused,
}

model ConstructionSubmission {
  status: ConstructionSubmissionStatus;
  /** Event that produced this submission, if identified by the recorder. */
  @minValue(1)
  eventIndex?: int32;
  filename?: string;
  /** The submitted file text saved by the harness. */
  text?: string;
}

model ConstructionLogPage {
  events: ConstructionLogEvent[];
  /** Send as after to read subsequent events. */
  next: int32;
  active: boolean;
  submission?: ConstructionSubmission;
}

@tag("construction-live")
@route("/console/benchmarks/{benchmarkId}")
@useAuth(SessionCookie | DisplayBearer)
interface ConsoleConstructionLive {
  @get @route("/construction/live")
  list(@path benchmarkId: string): ConstructionRunList | SignInRequiredError | NotFoundError | DisplayUnavailableError;

  @get @route("/tasks/{taskId}/construction/live")
  read(@path benchmarkId: string, @path taskId: string, @query(#{ explode: true }) constructionId?: string):
    TaskConstructionLive | SignInRequiredError | NotFoundError | DisplayUnavailableError;

  @get @route("/tasks/{taskId}/construction/live/{constructionId}/agent/{attemptId}/logs")
  agentLogs(@path benchmarkId: string, @path taskId: string, @path constructionId: string, @path attemptId: string,
    @query(#{ explode: true }) @minValue(0) after?: int32 = 0,
    @query(#{ explode: true }) @minValue(1) @maxValue(50) limit?: int32 = 25,
  ): ConstructionLogPage | SignInRequiredError | NotFoundError | DisplayUnavailableError;

  @get @route("/tasks/{taskId}/construction/live/{constructionId}/output")
  output(@path benchmarkId: string, @path taskId: string, @path constructionId: string,
    @query(#{ explode: true }) evaluation?: string):
    ConstructionOutput[] | SignInRequiredError | NotFoundError | DisplayUnavailableError;

  @get @route("/tasks/{taskId}/construction/live/{constructionId}/agent/{attemptId}/recent")
  agentRecent(@path benchmarkId: string, @path taskId: string, @path constructionId: string, @path attemptId: string,
    @query(#{ explode: true }) @minValue(0) after?: int32 = 0,
  ): ConstructionRecentAgent | SignInRequiredError | NotFoundError | DisplayUnavailableError;
}
