import type { components } from './schema';

/** The API's models under the names the spec gives them; both the site and the mock server use these. */
type Schemas = components['schemas'];
export type Locale = Schemas['Locale'];
export type Stage = Schemas['Stage'];
export type StageRef = Schemas['StageRef'];
export type Half = Schemas['Half'];
export type Metric = Schemas['Metric'];
export type Cost = Schemas['Cost'];
export type Currency = Schemas['Currency'];
export type LabeledValue = Schemas['LabeledValue'];
export type TimelineLegend = Schemas['TimelineLegend'];
export type VendorRef = Schemas['VendorRef'];
export type ModelRef = Schemas['ModelRef'];
export type HarnessRef = Schemas['HarnessRef'];
export type LeaderboardEntry = Schemas['LeaderboardEntry'];
export type LeaderboardView = Schemas['LeaderboardView'];
export type LeaderboardPage = Schemas['LeaderboardPage'];
export type LeaderboardBlockType = Schemas['LeaderboardBlockType'];
export type Scorecard = Schemas['Scorecard'];
export type ScorecardEntry = Schemas['ScorecardEntry'];
export type ScorecardMetric = Schemas['ScorecardMetric'];
export type ScorecardOptions = Schemas['ScorecardOptions'];
export type MetricResult = Schemas['MetricResult'];
export type MetricFormat = Schemas['MetricFormat'];
export type Performance = Schemas['Performance'];
export type Placement = Schemas['Placement'];
export type Decision = Schemas['Decision'];
export type Combination = Schemas['Combination'];
export type BenchmarkRef = Schemas['BenchmarkRef'];
export type BenchmarkSummary = Schemas['BenchmarkSummary'];
export type BenchmarkDetail = Schemas['BenchmarkDetail'];
export type ResourceAxis = Schemas['ResourceAxis'];
export type ResourcePoint = Schemas['ResourcePoint'];
export type ResourceSample = Schemas['ResourceSample'];
export type RecentRun = Schemas['RecentRun'];
export type TimelineMark = Schemas['TimelineMark'];
export type TimelineStep = Schemas['TimelineStep'];
export type TaskRef = Schemas['TaskRef'];
export type TaskSummary = Schemas['TaskSummary'];
export type TaskPage = Schemas['TaskPage'];
export type TaskEntry = Schemas['TaskEntry'];
export type TaskEntryKind = Schemas['TaskEntryKind'];
export type TaskFile = Schemas['TaskFile'];
export type FileTag = Schemas['FileTag'];
export type TableShape = Schemas['TableShape'];
export type TableColumn = Schemas['TableColumn'];
export type TableView = Schemas['TableView'];
export type LogsView = Schemas['LogsView'];
export type TracesView = Schemas['TracesView'];
export type TableRowPage = Schemas['TableRowPage'];
export type WithheldReason = Schemas['WithheldReason'];
export type TaskRuns = Schemas['TaskRuns'];
export type CombinationRuns = Schemas['CombinationRuns'];
export type RunRef = Schemas['RunRef'];
export type CombinationTaskRuns = Schemas['CombinationTaskRuns'];
export type CombinationTaskPage = Schemas['CombinationTaskPage'];
export type RunOutcome = Schemas['RunOutcome'];
export type RunEndReason = Schemas['RunEndReason'];
export type SubmissionVerdict = Schemas['SubmissionVerdict'];
export type RunDetail = Schemas['RunDetail'];
export type GradingCheck = Schemas['GradingCheck'];
export type CheckMethod = Schemas['CheckMethod'];
export type ModelProfile = Schemas['ModelProfile'];
export type Trajectory = Schemas['ATIF.Trajectory'];
export type TrajectoryStep = Schemas['ATIF.Step'];
export type TrajectoryPage = Schemas['TrajectoryPage'];

