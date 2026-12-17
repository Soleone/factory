# Workers

Every worker comes from a preset. A pool is one account's usage limit, shared by every preset on that account.

## Presets and workers

| Rule                    | When                                                                    | Then                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `worker.counts`         | The factory turns on                                                    | Each preset runs its `workers` count, 1 by default; the run's own counts (`--workers ID=N`) override the settings'                                                  |
| `worker.settings-order` | Untiered work is ready                                                  | It goes to the first free worker in settings order, presets that serve roles included                                                                               |
| `worker.pinned-only`    | A preset runs 0 workers in the queue, or is marked for pinned jobs only | Its workers take only jobs pinned to them, never the queue's or their role's                                                                                        |
| `worker.pin-fallback`   | A job is pinned to a worker the run doesn't have                        | It runs on a free worker of the same agent, with the pin's model and effort                                                                                         |
| `worker.tuning`         | A worker takes a job                                                    | It runs the worker's model and effort, unless the job has its own                                                                                                   |
| `worker.agent-sticks`   | A job has started on an agent                                           | It keeps that agent: its retry runs there too, and only you can move it                                                                                             |
| `worker.reassign`       | You reassign a job that already has a session with context              | Factory warns that the session is dropped and the job starts fresh, then does so                                                                                    |
| `worker.agent-missing`  | A job is for an agent outside the run                                   | It waits until that agent runs                                                                                                                                      |
| `worker.old-settings`   | Settings from before presets (`agents`) are read                        | The run's agents become the first presets, merged with their tuning                                                                                                 |
| `worker.job-failures`   | Jobs fail, even several times in quick succession                       | The jobs keep their normal failure and retry policy; the worker can take later jobs                                                                                 |
| `worker.fault`          | Claude reports an authentication fault                                  | The worker pauses with the reason and the job keeps its session without spending an attempt; Resume wakes the same worker, which pauses again if the fault persists |

## Roles

| Rule              | When                                                         | Then                                                                                                         |
| ----------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `tier.first-free` | A job asks for a role                                        | It runs on the first preset in that role's list whose pool isn't limited and has a free worker               |
| `tier.wait`       | Every preset of the role is limited or busy                  | The job waits; it never runs on a lower role                                                                 |
| `tier.allow-up`   | A goal allows it (`allowUp`) and its role is busy or limited | A node may run on a higher role, never a lower one                                                           |
| `tier.escalate`   | A job fails twice                                            | It moves up one role with a note and goes back in the queue once per role; at communicator it fails for good |
| `tier.no-preset`  | A job's role lists no running worker                         | It goes to the first free worker in settings order                                                           |

## Usage limits

| Rule                     | When                                                                               | Then                                                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `limit.one`              | The limit is 1 (the default) and a pool hits its usage limit                       | Every worker of that pool stops for this run, so only the current allowance is used                                          |
| `limit.two`              | The limit is 2                                                                     | The pool sleeps until the reset, works on, and stops at its second hit                                                       |
| `limit.none`             | The limit is none                                                                  | The pool waits for every reset and never stops                                                                               |
| `limit.reset`            | A limit message names when it resets                                               | The pool sleeps until then, in any of the formats the agents print, and the session resumes                                  |
| `limit.startup-rejected` | An agent is turned away for a usage limit before it does anything                  | The job goes back to the queue for another pool's worker, unless it is pinned to the limited agent or preset, which it keeps |
| `limit.keeps-session`    | An agent hits a usage limit after it made progress, in that turn or an earlier one | The session is kept and resumes after the reset                                                                              |
| `limit.count-once`       | Several workers of a sleeping pool hit the limit                                   | It counts once                                                                                                               |
| `limit.off`              | No worker of any pool is left                                                      | The factory turns off                                                                                                        |
| `limit.classify`         | An agent exits                                                                     | The exit code and the end of its log decide whether it hit a limit, failed, or finished                                      |
| `limit.until`            | The run has `--until HH:MM`                                                        | Nothing new starts after that time; work already running finishes                                                            |

