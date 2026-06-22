import { AppState } from "./types";

const now = new Date();
const minsAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();

export const seedState: AppState = {
  apps: [
    {
      id: "app_acme_shop",
      name: "Acme Shopping",
      icon: "cart",
      enabled: true,
      crashSource: "fixture",
      firebaseProjectId: "acme-prod",
      firebaseAppId: "1:1234567890:ios:shopping",
      repoPath: "/Users/mirzashowvik/Projects/acme-shopping",
      repoOwner: "acme",
      repoName: "mobile-app",
      baseBranch: "main",
      provider: "codex",
      testCommand: "npm test"
    },
    {
      id: "app_acme_driver",
      name: "Acme Driver",
      icon: "car",
      enabled: true,
      crashSource: "fixture",
      firebaseProjectId: "acme-prod",
      firebaseAppId: "1:1234567890:android:driver",
      repoPath: "/Users/mirzashowvik/Projects/acme-driver",
      repoOwner: "acme",
      repoName: "driver-app",
      baseBranch: "develop",
      provider: "claude",
      testCommand: "./gradlew test"
    }
  ],
  issues: [
    {
      id: "issue_null_operator",
      appId: "app_acme_shop",
      externalId: "crashlytics-ios-null-operator",
      firebaseName: "projects/acme-prod/apps/1:1234567890:ios:shopping/issues/abc123",
      title: "Null check operator used on a null value",
      subtitle: "CheckoutViewModel.submitOrder",
      severity: "crash",
      platform: "ios",
      eventCount: 1200,
      affectedUsers: 318,
      firstSeen: minsAgo(8600),
      lastSeen: minsAgo(2),
      repo: "acme/mobile-app",
      baseBranch: "main",
      status: "incoming",
      provider: "codex",
      progress: 0,
      selected: true,
      stackTrace:
        "Fatal error: Unexpectedly found nil while unwrapping an Optional value\nCheckoutViewModel.submitOrder(order:) CheckoutViewModel.swift:184\nCheckoutScreen.confirm() CheckoutScreen.swift:62",
      logs: ["[seed] Imported from Crashlytics fixture", "[seed] Waiting for schedule window"],
      plannedSteps: defaultWorkflowSteps(),
      createdAt: minsAgo(70),
      updatedAt: minsAgo(2)
    },
    {
      id: "issue_getter_length",
      appId: "app_acme_driver",
      externalId: "crashlytics-android-length-null",
      title: "NoSuchMethodError: getter 'length' was called on null",
      subtitle: "RouteParser.parseDeepLink",
      severity: "high",
      platform: "android",
      eventCount: 842,
      affectedUsers: 204,
      firstSeen: minsAgo(9400),
      lastSeen: minsAgo(5),
      repo: "acme/driver-app",
      baseBranch: "develop",
      status: "in_progress",
      provider: "claude",
      progress: 62,
      fixBranch: "error-to-pr/crashlytics-android-length-null",
      selected: false,
      stackTrace:
        "NoSuchMethodError: The getter 'length' was called on null\nRouteParser.parseDeepLink route_parser.dart:44\nAppRouter.onGenerateRoute app_router.dart:90",
      logs: [
        "[09:14:03] Agent claude started",
        "[09:14:12] Branch created: error-to-pr/crashlytics-android-length-null",
        "[09:16:43] Implementing guard and regression test"
      ],
      plannedSteps: [
        { label: "Reproduce crash locally", status: "done" },
        { label: "Identify root cause", status: "done" },
        { label: "Implement fix", status: "active" },
        { label: "Add/update tests", status: "pending" },
        { label: "Run checks", status: "pending" },
        { label: "Open pull request", status: "pending" }
      ],
      createdAt: minsAgo(65),
      updatedAt: minsAgo(4)
    },
    {
      id: "issue_db_locked",
      appId: "app_acme_shop",
      externalId: "crashlytics-db-locked",
      title: "DatabaseException: database is locked",
      subtitle: "LocalCartStore.persist",
      severity: "medium",
      platform: "ios",
      eventCount: 177,
      affectedUsers: 46,
      firstSeen: minsAgo(6000),
      lastSeen: minsAgo(60),
      repo: "acme/mobile-app",
      baseBranch: "main",
      status: "rejected",
      provider: "codex",
      progress: 0,
      rejectionReason: "Risky migration detected; needs manual owner review",
      selected: false,
      stackTrace: "SQLiteBusyException: database is locked\nLocalCartStore.persist CartStore.swift:219",
      logs: ["[08:20:11] Rejected by policy: migration touched encrypted storage"],
      plannedSteps: defaultWorkflowSteps("failed"),
      createdAt: minsAgo(95),
      updatedAt: minsAgo(32)
    },
    {
      id: "issue_format_exception",
      appId: "app_acme_driver",
      externalId: "crashlytics-format-exception",
      title: "Unhandled exception: FormatException",
      subtitle: "PriceFormatter.parse",
      severity: "low",
      platform: "android",
      eventCount: 128,
      affectedUsers: 22,
      firstSeen: minsAgo(9000),
      lastSeen: minsAgo(180),
      repo: "acme/driver-app",
      baseBranch: "develop",
      status: "success",
      provider: "codex",
      progress: 100,
      fixBranch: "error-to-pr/crashlytics-format-exception",
      prUrl: "https://github.com/acme/driver-app/pull/128",
      prNumber: 128,
      commitSha: "a1b2c3d",
      selected: false,
      stackTrace: "FormatException: Invalid radix-10 number\nPriceFormatter.parse price_formatter.kt:31",
      logs: ["[04:15:22] Tests passed", "[04:16:02] Pull request opened: #128"],
      plannedSteps: defaultWorkflowSteps("done"),
      createdAt: minsAgo(420),
      updatedAt: minsAgo(160)
    }
  ],
  settings: {
    enabled: true,
    timezone: "Asia/Dhaka",
    startTime: "22:00",
    endTime: "04:00",
    days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    pollSeconds: Number(process.env.ERROR_TO_PR_POLL_SECONDS ?? 300),
    maxIssuesPerRun: Number(process.env.ERROR_TO_PR_MAX_ISSUES_PER_RUN ?? 1),
    dryRun: process.env.ERROR_TO_PR_DRY_RUN !== "false"
  },
  runner: {
    state: "paused",
    message: "Inside dashboard seed mode. Start the worker with npm run worker."
  }
};

export function defaultWorkflowSteps(force?: "done" | "failed") {
  const labels = [
    "Reproduce crash locally",
    "Identify root cause",
    "Implement fix",
    "Add/update tests",
    "Run checks",
    "Commit and push branch",
    "Open pull request"
  ];
  return labels.map((label) => ({
    label,
    status: force === "done" ? "done" : force === "failed" ? "failed" : "pending"
  })) as AppState["issues"][number]["plannedSteps"];
}
