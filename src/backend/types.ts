/** The shapes the CLI, the factory and the page share, and the rules both sides apply to them. No imports, so the page can use them too. */

/** Unset means the agent's own default. */
export type Tuning = { model?: string; effort?: string };

/** A worker: an agent with a model and effort. Runs work on these, tiers list them, and the Queue arrow pins jobs to them. */
export type Preset = Tuning & {
  agent: string;
  /** Stable, so tiers can name it; unset: agent/model/effort. */
  id?: string;
  /** The account its usage limit counts against; unset: claude, or pi's provider. */
  pool?: string;
  /** Process slots a run gives it; unset: 1. At 0 it runs nothing on its own, only jobs pinned to it. */
  workers?: number;
  /** Its workers take only jobs pinned to it, never the queue's or a role's. */
  pinnedOnly?: boolean;
  /** Context tokens at which the runner compacts; unset: 90k for Haiku, 200k otherwise. */
  compactAt?: number;
  /** Turns factory adds to an attempt after a failed gate or an unfinished exit. */
  followups?: number;
};

/** What kind of intelligence a job needs, highest first. */
export const TIERS = ["communicator", "builder", "grunt"] as const;

/** The blueprints of factory's own jobs that write a goal's plan. */
export const PLANNING = ["decompose", "replan"] as const;
export type Tier = (typeof TIERS)[number];

/** A role other than the author's to review its work: builders review, and communicators review builders. */
export const reviewTier = (job: Job): Tier => (job.tier === "builder" ? "communicator" : "builder");

export const presetId = (preset: Preset) =>
  preset.id ?? [preset.agent, preset.model, preset.effort].filter(Boolean).join("/");

export const workersOf = (preset: Preset) => preset.workers ?? 1;

/** The account a preset's usage counts against: claude's, or pi's provider. */
export const poolOf = (preset: Preset) =>
  preset.pool ??
  (preset.agent === "pi"
    ? (preset.model?.split("/")[0] ?? "pi")
    : preset.agent === "codex"
      ? "openai-codex"
      : preset.agent);

/**
 * A model the settings offer for an agent: what --model takes, how to show it, and its efforts.
 * Scoped models are the agent's short list (Pi's Ctrl+P scope), shown above the rest.
 */
export type Model = { value: string; label: string; efforts: string[]; scoped: boolean };

/** What the Queue arrow pins a job to: a worker's preset and tuning, so a run without it still has the tuning, or a tier. */
export type Pin = Partial<Pick<Job, "agent" | "model" | "effort" | "preset" | "tier">>;

/** A run asked for from the page: this run's worker counts by preset id, over the settings'. */
export type RunRequest = Pick<Settings, "limit" | "until"> & { workers: Record<string, number> };

/** stopped: the factory was turned off with --kill while the agent worked. timeout: no output for `idle` minutes. */
export type Outcome = "done" | "failed" | "limited" | "timeout" | "stopped";

export type CommitIdentity = { name: string; email: string };

/** The global settings; a run starts from these unless told otherwise. */
export type Settings = {
  /** The agent the Plan chat talks to, with its model and effort; a change starts a new chat. */
  chat: Tuning & { agent: string };
  /** The workers, in the order they take queue work: the first free one gets the next job. */
  presets: Preset[];
  /** Usage-limit hits per provider per run before its workers stop; null: never stop, wait for the reset. */
  limit: number | null;
  /** HH:MM local time after which a run starts nothing new. */
  until?: string;
  /** Percent of a pool's 5-hour window left for other apps: past it, the pool starts nothing new until the reset. */
  reserves: Record<string, number>;
  /** Minutes without a sign of life from an agent before its attempt ends as a timeout. */
  idle: number;
  /** Each tier's presets by id, in the order they're tried. */
  tiers: Record<Tier, string[]>;
  /** tasks: goals and everything under them are mirrored into Tasks, both ways; workwork jobs stay out. */
  store: "local" | "tasks";
  /** The Tasks home and CLI the mirror uses, and the category its goals get. */
  tasks?: { home: string; cli?: string; category?: string };
  /** What this machine's workers can verify with, like display, gpu or android-emulator. */
  capabilities: string[];
  /** Environment per repo path for the agents and gates that work it. */
  env: Record<string, Record<string, string>>;
  /** Auto mode tops up the queue from workwork; empty repos or blueprints means all of them. */
  auto: { on: boolean; attention: string[]; blueprints: string[]; repos: string[] };
  /**
   * While a run works, what queues a job in the repos factory has jobs in: CI failing on the
   * default branch, an open issue with `label` (empty: none), a person's remarks on a job's PR.
   */
  triggers: { ci: boolean; label: string; reviews: boolean };
  /** Optional author and committer for Factory's worktrees. */
  commitIdentity?: CommitIdentity;
  /** How codex expands a short image prompt into a full brief; unset: factory's own. */
  imageExpander?: string;
};

