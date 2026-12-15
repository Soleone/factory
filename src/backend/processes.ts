import { readdirSync, readFileSync } from "node:fs";

/** Asked first, then forced 10 seconds later. */
const SIGNALS = [
  ["SIGTERM", 0],
  ["SIGKILL", 10_000],
] as const;

export function killGroup(pid: number): void {
  for (const [signal, delay] of SIGNALS) setTimeout(() => send(-pid, signal), delay).unref();
}

/**
 * Ends a job's agent and everything it started, also what it detached into a group of its own to
 * outlast a turn, like an hours-long generator.
 */
export function killJob(pid: number, job: string): void {
  killGroup(pid);
  // Only these are forced later: by then the job may run again, under the same id.
  const started = jobProcesses(job);
  for (const [signal, delay] of SIGNALS)
    setTimeout(() => {
      const left = jobProcesses(job);
      for (const each of started) if (left.includes(each)) send(each, signal);
    }, delay).unref();
}

/**
 * The processes that carry the job's id in their environment, as everything its agent starts does.
 * shortcut: needs /proc, so elsewhere than Linux only the agent's own group is found; read
 * `ps -E` once someone runs detached work on a Mac.
 */
export function jobProcesses(job: string): number[] {
  return list("/proc")
    .map(Number)
    .filter(
      (pid) => pid > 0 && pid !== process.pid && environment(pid).includes(`FACTORY_JOB=${job}`),
    );
}

function list(dir: string): string[] {
  try {
    return readdirSync(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

function environment(pid: number): string[] {
  try {
    return readFileSync(`/proc/${pid}/environ`, "utf8").split("\0");
  } catch {
    // Another user's, or it just ended.
    return [];
  }
}

function send(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(pid, signal);
  } catch (error) {
    // Already gone.
    if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
  }
}
