import "./lib/env";
import { ingestAllApps, runNextIssue } from "./lib/runner";
import { isInsideSchedule, nextRunHint } from "./lib/schedule";
import { readState, setRunner } from "./lib/store";

async function tick() {
  const state = await readState();
  const hint = nextRunHint(state.settings);
  if (!isInsideSchedule(state.settings)) {
    await setRunner({ state: "paused", message: `Outside schedule window. Next active window: ${hint}`, nextRunHint: hint });
    return;
  }

  await setRunner({ state: "running", message: "Ingesting Crashlytics issues.", nextRunHint: hint });
  await ingestAllApps();

  for (let index = 0; index < state.settings.maxIssuesPerRun; index += 1) {
    await runNextIssue();
  }
}

async function main() {
  const state = await readState();
  const interval = Math.max(30, state.settings.pollSeconds) * 1000;
  await setRunner({ state: "idle", message: `Worker started. Polling every ${interval / 1000}s.` });
  await tick();
  setInterval(() => {
    tick().catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      void setRunner({ state: "error", message });
      console.error(error);
    });
  }, interval);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