/** How codex expands a short image prompt when the settings say nothing else. */
export const EXPANDER =
  "Keep every detail the user gave, and invent no extra subjects, text or branding. Cover the use case, subject, style or medium, composition and framing, lighting and mood, color palette, any text verbatim, and what to avoid.";

/** What an image job asks codex for. Its files live in images/<job id>/ in the state folder, outside any repo. */
type ImageSpec = {
  /** Codex first expands the prompt into a full brief, which it then generates from. */
  expand: boolean;
  /** Images made of each distinct thing the prompt asks for, to pick the best from. */
  variants: number;
  /** Pasted reference images, file names in the job's folder. */
  references: string[];
};

/** An image an attempt made, a file in the job's folder; variants of one image share a name. */
export type MadeImage = { file: string; name: string };

/** A workwork candidate, as `workwork --json` prints it. `id` is workwork's, not a job's. */
export type Item = {
  repo: string;
  label: string;
  id: string;
  blueprint: string;
  attention: string;
  title: string;
};

/** Before workwork 0.3 a blueprint was a play and attention a level, with auto for none. */
export type LegacyItem =
  | Item
  | (Omit<Item, "blueprint" | "attention"> & { play: string; level: string });

export function upgradeItem(item: LegacyItem): Item {
  if (!("play" in item)) return item;
  const { play, level, ...rest } = item;
  return { ...rest, blueprint: play, attention: level === "auto" ? "none" : level };
}

/** A candidate's identity across workwork runs. */
export const itemKey = (item: Pick<Item, "repo" | "id">) => `${item.repo} ${item.id}`;

/**
 * Asking workwork about every repo takes minutes, so its answers are kept here for browsing and
 * auto mode. `at`: when every repo was last asked. `scans`: when one repo, or one blueprint in one,
 * was asked since, by `scanKey`.
 */
export type Candidates = { at: string; items: Item[]; scans: Record<string, string> };

export const scanKey = (repo: string, blueprint?: string) =>
  blueprint ? `${repo} ${blueprint}` : repo;

/** When workwork last looked in the repo, or for the blueprint there. */
export const scannedAt = (
  candidates: Pick<Candidates, "at" | "scans">,
  repo: string,
  blueprint?: string,
) =>
  [candidates.at, candidates.scans[repo], blueprint && candidates.scans[scanKey(repo, blueprint)]]
    .filter((at): at is string => !!at)
    .reduce((latest, at) => (at > latest ? at : latest), "");

/**
 * A scan under way: without `repo` a sweep of every repo, counting them in `done` of `total`;
 * without `blueprint` every blueprint that isn't on request.
 */
export type Scan = { repo?: string; blueprint?: string; done?: number; total?: number };

export type BlueprintParameter = {
  label: string;
  kind: "single" | "multiple" | "text";
  options: string[];
  defaults: string[];
  required: boolean;
};

export type ParameterValues = Record<string, string[]>;
export type BlueprintValues = Record<string, ParameterValues>;

export const needsParameterInput = (parameters: readonly BlueprintParameter[]) =>
  parameters.some(({ required, defaults }) => required && defaults.length === 0);

/** Workwork owns the recipe; Factory adds optional queue-time parameters to custom blueprints. */
export type Blueprint = {
  name: string;
  attention: string;
  description: string;
  finder: string;
  done: string;
  onRequest: boolean;
  prompt: string;
  custom: boolean;
  parameters?: BlueprintParameter[];
};

/** Tokens by kind over an attempt, as the runner's event stream reports them. */
export type Tokens = { input: number; cached: number; output: number };

/**
 * One agent working one job, in one session that factory may talk to several times: `turns` counts
 * the runs, `followups` those factory sent after a failed gate or an unfinished exit. `branch`
 * holds work it left unpushed.
 */
export type Attempt = {
  /** A setup error the user must fix before retrying. */
  setupFailed?: boolean;
  run: string;
  agent: string;
  model?: string;
  effort?: string;
  preset?: string;
  start: string;
  end: string;
  outcome: Outcome;
  url?: string;
  log: string;
  branch?: string;
  error?: string;
  session?: string;
  turns?: number;
  followups?: number;
  /** Largest context seen, in tokens, and how often the runner compacted it. */
  peak?: number;
  compactions?: number;
  tokens?: Tokens;
  /** Needs the job had that no worker here could check. */
  missing?: string[];
  /** An image job's: what it made, and the brief it generated from when it expanded the prompt. */
  images?: MadeImage[];
  brief?: string;
};

