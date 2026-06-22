export type IssueStatus = "incoming" | "in_progress" | "rejected" | "success";
export type Severity = "low" | "medium" | "high" | "crash";
export type Platform = "ios" | "android" | "flutter" | "web" | "unknown";
export type AgentProvider = "codex" | "claude";
export type CrashSource = "fixture" | "bigquery" | "rest";

export type AppConfig = {
  id: string;
  name: string;
  icon: string;
  enabled: boolean;
  crashSource: CrashSource;
  firebaseProjectId: string;
  firebaseAppId: string;
  bigQueryTable?: string;
  knownIssueNames?: string[];
  repoPath: string;
  repoOwner: string;
  repoName: string;
  baseBranch: string;
  provider: AgentProvider;
  testCommand?: string;
};

export type ScheduleSettings = {
  enabled: boolean;
  timezone: string;
  startTime: string;
  endTime: string;
  days: string[];
  pollSeconds: number;
  maxIssuesPerRun: number;
  dryRun: boolean;
};

export type RunnerStatus = {
  state: "idle" | "running" | "paused" | "error";
  activeIssueId?: string;
  activeAppId?: string;
  lastRunAt?: string;
  nextRunHint?: string;
  message: string;
};

export type CrashIssue = {
  id: string;
  appId: string;
  externalId: string;
  firebaseName?: string;
  title: string;
  subtitle?: string;
  severity: Severity;
  platform: Platform;
  eventCount: number;
  affectedUsers?: number;
  firstSeen?: string;
  lastSeen: string;
  repo: string;
  baseBranch: string;
  fixBranch?: string;
  status: IssueStatus;
  provider: AgentProvider;
  progress: number;
  rejectionReason?: string;
  prUrl?: string;
  prNumber?: number;
  commitSha?: string;
  selected: boolean;
  stackTrace: string;
  logs: string[];
  plannedSteps: WorkflowStep[];
  createdAt: string;
  updatedAt: string;
};

export type WorkflowStep = {
  label: string;
  status: "pending" | "active" | "done" | "failed";
};

export type AppState = {
  apps: AppConfig[];
  issues: CrashIssue[];
  settings: ScheduleSettings;
  runner: RunnerStatus;
};

export type CrashIssueInput = Omit<
  CrashIssue,
  "id" | "status" | "provider" | "progress" | "selected" | "logs" | "plannedSteps" | "createdAt" | "updatedAt"
>;
