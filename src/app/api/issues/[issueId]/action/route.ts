import "@/lib/env";
import { NextResponse } from "next/server";
import { z } from "zod";
import { runIssue } from "@/lib/runner";
import { readState, updateIssue } from "@/lib/store";

const actionSchema = z.object({
  action: z.enum(["start", "reject", "retry"]),
  reason: z.string().optional()
});

export async function POST(request: Request, context: { params: Promise<{ issueId: string }> }) {
  const { issueId } = await context.params;
  const { action, reason } = actionSchema.parse(await request.json());
  const state = await readState();
  const issue = state.issues.find((candidate) => candidate.id === issueId);
  if (!issue) return NextResponse.json({ error: "Issue not found" }, { status: 404 });
  const app = state.apps.find((candidate) => candidate.id === issue.appId);
  if (!app) return NextResponse.json({ error: "App not found" }, { status: 404 });

  if (action === "reject") {
    return NextResponse.json(await updateIssue(issueId, { status: "rejected", rejectionReason: reason || "Rejected manually" }));
  }

  if (action === "retry") {
    await updateIssue(issueId, { status: "incoming", progress: 0, rejectionReason: undefined });
    return NextResponse.json(await readState());
  }

  await runIssue(app, issue);
  return NextResponse.json(await readState());
}