export type Confidence = "low" | "medium" | "high";

/**
 * What an agent says about its job through the CLI while working it (a note, a question for the user,
 * its result), and the user's answers. `attempt` counts from 1; an answer belongs to the attempt that asked.
 */
export type Note = {
  at: string;
  attempt: number;
  /**
   * step: progress in the agent's words. assume: a question it carried on from with `assumed`.
   * factory: what factory did, like a follow-up, an escalation or a merge. alone: the agent needs
   * the machine to itself, and why.
   */
  kind: "note" | "ask" | "assume" | "answer" | "result" | "step" | "train" | "factory" | "alone";
  text: string;
  confidence?: Confidence;
  followups?: string[];
  url?: string;
  assumed?: string;
  /** An answer to an assumption names the assumption's index among the job's notes. */
  re?: number;
  /** Needs the agent couldn't check, from `factory result --unverified`. */
  unverified?: string[];
  done?: number;
  of?: number;
};

/** A goal: a job with children, worked on its own integration branch. */
export type Goal = {
  repo: string;
  /** Names the branch `goal/<slug>` and the memory file `.factory/<slug>.md`. */
  slug: string;
  /** What the user asked for when starting it from the page or `goal new`; a decomposer's plan replaces the summary. */
  brief?: string;
  summary: string;
  /** Run on the integration branch after every merge into it. */
  gates: string[];
  budget?: { attempts: number };
  /** Nodes may run on a higher tier than their own when theirs is busy or limited. */
  allowUp: boolean;
  /** The tier replans run on. */
  replanTier?: Tier;
};

/**
 * Why a job waits. asked: for the user's answer. held: a job it comes after failed or was removed.
 * checkpoint: for the user's approval. paused: by the user. red: a goal whose integration branch fails
 * its gates, until a fix merges. review: a done node's branch waits to merge (a review, its fixes, conflicts).
 * setup: something the user configures, like Git's commit identity; `why` says what, and a run picks
 * the job up again once it's fixed.
 */
export type Blocked = "asked" | "held" | "checkpoint" | "paused" | "red" | "review" | "setup";

/**
 * One unit of work: a workwork candidate, a goal or a node of one, or a job factory writes itself
 * (conflicts, reviews, fixes, replans). Goal nodes carry a made-up item with the goal's repo and their
 * plan key as id. An attempt keeps its agent and preset; untiered jobs keep their agent.
 */
export type Job = Tuning & {
  id: string;
  item: Item;
  /** pick and auto: workwork candidates; goal: goals and everything under them. */
  source: "pick" | "auto" | "goal";
  added: string;
  agent?: string;
  /** A pin that overrides the tier. */
  preset?: string;
  tier?: Tier;
  state: "queued" | "running" | "blocked" | "done" | "failed" | "removed";
  blocked?: Blocked;
  /** What a goal's checkpoint waits for, in factory's words. */
  why?: string;
  attempts: Attempt[];
  notes: Note[];
  /** For jobs that aren't workwork's, which asks workwork for the rest. */
  prompt?: string;
  /** Attachments for the first prompt of a coding session, kept outside the checkout. */
  promptImages?: { file: string; mimeType: string }[];
  /** Values fixed at queue time, added to the workwork prompt. */
  parameterValues?: ParameterValues;
  /** Jobs that have to be done before this one starts. */
  after: string[];
  parent?: string;
  /** Shell commands run in the job's worktree after the agent stops; it's done only when all pass. */
  gates: string[];
  /** Globs of files it expects to change; unset: not tracked, empty: anything, so it runs alone. */
  touches?: string[];
  needs: string[];
  /**
   * It reaches outside its worktree (global installs, home config, services, ports, devices), so it
   * runs only while no other job does. Unset: it stays in its worktree and runs alongside others.
   */
  machine?: boolean;
  /** Needs no worker had when it was done, until the user checks them. */
  unverified: string[];
  /** An image job, which codex workers take and nothing else does; `prompt` is what to draw. */
  image?: ImageSpec;
  goal?: Goal;
  /** Its key in the goal's plan. */
  key?: string;
  /** When it's done, its goal waits for the user's approval. */
  checkpoint?: boolean;
  /** The tier that reviews its branch before it merges. */
  review?: Tier;
  /** The goal job this one belongs to, for every job under a goal. */
  of?: string;
  /** The job whose branch this one works on (a review's fix) or reviews. */
  branchOf?: string;
  /** Factory's own jobs inside a goal go before the rest. */
  front?: boolean;
  /** Times it failed twice and moved up a tier. */
  escalations: number;
  /** The last merge, rebase or close of its PR from the page or CLI that failed, until the next try. */
  prError?: PrError;
  /** How many of its items are finished, for a job that repeats the same work over a number of them. */
  items?: { done: number; of: number };
  /** An attempt is under way, maybe paused for an answer, a limit or by the user; its agent's session continues. */
  open: boolean;
  /** Set for the page: its handed-off agent has exited, and the next run records what it did. */
  exited?: true;
};

