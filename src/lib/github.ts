import { execCommand } from "./exec";
import { AppConfig, CrashIssue } from "./types";

export function branchName(issue: CrashIssue) {
  return `error-to-pr/${issue.externalId}`.toLowerCase().replace(/[^a-z0-9/_-]+/g, "-").slice(0, 96);
}

export async function prepareBranch(app: AppConfig, branch: string) {
  const remote = process.env.GITHUB_REMOTE ?? "origin";
  const commands = [
    `git fetch ${remote} ${app.baseBranch}`,
    `git checkout ${app.baseBranch}`,
    `git pull --ff-only ${remote} ${app.baseBranch}`,
    `git checkout -B ${branch}`
  ];
  for (const command of commands) {
    const result = await execCommand(command, app.repoPath);
    if (result.code !== 0) throw new Error(result.stderr || result.stdout || `${command} failed`);
  }
}

export async function commitPushAndPr(app: AppConfig, issue: CrashIssue, branch: string) {
  const remote = process.env.GITHUB_REMOTE ?? "origin";
  const status = await execCommand("git status --porcelain", app.repoPath);
  if (!status.stdout.trim()) {
    throw new Error("Agent finished without repository changes");
  }

  const commands = [
    "git add -A",
    `git commit -m ${JSON.stringify(`Fix Crashlytics issue: ${issue.title}`)}`,
    `git push -u ${remote} ${branch}`
  ];
  for (const command of commands) {
    const result = await execCommand(command, app.repoPath);
    if (result.code !== 0) throw new Error(result.stderr || result.stdout || `${command} failed`);
  }

  const body = [
    `Automated Crashlytics fix for ${app.name}.`,
    "",
    `Issue: ${issue.title}`,
    `Severity: ${issue.severity}`,
    `Events: ${issue.eventCount}`,
    `Provider: ${issue.provider}`,
    "",
    "Generated locally by Error to PR."
  ].join("\n");

  const pr = await execCommand(
    `gh pr create --base ${app.baseBranch} --head ${branch} --title ${JSON.stringify(`Fix Crashlytics: ${issue.title}`)} --body ${JSON.stringify(body)}`,
    app.repoPath
  );
  if (pr.code !== 0) throw new Error(pr.stderr || pr.stdout || "gh pr create failed");

  return pr.stdout.trim();
}
