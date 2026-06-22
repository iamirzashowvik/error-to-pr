import { NextResponse } from "next/server";
import { z } from "zod";
import { updateSettings } from "@/lib/store";

const settingsSchema = z.object({
  enabled: z.boolean().optional(),
  timezone: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  days: z.array(z.string()).optional(),
  pollSeconds: z.number().int().min(30).optional(),
  maxIssuesPerRun: z.number().int().min(1).max(10).optional(),
  dryRun: z.boolean().optional()
});

export async function PATCH(request: Request) {
  const body = settingsSchema.parse(await request.json());
  return NextResponse.json(await updateSettings(body));
}