## Reserves

| Rule                 | When                                                    | Then                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reserve.hold`       | A pool's 5-hour window used reaches its reserve percent | The pool starts nothing new until the window resets; jobs already running finish                                                                                                                                                                                                                                                                                             |
| `reserve.below`      | The pool is below its reserve                           | It works on                                                                                                                                                                                                                                                                                                                                                                  |
| `reserve.read-fails` | Factory can't read a pool's usage                       | Nothing is held; usage-limit hits still apply                                                                                                                                                                                                                                                                                                                                |
| `reserve.read-log`   | The page's usage reads keep failing for a pool          | The server prints the first failure once and stays quiet on the retries after it, then prints one line when a read succeeds again                                                                                                                                                                                                                                            |
| `reserve.read-rate`  | The page or the reserve check needs usage               | Each process shares pending reads per pool and refreshes on demand, after 60–70 seconds for OpenAI and 5 minutes plus up to 10 seconds for Claude. On HTTP 429 it honors a `Retry-After` in the future with a one-minute minimum, or otherwise (including `0`) backs off from 10 minutes to an hour, then adds 5–15 seconds of jitter. The page keeps the last good reading. |

> Why: other apps share the same subscriptions. Only the 5-hour window matters here; the weekly one is yours to manage.

## Worktrees

| Rule                     | When                                                                   | Then                                                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `worktree.reuse`         | A worker takes a job in a repo                                         | It borrows a free worktree from that repo's pool, so installed dependencies survive from job to job                                      |
| `worktree.own`           | Several workers work one repo                                          | Each has its own worktree; no two workers share a checkout                                                                               |
| `worktree.same-label`    | Two repos share a label                                                | They get worktrees of their own                                                                                                          |
| `worktree.reset`         | A job starts in a worktree                                             | It is reset to the job's base; untracked files go, ignored ones stay                                                                     |
| `worktree.keep-work`     | An agent leaves commits or changes unpushed                            | They are saved to `factory/<job>-<attempt>` before the reset                                                                             |
| `worktree.held`          | A job waits for an answer or a reset                                   | Its worktree stays with it                                                                                                               |
| `worktree.setup-fails`   | A repo can't be set up                                                 | The job fails with the reason in its log                                                                                                 |
| `worktree.identity`      | No Git identity is configured, neither in Settings → GitHub nor in Git | Factory holds the repo's coding jobs with a setup reason before launching agents, then queues them again once the identity is configured |
| `worktree.user-checkout` | Any job runs                                                           | Your own checkout is never touched                                                                                                       |

## What runs at once

| Rule                | When                                                                                                                                  | Then                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `touches.exclusive` | Two jobs' touches overlap                                                                                                             | They never run at the same time                                                                |
| `touches.empty`     | A job's touches are empty                                                                                                             | It may touch anything, so it runs alone; a job without touches at all (untracked) never blocks |
| `machine.alone`     | A machine job is next (marked with `--machine` on `factory add`, the switch on the New job form, or `"machine": true` on a plan node) | It runs while no other job does, and while it waits nothing new starts                         |
| `machine.mark`      | An agent finds mid-job that it must change the machine and runs `factory alone "<why>"`                                               | The job becomes a machine job and its session goes on once it's alone                          |

> Why: worktrees keep files apart, not the rest of the computer. Jobs are told to change nothing outside their worktree: no global installs, no home config, no services left running, no fixed ports, no `git stash`.

## Environment and capabilities

| Rule                | When                                                                | Then                                                                                                                                |
| ------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `env.repo`          | Settings has `env` for a repo                                       | Agents and gates there get it, with `{worktree}` filled in                                                                          |
| `needs.missing`     | A job needs something no worker has (`display`, `gpu`, an emulator) | It still runs; the agent is told what's missing, and the job lands on the unverified checklist for you                              |
| `compact.threshold` | A preset sets `compactAt` (default 200k, 90k for Haiku)             | Claude Code compacts there; pi's own settings must match, so factory checks them at start-up and prints what to add when they don't |
