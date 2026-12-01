import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { runningPid } from "./state.ts";
import type { Status, WorkerChange } from "./types.ts";

const controlDir = (state: string, { run, pid }: Pick<Status, "run" | "pid">) =>
  join(state, "runs", run, `workers-${pid}`);

/** The loop, not the page or CLI, decides whether the slot is still safe to remove. */
export async function requestWorkerChange(
  state: string,
  change: WorkerChange,
  expected?: Pick<Status, "run" | "pid">,
): Promise<void> {
  if (
    !(change.action === "add" || change.action === "remove") ||
    !change.id ||
    typeof change.id !== "string"
  )
    throw new Error("Specify a preset to add or a worker to remove");
  const path = join(state, "status.json");
  const pid = runningPid(state);
  if (!pid || !existsSync(path)) throw new Error("The factory is off");
  const status: Status = JSON.parse(readFileSync(path, "utf8"));
  if (status.pid !== pid || (expected && (expected.run !== status.run || expected.pid !== pid)))
    throw new Error("The factory run changed; try again");
  if (status.stopping) throw new Error("The factory is turning off");
  const dir = controlDir(state, status);
  if (!existsSync(dir)) throw new Error("This run isn't ready for worker changes");
  const base = join(dir, randomUUID());
  const request = `${base}.request`;
  const reply = `${base}.reply`;
  try {
    writeFileSync(`${base}.tmp`, JSON.stringify(change));
    renameSync(`${base}.tmp`, request);
    const until = Date.now() + 5000;
    do {
      if (existsSync(reply)) {
        const { error } = JSON.parse(readFileSync(reply, "utf8"));
        if (error) throw new Error(error);
        return;
      }
      if (runningPid(state) !== pid) throw new Error("The factory run ended");
      await new Promise((resolve) => setTimeout(resolve, 50));
    } while (Date.now() < until);
    throw new Error("The run didn't respond; check the workers before trying again");
  } finally {
    for (const file of [request, reply, `${base}.tmp`]) rmSync(file, { force: true });
  }
}

/** Serve requests even when all workers are busy or waiting on a usage reset. */
export function watchWorkerChanges(
  state: string,
  run: string,
  change: (request: WorkerChange) => void,
): () => void {
  const dir = controlDir(state, { run, pid: process.pid });
  mkdirSync(dir, { recursive: true });
  const timer = setInterval(() => {
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".request")) continue;
      const request = join(dir, file);
      let error: string | undefined;
      try {
        change(JSON.parse(readFileSync(request, "utf8")));
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") continue;
        error = (err as Error).message;
      }
      rmSync(request, { force: true });
      const reply = join(dir, file.replace(/\.request$/, ".reply"));
      writeFileSync(`${reply}.tmp`, JSON.stringify({ error }));
      renameSync(`${reply}.tmp`, reply);
    }
  }, 200);
  return () => clearInterval(timer);
}