export type Worker = Tuning & {
  /** The preset's id and a slot number, like claude#1. */
  id: string;
  agent: string;
  preset: string;
  pool: string;
  /** paused: a fault of the worker itself, like a failed login; `reason` says which, and it waits to be resumed. */
  state: "idle" | "working" | "sleeping" | "paused" | "stopped";
  since: string;
  job?: string;
  until?: string;
  reason?: string;
  /** What the agent does right now, read from its event stream, and its context size in tokens. */
  activity?: string;
  context?: number;
};

/** Each preset's workers, in settings order and ready, with a run's counts over the settings'. */
export const presetWorkers = (presets: Preset[], counts: Record<string, number> = {}): Worker[] =>
  presets.flatMap((preset) =>
    Array.from({ length: counts[presetId(preset)] ?? workersOf(preset) }, (_, index) => ({
      id: `${presetId(preset)}#${index + 1}`,
      agent: preset.agent,
      model: preset.model,
      effort: preset.effort,
      preset: presetId(preset),
      pool: poolOf(preset),
      state: "idle" as const,
      since: new Date().toISOString(),
    })),
  );

/** The pools whose 5-hour usage factory can read, so a reserve can be kept on them. */
export const USAGE_POOLS = ["claude", "anthropic", "openai-codex"] as const;

/** A usage window: the percent used, and when it resets in epoch ms; no reset while nothing was used. */
export type UsageWindow = { used: number; resets?: number };
/** A pool's two limits. */
export type Usage = { fiveHour: UsageWindow; sevenDay: UsageWindow };
/** A pool's limits as of a read, in epoch ms. */
export type ReadUsage = Usage & { at: number };

/** What one usage limit counts against: an account at a provider. */
export type Pool = {
  name: string;
  limits: number;
  until?: string;
  stopped?: string;
  /** Percent of its 5-hour window used when last read; only read for a pool with a reserve. */
  used?: number;
  /** Its until is the reset of a window that reached its reserve, not a limit hit. */
  reserved?: boolean;
};

/** What status.json holds while a run is on, and after it ended. */
export type Status = {
  pid: number;
  run: string;
  until?: string;
  limit: number | null;
  /** Minutes without a sign of life before an attempt times out. */
  idle: number;
  workers: Worker[];
  pools: Pool[];
  /** Turned off: it starts nothing new and ends once its running attempts are recorded. */
  stopping?: true;
};

export const ACTIVITY_LIMIT = 200;
export const RESULTS_BATCH_SIZE = 250;

type JobContext = {
  /** Visible job ids whose item already has a review job. */
  reviewed: string[];
  /** Suggested follow-ups on visible jobs that already have a job. */
  queuedFollowups: string[];
};

/** What the page polls. Older results are read separately, when requested. */
export type Snapshot = JobContext & {
  on: boolean;
  /** The current run's, or the last one's when the factory is off. */
  status: Status | null;
  settings: Settings;
  /** Attempt logs are paths the server serves, relative to the state folder. */
  jobs: Job[];
  /** `at`: when any of them last changed. */
  candidates: {
    at: string | null;
    refreshing: Scan[];
  };
  /** What GitHub last said about each job's PR, by URL; a PR not fetched yet is missing. */
  prs: Record<string, Pr>;
  /** Where each job on the merge train is, by job id; gone when serve restarts. */
  train: Record<string, TrainCar>;
  /** The last good usage read of each pool a run works on, by pool; a pool never read is missing. */
  usage: Record<string, ReadUsage>;
};

export type ResultsPage = JobContext &
  Pick<Snapshot, "prs" | "train"> & {
    running: Job[];
    finished: Job[];
    total: number;
    repo: string | null;
  };

export type TrainCar =
  | { step: "queued" | "waiting" | "rebasing" | "merging" | "merged" }
  | { step: "skipped"; reason: string };

export const onTrain = (car?: TrainCar) =>
  car !== undefined && car.step !== "merged" && car.step !== "skipped";