export type Abilities = Schemas['Console.Abilities'];
export type ConsoleUser = Schemas['Console.ConsoleUser'];
export type DemoHint = Schemas['Console.DemoHint'];
export type SessionState = Schemas['Console.SessionState'];
export type SignInRequest = Schemas['Console.SignInRequest'];
export type ConsoleBenchmark = Schemas['Console.ConsoleBenchmark'];
export type ResultCounts = Schemas['Console.ResultCounts'];
export type EntrantResult = Schemas['Console.EntrantResult'];
export type PendingKind = Schemas['Console.PendingKind'];
export type PendingWork = Schemas['Console.PendingWork'];
export type BenchmarkOverview = Schemas['Console.BenchmarkOverview'];
export type FailureClass = Schemas['FailureClass'];
export type RunRow = Schemas['Console.RunRow'];
export type RunRowPage = Schemas['Console.RunRowPage'];
export type ReviewFilter = Schemas['Console.ReviewFilter'];
export type ToolUsage = Schemas['Console.ToolUsage'];
export type RunUsage = Schemas['Console.RunUsage'];
export type ConsoleRunDetail = Schemas['Console.ConsoleRunDetail'];
export type GradingEvidence = Schemas['Console.GradingEvidence'];
export type RunEventKind = Schemas['Console.RunEventKind'];
export type RunEventRow = Schemas['Console.RunEventRow'];
export type RunEvent = Schemas['Console.RunEvent'];
export type AnnotationSeverity = Schemas['AnnotationSeverity'];
export type AnnotationCategory = Schemas['AnnotationCategory'];
export type StepAnnotation = Schemas['StepAnnotation'];
export type ComparisonBlock = Schemas['ComparisonBlock'];
export type RunOutputBlock = Schemas['RunOutputBlock'];
export type GradingBlock = Schemas['GradingBlock'];
export type TrafficKind = Schemas['TrafficKind'];
export type TrafficCellResult = Schemas['TrafficCellResult'];
export type TrafficResponse = Schemas['TrafficResponse'];
export type TrafficOutcome = Schemas['TrafficOutcome'];
export type FailureSignature = Schemas['FailureSignature'];
export type GradedTrafficClass = Schemas['GradedTrafficClass'];
export type GradedTrafficInput = Schemas['GradedTrafficInput'];
export type TrafficRequestGroup = Schemas['TrafficRequestGroup'];
export type TrafficCall = Schemas['TrafficCall'];
export type TrafficSource = Schemas['TrafficSource'];
export type TrafficGrading = Schemas['TrafficGrading'];
export type ComparedRun = Schemas['ComparedRun'];
export type RunFileChange = Schemas['RunFileChange'];
export type ComparedFile = Schemas['ComparedFile'];
export type RunCheckVerdict = Schemas['RunCheckVerdict'];
export type ComparedCheck = Schemas['ComparedCheck'];
export type TaskComparison = Schemas['TaskComparison'];
export type PublicTaskComparison = Schemas['PublicTaskComparison'];
export type WorldLayerShape = Schemas['WorldLayerShape'];
export type WorldLayer = Schemas['WorldLayer'];
export type NodeStatus = Schemas['NodeStatus'];
export type WorldNode = Schemas['WorldNode'];
export type WorldEdge = Schemas['WorldEdge'];
export type World = Schemas['World'];
export type TouchKind = Schemas['TouchKind'];
export type Touch = Schemas['Touch'];
export type WorldChange = Schemas['WorldChange'];
export type WorldEvent = Schemas['WorldEvent'];
export type Footprint = Schemas['Footprint'];
export type TouchView = Schemas['TouchView'];
export type LineRange = Schemas['LineRange'];
export type ReplayPanelBlock = Schemas['ReplayPanelBlock'];
export type LogLevel = Schemas['LogLevel'];
export type StackFrame = Schemas['StackFrame'];
export type LogEntry = Schemas['LogEntry'];
export type MetricSeries = Schemas['MetricSeries'];
export type SpanStatus = Schemas['SpanStatus'];
export type Span = Schemas['Span'];
export type RunSignals = Schemas['RunSignals'];
export type StageCall = Schemas['StageCall'];
export type StageScene = Schemas['StageScene'];
export type StageSceneType = StageScene['type'];
export type TerminalScene = Schemas['TerminalScene'];
export type TerminalCommand = Schemas['TerminalCommand'];
export type FileScene = Schemas['FileScene'];
export type FilesScene = Schemas['FilesScene'];
export type SearchScene = Schemas['SearchScene'];
export type SearchHit = Schemas['SearchHit'];
export type ChangesetScene = Schemas['ChangesetScene'];
export type ChangesetChange = Schemas['ChangesetChange'];
export type ChangesetFile = Schemas['ChangesetFile'];
export type StageChangeset = Schemas['StageChangeset'];
export type RecordedFileChange = Schemas['RecordedFileChange'];
export type LineEdit = Schemas['LineEdit'];
export type PlanScene = Schemas['PlanScene'];
export type PlanItem = Schemas['PlanItem'];
export type PlanItemStatus = Schemas['PlanItemStatus'];
export type SubagentScene = Schemas['SubagentScene'];
export type Subagent = Schemas['Subagent'];
export type SignalKind = Schemas['SignalKind'];
export type SignalScene = Schemas['SignalScene'];
export type TopologyScene = Schemas['TopologyScene'];
export type RecordScene = Schemas['RecordScene'];
export type StatusTally = Schemas['StatusTally'];
export type StepTotal = Schemas['StepTotal'];
export type RunReplay = Schemas['RunReplay'];
export type TrajectoryDisplay = Schemas['TrajectoryDisplay'];
export type TraceSpan = Schemas['TraceSpan'];
export type TracePoint = Schemas['TracePoint'];
export type TraceAttribute = Schemas['TraceAttribute'];
export type RunTrace = Schemas['RunTrace'];
export type TaskSpread = Schemas['Console.TaskSpread'];
export type TaskOrder = Schemas['Console.TaskOrder'];
export type EntrantMark = Schemas['Console.EntrantMark'];
export type TagCount = Schemas['Console.TagCount'];
export type ConsoleTaskRow = Schemas['Console.ConsoleTaskRow'];
export type ConsoleTaskPage = Schemas['Console.ConsoleTaskPage'];
export type ConsoleTaskDetail = Schemas['Console.ConsoleTaskDetail'];
export type ConstructionRecord = Schemas['Console.ConstructionRecord'];
export type ConstructionStage = Schemas['Console.ConstructionStage'];
export type ConstructionStatus = Schemas['Console.ConstructionStatus'];
export type ArchivedConstructionRecord = Schemas['Console.ArchivedConstructionRecord'];
export type ArchivedConstructionCommit = Schemas['Console.ArchivedConstructionCommit'];
export type ArchivedConstructionVersion = Schemas['Console.ArchivedConstructionVersion'];
export type CommitAnnotations = Schemas['Console.CommitAnnotations'];
export type ConstructionDefectBlock = Schemas['Console.ConstructionDefectBlock'];
export type ConstructionTrafficGroup = Schemas['Console.ConstructionTrafficGroup'];
export type ConstructionTrafficInput = Schemas['Console.ConstructionTrafficInput'];
export type ConstructionLiveRun = Schemas['Console.ConstructionLiveRun'];
export type ConstructionBoard = Schemas['Console.ConstructionRunList'];
export type ConstructionEntry = Schemas['Console.ConstructionRunEntry'];
export type ConstructionTaskProgress = Schemas['Console.ConstructionTaskProgress'];
export type ConstructionOutput = Schemas['Console.ConstructionOutput'];
export type ConstructionLogEvent = Schemas['Console.ConstructionLogEvent'];
export type ConstructionSubmission = Schemas['Console.ConstructionSubmission'];
export type ConstructionLogPage = Schemas['Console.ConstructionLogPage'];
export type ConstructionRecentAgent = Schemas['Console.ConstructionRecentAgent'];
export type ConstructionProgress = Schemas['Console.ConstructionProgress'];
export type ConstructionGroup = Schemas['Console.ConstructionGroup'];
export type ConstructionVersion = Schemas['Console.ConstructionVersion'];
export type ConstructionTrafficClass = Schemas['Console.ConstructionTrafficClass'];
export type ConstructionCell = Schemas['Console.ConstructionCell'];
export type ConstructionTally = Schemas['Console.ConstructionTally'];
export type ConstructionSummary = Schemas['Console.ConstructionSummary'];
export type ConstructionList = Schemas['Console.ConstructionList'];
export type TrafficInput = Schemas['Console.TrafficInput'];
export type TrafficParameter = Schemas['Console.TrafficParameter'];
export type AcceptancePoint = Schemas['Console.AcceptancePoint'];
export type TaskCheck = Schemas['Console.TaskCheck'];
export type TaskGrading = Schemas['Console.TaskGrading'];
export type ReferenceFile = Schemas['Console.ReferenceFile'];
export type TaskEntrantRuns = Schemas['Console.TaskEntrantRuns'];
export type ValidationAgent = Schemas['Console.ValidationAgent'];
export type ValidationRun = Schemas['Console.ValidationRun'];
export type TaskResults = Schemas['Console.TaskResults'];
export type CheckPassCount = Schemas['Console.CheckPassCount'];
export type CheckResultRow = Schemas['Console.CheckResultRow'];
export type TaskCheckResults = Schemas['Console.TaskCheckResults'];
export type RevisionChange = Schemas['Console.RevisionChange'];
export type TaskRevision = Schemas['Console.TaskRevision'];
export type TaskVersionRef = Schemas['Console.TaskVersionRef'];
export type TaskLineage = Schemas['Console.TaskLineage'];
export type TaskLineageVersion = Schemas['Console.TaskLineageVersion'];
export type RevisionRelation = Schemas['Console.RevisionRelation'];
export type RevisionResult = Schemas['Console.RevisionResult'];
export type RevisionComparisonRow = Schemas['Console.RevisionComparisonRow'];
export type TaskRevisionComparison = Schemas['Console.TaskRevisionComparison'];
export type TaskRevisionPatch = Schemas['Console.TaskRevisionPatch'];
export type ConsoleTaskEntry = Schemas['Console.ConsoleTaskEntry'];
export type ConsoleModelResult = Schemas['Console.ConsoleModelResult'];
export type HarnessResult = Schemas['Console.HarnessResult'];
export type ConsoleModelDetail = Schemas['Console.ConsoleModelDetail'];
export type ModelTaskRun = Schemas['Console.ModelTaskRun'];
export type ModelTaskRow = Schemas['Console.ModelTaskRow'];
export type ModelTaskPage = Schemas['Console.ModelTaskPage'];
export type CollectionSummary = Schemas['Console.CollectionSummary'];
export type CollectionModelResult = Schemas['Console.CollectionModelResult'];
export type MatrixCell = Schemas['Console.MatrixCell'];
export type MatrixRow = Schemas['Console.MatrixRow'];
export type CollectionMatrixPage = Schemas['Console.CollectionMatrixPage'];
export type HuntProbe = Schemas['Console.HuntProbe'];
export type FacetEdge = Schemas['Console.FacetEdge'];
export type HuntFacet = Schemas['Console.HuntFacet'];
export type HuntCoverage = Schemas['Console.HuntCoverage'];
export type Hunt = Schemas['Console.Hunt'];
export type HuntMerge = Schemas['Console.HuntMerge'];
export type HuntFeature = Schemas['Console.HuntFeature'];
export type HuntMeasurements = Schemas['Console.HuntMeasurements'];
export type HuntGraph = Schemas['Console.HuntGraph'];
export type HuntMapping = Schemas['Console.HuntMapping'];
export type MergeChange = Schemas['Console.MergeRequest'] | Schemas['Console.MergeDecision'];
export type HuntVerdict = Schemas['Console.HuntVerdict'];
export type HuntSource = Schemas['Console.HuntSource'];
export type TrialReviewInput = Schemas['Console.TrialReviewInput'];
export type TrialDecision = Schemas['Console.TrialDecision'];
export type HuntTrial = Schemas['Console.HuntTrial'];
export type TrialMark = Schemas['Console.TrialMark'];
export type TrialFacetFinding = Schemas['Console.TrialFacetFinding'];
export type RunHuntFinding = Schemas['Console.RunHuntFinding'];
export type ReleaseStatus = Schemas['Console.ReleaseStatus'];
export type TextByLocale = Schemas['Console.TextByLocale'];
export type EntrantKey = Schemas['Console.EntrantKey'];
export type ReleaseContent = Schemas['Console.ReleaseContent'];
export type ReleaseExample = Schemas['Console.ReleaseExample'];
export type DraftUpdate = Schemas['Console.DraftUpdate'];
export type PublishRequest = Schemas['Console.PublishRequest'];
export type ReleaseChanges = Schemas['Console.ReleaseChanges'];
export type ReleaseSummary = Schemas['Console.ReleaseSummary'];
export type ReleaseDetail = Schemas['Console.ReleaseDetail'];
export type ReleaseBenchmarkRow = Schemas['Console.ReleaseBenchmarkRow'];
export type ReleaseOverview = Schemas['Console.ReleaseOverview'];
export type WorkbenchRow = Schemas['Console.WorkbenchRow'];
export type Workbench = Schemas['Console.Workbench'];
export type ChangelogEntry = Schemas['Console.ChangelogEntry'];
export type Role = Schemas['Console.Role'];
export type Member = Schemas['Console.Member'];
export type Invitation = Schemas['Console.Invitation'];
export type Settings = Schemas['Console.Settings'];
export type SettingsChange = Schemas['Console.SettingsChange'];
export type SiteInfo = Schemas['SiteInfo'];
export type ReportSources = Schemas['Console.ReportSources'];
export type ReportSelections = Schemas['Console.ReportSelections'];
export type ReportCheckScope = Schemas['Console.ReportCheckScope'];
export type ReportStatus = Schemas['Console.ReportStatus'];
export type ReviewVerdict = Schemas['Console.ReviewVerdict'];
export type ReportReview = Schemas['Console.ReportReview'];
export type ReportDraftSummary = Schemas['Console.ReportDraftSummary'];
export type ReportDraft = Schemas['Console.ReportDraft'];
export type NewReport = Schemas['Console.NewReport'];
export type ReportEdit = Schemas['Console.ReportEdit'];
export type ReviewRequest = Schemas['Console.ReviewRequest'];
export type HuggingFaceUnreachableAnswer = Schemas['HuggingFaceUnreachableError'];

