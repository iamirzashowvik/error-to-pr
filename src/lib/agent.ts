import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { execCommand } from "./exec";
import { AppConfig, CrashIssue } from "./types";

export async function createPromptFile(app: AppConfig, issue: CrashIssue, branch: string) {
  const dir = path.join(app.repoPath, ".error-to-pr", "tasks");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${issue.externalId}.md`);
  const prompt = [
    `You are fixing a Firebase Crashlytics issue for ${app.name}.`,
    "",
    "Rules:",
    "- Inspect the repository before editing.",
    "- Make the smallest safe fix.",
    "- Add or update tests when the repo has a clear test pattern.",
    "- Do not touch unrelated files.",
    "- Leave a concise summary of changed files.",
    "",
    `Repository: ${issue.repo}`,
    `Base branch: ${app.baseBranch}`,
    `Work branch: ${branch}`,
    `Platform: ${issue.platform}`,
    `Severity: ${issue.severity}`,
    `Events: ${issue.eventCount}`,
    `Last seen: ${issue.lastSeen}`,
    "",
    `Crash title: ${issue.title}`,
    issue.subtitle ? `Subtitle: ${issue.subtitle}` : "",
    "",
    "Stack trace / context:",
    "```",
    issue.stackTrace,
    "```"
  ]
    .filter(Boolean)
    .join("\n");

  await writeFile(file, prompt, "utf8");
  return { file, prompt };
}

export async function runAgent(app: AppConfig, issue: CrashIssue, branch: string) {
  const { file, prompt } = await createPromptFile(app, issue, branch);
  const template = app.provider === "codex" ? process.env.CODEX_COMMAND_TEMPLATE : process.env.CLAUDE_COMMAND_TEMPLATE;
  if (!template) {
    throw new Error(`${app.provider} command template is missing`);
  }

  const command = template
    .replaceAll("{{promptFile}}", file)
    .replaceAll("{{prompt}}", prompt.replaceAll('"', '\\"'))
    .replaceAll("{{branch}}", branch)
    .replaceAll("{{issueId}}", issue.externalId);

  return execCommand(command, app.repoPath);
}
