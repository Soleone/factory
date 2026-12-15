import { spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readJobs, record } from "./jobs.ts";
import { readLive, writeLive } from "./loop.ts";
import { jobProcesses, killJob } from "./processes.ts";
import { alive, pidPath, resumePath, runningPid } from "./state.ts";
import type { Status } from "./types.ts";

export const logPath = (state: string) => join(state, "factory.log");

/** `factory run <args>` in the background, outliving this process and whoever started it. */
export function turnOn(state: string, args: string[]): number {
  const pid = runningPid(state);
  if (pid) throw new Error(`already on (pid ${pid})`);
  const log = openSync(logPath(state), "a");
  // argv[1] is this CLI, whether it runs from dist or, under pn dev, from source.
  const child = spawn(process.execPath, [process.argv[1], "run", ...args], {
    detached: true,
    stdio: ["ignore", log, log],
  });
  child.unref();
  writeFileSync(pidPath(state), `${child.pid}\n`);
  return child.pid!;
}

/**
 * Stops the run from starting new work; it ends once its running attempts finish and are recorded.
 * With kill, their agents get SIGTERM, then SIGKILL after 10 seconds, their jobs go back to the
 * queue, and this waits for the run to end. Returns the run's pid, if one was running.
 */
export async function turnOff(state: string, kill = false): Promise<number | undefined> {
  const pid = runningPid(state);
  if (!pid) return undefined;
  process.kill(pid, kill ? "SIGINT" : "SIGTERM");
  if (!kill) return pid;
  for (let waited = 0; alive(pid); waited++) {
    if (waited === 60) throw new Error(`pid ${pid} is still running after 30 seconds`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  rmSync(pidPath(state), { force: true });
  return pid;
}

/** What the run says it does, while one is on. */
function runStatus(state: string): Status | undefined {
  const path = join(state, "status.json");
  return runningPid(state) && existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined;
}

/** Lets a worker paused on a fault of its own go on in the same run, which picks the request up. */
export function resumeWorker(state: string, id: string): void {
  const status = runStatus(state);
  if (!status) throw new Error("the factory is off");
  const worker = status.workers.find((each) => each.id === id);
  if (!worker) throw new Error(`run ${status.run} has no worker ${id}`);
  if (worker.state !== "paused") throw new Error(`${id} isn't paused`);
  const asked = resumePath(state, id);
  mkdirSync(dirname(asked), { recursive: true });
  writeFileSync(asked, `${status.run}\n`);
}

/**
 * Stops a running job's agent and everything it started. The job keeps its session and worktree and
 * waits until it's resumed. Works while the factory is off too, when a handed-off agent works on.
 */
export async function pauseJob(state: string, id: string): Promise<void> {
  const job = readJobs(state).find((each) => each.id === id);
  if (job?.state !== "running") throw new Error(`job ${id} isn't running`);
  if (job.image) throw new Error(`job ${id} makes images in one go and can't pause`);
  // First, so the run sees why the agent ended.
  record(state, { type: "block", id, reason: "paused" });
  const live = readLive(state, id);
  // Between turns, or already exited: the run starts no other.
  if (!live?.pid || existsSync(join(live.dir, "exit"))) return;
  killJob(live.pid, id);
  for (let waited = 0; alive(live.pid) || jobProcesses(id).length > 0; waited++) {
    if (waited === 60) throw new Error(`job ${id} still has processes running after 30 seconds`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

/** Queues a paused job again; its agent goes on in the same session and worktree. */
export function resumeJob(state: string, id: string): void {
  const job = readJobs(state).find((each) => each.id === id);
  if (job?.state !== "blocked" || job.blocked !== "paused")
    throw new Error(`job ${id} isn't paused`);
  // Queued now, a second worker could take it while the first still lets go of it.
  if (runStatus(state)?.workers.some((worker) => worker.job === id))
    throw new Error(`job ${id} is still stopping; try again in a moment`);
  const live = readLive(state, id);
  if (live) {
    // Paused while the factory was off, nothing has recorded yet that its agent ended.
    rmSync(join(live.dir, "exit"), { force: true });
    writeLive(state, id, { ...live, pid: undefined, waiting: "paused" });
  }
  record(state, { type: "unblock", id });
}