/*
 * What the console's lists ask for, as the pages' addresses keep it and the client sends it. A filter left unset is
 * undefined, and the request leaves it out; the search text is the text typed, empty for no search.
 */

/** The combinations a console page keeps to: a model's, or one model's in one harness; every combination when unset. */
export interface CombinationScope {
  /** A model's id */
  model?: string;

  /** A harness's id, within the model */
  harness?: string;
}

/** What the console's task list asks for: the filters and the page. */
export interface ConsoleTaskQuery {
  q: string;
  tag?: string;
  spread?: TaskSpread;
  order: TaskOrder;
  offset: number;
}

/** What a table of a task's file asks for: the file, the conditions as the spec's TableRowQuery writes them, and the page. */
export interface TableRowQuery {
  path: string;
  equals: string[];
  contains: string[];
  offset: number;
  limit: number;
}

/** What the console's run list asks for: the task and the combinations it keeps to, the filters and the page. */
export interface ConsoleRunQuery extends CombinationScope {
  q: string;

  /** A task's id */
  task?: string;
  tag?: string;
  countedOnly?: boolean;

  outcome?: RunOutcome;
  review?: ReviewFilter;
  offset: number;
}

/** What the event list of a run asks for. */
export interface RunEventQuery {
  kind?: RunEventKind;
  q: string;
  offset: number;
}

