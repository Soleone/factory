# Factory specification

Factory works coding jobs with headless agents (`claude`, `pi`, and `codex` for images) until their usage limits run out. Two modes share one queue: **maintenance**, small independent jobs found by workwork or written by you, and **goals**, one large task split into a graph of jobs that build on each other across usage resets. You read what came back in the morning, on the page or from the CLI.

This spec says what factory does. It doesn't say how it is built or what was proven where; the README covers install and development, and [plan-format.md](plan-format.md) is the reference for the plan file goals import.

## Principles

These hold everywhere, and a rule that seems to break one is wrong.

- **Code is the loop.** Scheduling, checks, merges, limits and retries are plain code. A model only ever does one job, as a child process that exits. Nothing a model says decides what runs next, except through a plan that code validates.
  > Why: factory replaces an assistant that ran the night from inside chat turns. It stopped whenever a turn ended, built its own queue and guards out of prompts, got blocked by them, and rewrote its own instructions after every failure. The tasks themselves went fine.
- **Nobody may be awake.** Factory runs overnight on allowance that expires. Agents decide what a reasonable engineer would and note the call; work waits on you only for what is too costly to guess.
- **The page and the CLI do the same things on the same state.** `factory serve` is only an interface; the factory runs without it.
- **Your own checkout is never touched.** Agents work in factory's own worktrees.
- **Correctness beats speed.** Gates and goal memory matter more than parallelism.

## Areas

| Area                        | Covers                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------- |
| [Queue](queue.md)           | Jobs, their order, picks, auto mode, triggers, dependencies, retries                    |
| [Workers](workers.md)       | Presets, roles, pools, usage limits and reserves, worktrees, what may run at once       |
| [Sessions](sessions.md)     | Attempts, follow-ups, the event stream, questions and assumptions, what agents report   |
| [Goals](goals.md)           | Planning, integration branches, memory, checkpoints, replans, budgets, the Tasks mirror |
| [Results](results.md)       | Results, pull requests, the merge train, reviews, the Inbox                             |
| [Images](images.md)         | Image jobs on codex workers                                                             |
| [Live Agent](live-agent.md) | The chat that helps queue work and handle results                                       |
| [Page](page.md)             | Navigation, keys, layout and feedback on the web page                                   |
| [CLI](cli.md)               | Turning the factory on and off, `serve`, help                                           |

## Reading a rule

Behavior is written as rules in tables:

| Rule                | When                           | Then                                                              |
| ------------------- | ------------------------------ | ----------------------------------------------------------------- |
| `queue.picks-first` | The factory takes the next job | Your picks go first, in the order you gave them; auto jobs follow |

- **Rule** is a stable slug, `area.behavior`. Tests start their title with it (`test("queue.picks-first: ...")`), so `rg queue.picks-first` finds the rule, the test and usually the code.
- **When** is the situation or input. **Then** is the observable result, in plain present tense.
- **MUST** appears only where a rule could be misread as optional.
- A `> Why:` line follows a rule only when the reason isn't obvious.

When behavior changes, change its rule and the test that cites it together. `kit check` fails on a duplicate rule, on a citation of an unknown one, and when no test cites any.

## Glossary

| Term               | Meaning                                                                                                                                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Job                | One unit of work an agent does: a workwork candidate, a prompt of your own, a goal's node, an image prompt, or one factory writes itself (a fix, a review, a conflict to resolve, a replan). A goal's node is a job. |
| Candidate          | A job workwork suggests for a repo, made from a blueprint.                                                                                                                                                           |
| Blueprint          | A reusable recipe for work (workwork's or your own), with an attention level: none, skim or decide.                                                                                                                  |
| Pick               | A job you queued yourself, by hand or through the Live Agent.                                                                                                                                                        |
| Attempt            | One agent session working one job. A job has at most two before it waits for you.                                                                                                                                    |
| Preset             | Agent, model and effort, plus how many workers run it.                                                                                                                                                               |
| Role               | What a job needs: `communicator` (taste and writing), `builder` (architecture, tricky logic, reviews) or `grunt` (well-specified mechanical work). The code and CLI call it a tier.                                  |
| Pool               | One account's usage limit: `claude`, or pi's provider such as `openai-codex`.                                                                                                                                        |
| Worker             | One slot running one preset's agent, one job at a time.                                                                                                                                                              |
| Run                | One stretch of the factory being on, with its own worker counts, limit and stop time.                                                                                                                                |
| Gate               | A command factory runs after the agent stops; the job counts as done only when every gate passes.                                                                                                                    |
| Touches            | Globs of the files a job changes.                                                                                                                                                                                    |
| Machine job        | A job that has to change something outside its worktree, so it runs alone.                                                                                                                                           |
| Goal               | One large task: a graph of jobs with an integration branch, a memory file, a budget and checkpoints.                                                                                                                 |
| Milestone          | A goal node with children; done when they all are.                                                                                                                                                                   |
| Integration branch | `goal/<slug>` on origin, where a goal's nodes merge.                                                                                                                                                                 |
| Checkpoint         | A point where a goal waits for your approval.                                                                                                                                                                        |
| Assumption         | A question an agent asked and carried on past with its default.                                                                                                                                                      |
| Unverified         | Work an agent couldn't check because no worker had what it needed (a display, a GPU).                                                                                                                                |
| Inbox              | Everything that waits on you, on the page and from `factory inbox`.                                                                                                                                                  |
| State folder       | `$DATA/apps/factory/` when `DATA` is set, otherwise `~/.local/share/factory/`.                                                                                                                                       |