/** A job's PR as `gh pr view` describes it, trimmed to what a quick review needs. */
export type Pr = {
  state: "OPEN" | "MERGED" | "CLOSED";
  draft: boolean;
  title: string;
  /** The PR body's Attention line: the agent may have raised the candidate's. */
  attention?: string;
  additions: number;
  deletions: number;
  files: string[];
  checks: "passing" | "failing" | "pending" | "none";
  /** Null while GitHub is calculating mergeability. */
  conflicts: boolean | null;
  fork: boolean;
};

/** The PR factory opened for a goal node, or else the PR of the job's latest attempt that linked one. */
export const prUrl = (job: Job) =>
  job.notes.findLast((note) => note.kind === "factory" && note.url?.includes("/pull/"))?.url ??
  job.attempts.findLast((attempt) => attempt.url?.includes("/pull/"))?.url;

/** Assumptions an agent carried on from that the user hasn't answered yet, with their index among the notes. */
export const openAssumptions = (job: Job) =>
  job.notes.flatMap((note, index) =>
    note.kind === "assume" &&
    !job.notes.some((other) => other.kind === "answer" && other.re === index)
      ? [{ ...note, index }]
      : [],
  );

/** Merging from the page skips GitHub's own page, so it only goes ahead when nothing argues against it. */
export const canMerge = (pr: Pr) =>
  pr.state === "OPEN" &&
  !pr.draft &&
  pr.conflicts === false &&
  (pr.checks === "passing" || pr.checks === "none");

export const canRebase = (pr: Pr) => pr.state === "OPEN" && pr.conflicts === true && !pr.fork;

export type PrError = {
  action: "merge" | "rebase" | "close";
  text: string;
  /** The user opened it, so the row stops calling it new. */
  seen?: true;
};

/** The job queued or running to resolve the job's PR conflicts, if there is one. */
export const conflictsJob = (job: Job, jobs: Job[]) =>
  jobs.find(
    (other) =>
      other.item.blueprint === "conflicts" &&
      itemKey(other.item) === itemKey(job.item) &&
      (other.state === "queued" || other.state === "running"),
  );

/** The longest chain of unfinished jobs that wait on each job, itself included. */
export function chains(jobs: Map<string, Job>): Map<string, number> {
  const waiting = new Map<string, Job[]>();
  for (const job of jobs.values())
    for (const id of job.after) waiting.set(id, [...(waiting.get(id) ?? []), job]);
  const lengths = new Map<string, number>();
  const length = (job: Job): number => {
    const known = lengths.get(job.id);
    if (known !== undefined) return known;
    lengths.set(job.id, 0);
    const unfinished = job.state !== "done" && job.state !== "removed";
    const next = (waiting.get(job.id) ?? []).map(length);
    const value = (unfinished ? 1 : 0) + Math.max(0, ...next);
    lengths.set(job.id, value);
    return value;
  };
  for (const job of jobs.values()) length(job);
  return lengths;
}

/** How many dependencies deep each node is, for layered columns. */
export function depths(nodes: Job[]): Map<string, number> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const depth = new Map<string, number>();
  const of = (node: Job, seen: Set<string> = new Set()): number => {
    const known = depth.get(node.id);
    if (known !== undefined) return known;
    if (seen.has(node.id)) return 0;
    seen.add(node.id);
    const value =
      Math.max(-1, ...node.after.flatMap((id) => (byId.get(id) ? [of(byId.get(id)!, seen)] : []))) +
      1;
    depth.set(node.id, value);
    return value;
  };
  for (const node of nodes) of(node);
  return depth;
}

/** The unfinished jobs on a longest chain: what to watch, since the goal can't finish sooner. */
export function critical(nodes: Job[]): Set<string> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const after = chains(byId);
  const into = new Map<string, number>();
  const before = (node: Job): number => {
    const known = into.get(node.id);
    if (known !== undefined) return known;
    into.set(node.id, 0);
    const unfinished = node.state !== "done" && node.state !== "removed";
    const value =
      (unfinished ? 1 : 0) +
      Math.max(0, ...node.after.flatMap((id) => (byId.has(id) ? [before(byId.get(id)!)] : [])));
    into.set(node.id, value);
    return value;
  };
  const length = (node: Job) => before(node) + (after.get(node.id) ?? 0) - 1;
  const unfinished = nodes.filter((node) => node.state !== "done" && node.state !== "removed");
  const longest = Math.max(0, ...unfinished.map(length));
  return new Set(
    unfinished.filter((node) => longest > 0 && length(node) === longest).map((node) => node.id),
  );
}
