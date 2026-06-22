import { fetchCrashIssues } from "./crashlytics";
import { execCommand } from "./exec";
import { runAgent } from "./agent";
import { branchName, commitPushAndPr, prepareBranch } from "./github";
import { appendIssueLog, readState, setRunner, updateIssue, upsertIssues } from "./store";
import { AppConfig, CrashIssue } from "./types";

export async function ingestAllApps() {
  const state = await readState();
  for (const app of state.apps.filter((candidate) => candidate.enabled)) {
    try {
      const issues = await fetchCrashIssues(app);
      await upsertIssues(app, issues);
    } catch (error) {
      await setRunner({ state: "error", message: error instanceof Error ? error.message : String(error) });
    }
  }
}

export async function runNextIssue() {
  const state = await readState();
  const issue = state.issues
    .filter((candidate) => candidate.status === "incoming")
    .sort((a, b) => b.eventCount - a.eventCount)[0];
  if (!issue) {
    await setRunner({ state: "idle", message: "No incoming issues.", lastRunAt: new Date().toISOString() });
    return;
  }

  const app = state.apps.find((candidate) => candidate.id === issue.appId);
  if (!app) throw new Error(`Missing app for issue ${issue.id}`);

  await runIssue(app, issue);
}

export async function runIssue(app: AppConfig, issue: CrashIssue) {
  const dryRun = (await readState()).settings.dryRun;
  const branch = branchName(issue);
  await setRunner({ state: "running", activeIssueId: issue.id, activeAppId: app.id, message: `Running ${app.provider} on ${issue.title}` });
  await updateIssue(issue.id, {
    status: "in_progress",
    progress: 8,
    provider: app.provider,
    fixBranch: branch,
    plannedSteps: markStep(issue, 0, "active")
  });
  await appendIssueLog(issue.id, `Agent ${app.provider} started`);

  try {
    if (dryRun) {
      await dryRunIssue(app, issue, branch);
    } else {
      await appendIssueLog(issue.id, `Preparing branch ${branch}`);
      await prepareBranch(app, branch);
      await updateIssue(issue.id, { progress: 22, plannedSteps: markStep(issue, 1, "active") });

      await appendIssueLog(issue.id, "Running AI agent");
      const agent = await runAgent(app, issue, branch);
      await appendIssueLog(issue.id, agent.stdout || agent.stderr || "Agent finished");
      if (agent.code !== 0) throw new Error(agent.stderr || "Agent command failed");
      await updateIssue(issue.id, { progress: 68, plannedSteps: markStep(issue, 3, "active") });

      if (app.testCommand) {
        await appendIssueLog(issue.id, `Running checks: ${app.testCommand}`);
        const tests = await execCommand(app.testCommand, app.repoPath);
        await appendIssueLog(issue.id, tests.stdout || tests.stderr || "Checks finished");
        if (tests.code !== 0) throw new Error(tests.stderr || "Checks failed");
      }

      await updateIssue(issue.id, { progress: 84, plannedSteps: markStep(issue, 5, "active") });
      const prUrl = await commitPushAndPr(app, issue, branch);
      await updateIssue(issue.id, {
        status: "success",
        progress: 100,
        prUrl,
        plannedSteps: issue.plannedSteps.map((step) => ({ ...step, status: "done" }))
      });
      await appendIssueLog(issue.id, `Pull request opened: ${prUrl}`);
    }

    await setRunner({ state: "idle", activeIssueId: undefined, activeAppId: undefined, message: "Run completed.", lastRunAt: new Date().toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await appendIssueLog(issue.id, `Rejected: ${message}`);
    await updateIssue(issue.id, {
      status: "rejected",
      progress: 0,
      rejectionReason: message,
      plannedSteps: issue.plannedSteps.map((step) => (step.status === "done" ? step : { ...step, status: "failed" }))
    });
    await setRunner({ state: "error", activeIssueId: undefined, activeAppId: undefined, message, lastRunAt: new Date().toISOString() });
  }
}

async function dryRunIssue(app: AppConfig, issue: CrashIssue, branch: string) {
  const steps = [
    "Cloning latest base branch",
    "Reading crash context and stack trace",
    "Identifying likely failing module",
    "Writing minimal fix",
    "Running repository checks",
    "Pushing branch",
    "Creating pull request"
  ];

  for (let index = 0; index < steps.length; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 450));
    await appendIssueLog(issue.id, `[dry-run] ${steps[index]}`);
    await updateIssue(issue.id, {
      progress: Math.min(94, 14 + index * 12),
      plannedSteps: issue.plannedSteps.map((step, stepIndex) => ({
        ...step,
        status: stepIndex < index ? "done" : stepIndex === index ? "active" : "pending"
      }))
    });
  }

  await updateIssue(issue.id, {
    status: "success",
    progress: 100,
    fixBranch: branch,
    prUrl: `https://github.com/${app.repoOwner}/${app.repoName}/pull/dry-run-${Date.now()}`,
    plannedSteps: issue.plannedSteps.map((step) => ({ ...step, status: "done" }))
  });
  await appendIssueLog(issue.id, "[dry-run] Pull request created");
}

function markStep(issue: CrashIssue, activeIndex: number, status: "active" | "done" | "failed") {
  return issue.plannedSteps.map((step, index) => ({
    ...step,
    status: index < activeIndex ? "done" : index === activeIndex ? status : step.status
  }));
}
