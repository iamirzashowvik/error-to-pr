# Error to PR

Local Jira-style automation for turning Firebase Crashlytics issues into GitHub pull requests with Codex or Claude.

## What it does

- Runs on your machine as a Next.js dashboard plus a TypeScript worker.
- Tracks multiple apps/projects.
- Shows four states: Incoming, In Progress, Rejected, Success.
- Pulls Crashlytics data from Firebase BigQuery export, fixture data, or a configured REST issue list.
- Creates a fresh branch from the target repo base branch.
- Runs Codex or Claude through a configurable command template.
- Commits, pushes, and opens a GitHub PR with `gh`.
- Respects a local schedule window such as `22:00` to `04:00`.

## Start

```bash
cp .env.example .env.local
npm run local
```

Open [http://localhost:3000](http://localhost:3000).

The default seed is dry-run friendly, so you can record a demo or social post before connecting real Firebase/GitHub credentials.

## Real project setup

1. Add each app in the dashboard with its local repository path, base branch, Firebase project ID, Firebase app ID, and GitHub owner/repo.
2. Set `Crash source` to `bigquery` after enabling Firebase Crashlytics BigQuery export.
3. Confirm `gh auth status` works in every target repo.
4. Set `ERROR_TO_PR_DRY_RUN=false`.
5. Adjust `CODEX_COMMAND_TEMPLATE` or `CLAUDE_COMMAND_TEMPLATE` for the CLI you prefer.

Detailed Firebase/env setup is in [docs/FIREBASE_CRASHLYTICS_SETUP.md](docs/FIREBASE_CRASHLYTICS_SETUP.md).

Firebase's Crashlytics REST API currently exposes issue get/patch and event/report resources, but not a broad "list all issues" endpoint. For fully automatic discovery, use Crashlytics BigQuery export.
