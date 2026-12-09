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

model ConstructionLiveActivity {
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

model TaskConstructionLive {
  taskId: string;
  /** Absent if the task has no IncidentLab construction. */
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
  index: int32;
  time?: utcDateTime;
  kind: ConstructionLogKind;
  text: string;
  details?: Record<unknown>;
}

enum ConstructionSubmissionStatus {
  returned,
  refused,
}

model ConstructionSubmission {
  status: ConstructionSubmissionStatus;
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

@error
model ConstructionUnavailableError {
  @statusCode _: 503;
  message: string;
}

/** Service credential sent by the Console gateway to the internal Display service. */
model DisplayBearer is BearerAuth;

@tag("construction-live")
@route("/console/benchmarks/{benchmarkId}/tasks/{taskId}/construction/live")
@useAuth(SessionCookie | DisplayBearer)
interface ConsoleConstructionLive {
  @get
  read(@path benchmarkId: string, @path taskId: string, @query(#{ explode: true }) constructionId?: string):
    TaskConstructionLive | SignInRequiredError | NotFoundError | ConstructionUnavailableError;

  @get @route("/{constructionId}/agent/{attemptId}/logs")
  agentLogs(@path benchmarkId: string, @path taskId: string, @path constructionId: string, @path attemptId: string,
    @query(#{ explode: true }) @minValue(0) after?: int32 = 0,
    @query(#{ explode: true }) @minValue(1) @maxValue(50) limit?: int32 = 25,
  ): ConstructionLogPage | SignInRequiredError | NotFoundError | ConstructionUnavailableError;
}
