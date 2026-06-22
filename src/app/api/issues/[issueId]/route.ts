import { NextResponse } from "next/server";
import { selectIssue } from "@/lib/store";

export async function PATCH(_: Request, context: { params: Promise<{ issueId: string }> }) {
  const { issueId } = await context.params;
  return NextResponse.json(await selectIssue(issueId));
}
