import { execCommand } from "./exec";
import { AppConfig, CrashIssueInput, Severity } from "./types";

type BigQueryRow = {
  issue_id?: string;
  issueId?: string;
  title?: string;
  exception_title?: string;
  exception_type?: string;
  message?: string;
  platform?: string;
  event_count?: string | number;
  affected_users?: string | number;
  last_seen?: string;
  first_seen?: string;
  stack_trace?: string;
  severity?: Severity;
};

export async function fetchCrashIssues(app: AppConfig): Promise<CrashIssueInput[]> {
  if (app.crashSource === "fixture") return fixtureIssues(app);
  if (app.crashSource === "bigquery") return fetchFromBigQuery(app);
  return fetchFromRestKnownIssues(app);
}

async function fetchFromBigQuery(app: AppConfig): Promise<CrashIssueInput[]> {
  if (!app.bigQueryTable) {
    throw new Error(`${app.name} needs a BigQuery table like project.firebase_crashlytics.com_example_app_ANDROID`);
  }

  const query = `
    SELECT
      COALESCE(issue_id, issue_title, exception_type) AS issue_id,
      COALESCE(issue_title, exception_type, 'Crashlytics issue') AS title,
      ANY_VALUE(exception_message) AS message,
      ANY_VALUE(platform) AS platform,
      COUNT(1) AS event_count,
      COUNT(DISTINCT user.id) AS affected_users,
      MIN(event_timestamp) AS first_seen,
      MAX(event_timestamp) AS last_seen,
      STRING_AGG(CAST(exception_frames AS STRING), '\\n' LIMIT 20) AS stack_trace
    FROM \`${app.bigQueryTable}\`
    WHERE event_timestamp >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 7 DAY)
    GROUP BY issue_id, title
    ORDER BY event_count DESC
    LIMIT 20
  `.replace(/\s+/g, " ");

  const result = await execCommand(`bq query --format=json --use_legacy_sql=false ${JSON.stringify(query)}`, process.cwd());
  if (result.code !== 0) {
    throw new Error(result.stderr || result.stdout || "bq query failed");
  }

  const rows = JSON.parse(result.stdout || "[]") as BigQueryRow[];
  return rows.map((row) => normalizeRow(app, row));
}

async function fetchFromRestKnownIssues(app: AppConfig): Promise<CrashIssueInput[]> {
  if (!app.knownIssueNames?.length) {
    throw new Error(
      `${app.name} is in REST mode, but Firebase Crashlytics REST does not provide a broad issue-list endpoint. Add knownIssueNames or switch to BigQuery.`
    );
  }

  const tokenResult = await execCommand("gcloud auth application-default print-access-token", process.cwd());
  if (tokenResult.code !== 0) throw new Error(tokenResult.stderr || "Could not read Google access token");
  const token = tokenResult.stdout.trim();

  const issues = await Promise.all(
    app.knownIssueNames.map(async (name) => {
      const response = await fetch(`https://firebasecrashlytics.googleapis.com/v1alpha/${name}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error(`Crashlytics REST ${response.status}: ${await response.text()}`);
      const issue = (await response.json()) as Record<string, unknown>;
      return normalizeRow(app, {
        issue_id: String(issue.name ?? name).split("/").pop(),
        title: String(issue.title ?? issue.subtitle ?? "Crashlytics issue"),
        message: String(issue.subtitle ?? ""),
        platform: "unknown",
        event_count: Number(issue.eventCount ?? 0),
        last_seen: String(issue.updateTime ?? new Date().toISOString()),
        stack_trace: JSON.stringify(issue, null, 2)
      });
    })
  );

  return issues;
}

function normalizeRow(app: AppConfig, row: BigQueryRow): CrashIssueInput {
  const eventCount = Number(row.event_count ?? 0);
  const title = row.title ?? row.exception_title ?? row.exception_type ?? "Crashlytics issue";
  return {
    appId: app.id,
    externalId: String(row.issue_id ?? row.issueId ?? title).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80),
    title,
    subtitle: row.message,
    severity: row.severity ?? severityFromCount(eventCount),
    platform: normalizePlatform(row.platform),
    eventCount,
    affectedUsers: Number(row.affected_users ?? 0),
    firstSeen: row.first_seen,
    lastSeen: row.last_seen ?? new Date().toISOString(),
    repo: `${app.repoOwner}/${app.repoName}`,
    baseBranch: app.baseBranch,
    stackTrace: row.stack_trace ?? row.message ?? title
  };
}

function severityFromCount(count: number): Severity {
  if (count >= 1000) return "crash";
  if (count >= 500) return "high";
  if (count >= 100) return "medium";
  return "low";
}

function normalizePlatform(platform?: string) {
  const value = platform?.toLowerCase() ?? "";
  if (value.includes("ios")) return "ios";
  if (value.includes("android")) return "android";
  if (value.includes("flutter")) return "flutter";
  if (value.includes("web")) return "web";
  return "unknown";
}

function fixtureIssues(app: AppConfig): CrashIssueInput[] {
  const suffix = app.id.includes("driver") ? "driver" : "shopping";
  return [
    {
      appId: app.id,
      externalId: `fixture-${suffix}-race-condition`,
      title: suffix === "driver" ? "PlatformException(channel-error, Unable to establish connection)" : "Index out of range: index 5, length 5",
      subtitle: suffix === "driver" ? "LocationBridge.subscribe" : "CartSummary.renderLineItem",
      severity: suffix === "driver" ? "high" : "medium",
      platform: suffix === "driver" ? "android" : "ios",
      eventCount: suffix === "driver" ? 311 : 532,
      affectedUsers: suffix === "driver" ? 77 : 120,
      firstSeen: new Date(Date.now() - 5 * 24 * 60 * 60_000).toISOString(),
      lastSeen: new Date(Date.now() - 12 * 60_000).toISOString(),
      repo: `${app.repoOwner}/${app.repoName}`,
      baseBranch: app.baseBranch,
      stackTrace:
        suffix === "driver"
          ? "PlatformException(channel-error)\nLocationBridge.subscribe LocationBridge.kt:88"
          : "RangeError: index out of bounds\nCartSummary.renderLineItem CartSummary.swift:52"
    }
  ];
}
