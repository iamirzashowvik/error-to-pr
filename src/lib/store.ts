import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { seedState, defaultWorkflowSteps } from "./seed";
import { AppConfig, AppState, CrashIssue, CrashIssueInput, RunnerStatus, ScheduleSettings } from "./types";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "db.json");

let writeQueue = Promise.resolve();

async function ensureDb() {
  await mkdir(dataDir, { recursive: true });
  try {
    await readFile(dbPath, "utf8");
  } catch {
    await writeFile(dbPath, JSON.stringify(seedState, null, 2), "utf8");
  }
}

export async function readState(): Promise<AppState> {
  await ensureDb();
  const raw = await readFile(dbPath, "utf8");
  return JSON.parse(raw) as AppState;
}

export async function writeState(next: AppState): Promise<AppState> {
  writeQueue = writeQueue.then(async () => {
    await ensureDb();
    await writeFile(dbPath, JSON.stringify(next, null, 2), "utf8");
  });
  await writeQueue;
  return next;
}

export async function updateState(mutator: (state: AppState) => AppState | void): Promise<AppState> {
  const current = await readState();
  const result = mutator(current) ?? current;
  return writeState(result);
}

export async function addApp(input: Omit<AppConfig, "id">): Promise<AppState> {
  return updateState((state) => {
    state.apps.push({ ...input, id: `app_${nanoid(8)}` });
  });
}

export async function updateSettings(input: Partial<ScheduleSettings>): Promise<AppState> {
  return updateState((state) => {
    state.settings = { ...state.settings, ...input };
  });
}

export async function upsertIssues(app: AppConfig, inputs: CrashIssueInput[]): Promise<AppState> {
  const now = new Date().toISOString();
  return updateState((state) => {
    for (const input of inputs) {
      const existing = state.issues.find((issue) => issue.appId === app.id && issue.externalId === input.externalId);
      if (existing) {
        existing.title = input.title;
        existing.subtitle = input.subtitle;
        existing.severity = input.severity;
        existing.platform = input.platform;
        existing.eventCount = input.eventCount;
        existing.affectedUsers = input.affectedUsers;
        existing.lastSeen = input.lastSeen;
        existing.stackTrace = input.stackTrace;
        existing.updatedAt = now;
        continue;
      }

      state.issues.unshift({
        ...input,
        id: `issue_${nanoid(10)}`,
        status: "incoming",
        provider: app.provider,
        progress: 0,
        selected: state.issues.every((issue) => !issue.selected),
        logs: [`[${new Date().toLocaleTimeString()}] Imported from ${app.crashSource}`],
        plannedSteps: defaultWorkflowSteps(),
        createdAt: now,
        updatedAt: now
      });
    }
  });
}

export async function selectIssue(issueId: string): Promise<AppState> {
  return updateState((state) => {
    state.issues = state.issues.map((issue) => ({ ...issue, selected: issue.id === issueId }));
  });
}

export async function setRunner(runner: Partial<RunnerStatus>): Promise<AppState> {
  return updateState((state) => {
    state.runner = { ...state.runner, ...runner };
  });
}

export async function appendIssueLog(issueId: string, message: string): Promise<AppState> {
  return updateState((state) => {
    const issue = state.issues.find((candidate) => candidate.id === issueId);
    if (!issue) return;
    issue.logs.push(`[${new Date().toLocaleTimeString()}] ${message}`);
    issue.updatedAt = new Date().toISOString();
  });
}

export async function updateIssue(issueId: string, patch: Partial<CrashIssue>): Promise<AppState> {
  return updateState((state) => {
    const issue = state.issues.find((candidate) => candidate.id === issueId);
    if (!issue) return;
    Object.assign(issue, patch, { updatedAt: new Date().toISOString() });
  });
}