/** What a model's page asks for: one harness or all, the collection or the task it keeps to, the filters and the page. */
export interface ModelTaskQuery {
  harness?: string;

  /** The tag of the collection the page keeps to */
  tag?: string;

  /** The one task the page keeps to */
  task?: string;

  q: string;
  spread?: TaskSpread;
  order: TaskOrder;
  offset: number;
}

/** What a hunt's trial list asks for, with an optional exact run for returning to an earlier review. */
export interface HuntTrialQuery {
  facet?: string;
  verdict?: HuntVerdict | 'reviewed';
  source?: HuntSource;
  probe?: string;
  runId?: string;
  q?: string;
  offset: number;
}

/** What the changelog asks for: one benchmark or all, one kind of change or all, and the page. */
export interface ChangelogQuery {
  /** A benchmark's id */
  benchmark?: string;

  change?: RevisionChange;
  q?: string;
  offset: number;
}

/* The data files' formats, as spec/data.tsp declares them; only the mock server reads them. */
export type Catalog = Schemas['Data.Catalog'];
export type BenchmarkFile = Schemas['Data.BenchmarkFile'];
export type ConstructionMonitorFile = Schemas['Data.ConstructionMonitorFile'];
export type ScoringConfig = Schemas['Data.ScoringConfig'];
export type Aggregation = Schemas['Data.Aggregation'];
export type ScoringMetric = Schemas['Data.ScoringMetric'];
export type AnnotationCategoryRecord = Schemas['Data.AnnotationCategoryRecord'];
export type WorldLayerRecord = Schemas['Data.WorldLayerRecord'];
export type WorldFile = Schemas['Data.WorldFile'];
export type FootprintFile = Schemas['Data.FootprintFile'];
export type SignalsFile = Schemas['Data.SignalsFile'];
export type StepSpan = Schemas['Data.StepSpan'];
export type TaskRecord = Schemas['Data.TaskRecord'];
export type RevisionRecord = Schemas['Data.RevisionRecord'];
export type TaskFileRecord = Schemas['Data.TaskFileRecord'];
export type FileTagKindRecord = Schemas['Data.FileTagKindRecord'];
export type RunFact = Schemas['Data.RunFact'];
export type RunFile = Schemas['Data.RunFile'];
export type HuntRecord = Schemas['Data.HuntRecord'];
export type TrialRecord = Schemas['Data.TrialRecord'];
export type PublishedRelease = Schemas['Data.PublishedRelease'];
export type ReportDraftRecord = Schemas['Data.ReportDraftRecord'];
