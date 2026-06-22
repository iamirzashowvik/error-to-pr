import { NextResponse } from "next/server";
import { z } from "zod";
import { addApp } from "@/lib/store";

const appSchema = z.object({
  name: z.string().min(2),
  icon: z.string().default("app"),
  enabled: z.boolean().default(true),
  crashSource: z.enum(["fixture", "bigquery", "rest"]).default("fixture"),
  firebaseProjectId: z.string().default(""),
  firebaseAppId: z.string().default(""),
  bigQueryTable: z.string().optional(),
  knownIssueNames: z.array(z.string()).optional(),
  repoPath: z.string().min(1),
  repoOwner: z.string().min(1),
  repoName: z.string().min(1),
  baseBranch: z.string().default("main"),
  provider: z.enum(["codex", "claude"]).default("codex"),
  testCommand: z.string().optional()
});

export async function POST(request: Request) {
  const body = appSchema.parse(await request.json());
  return NextResponse.json(await addApp(body));
}
