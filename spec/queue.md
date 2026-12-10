# Queue

One queue holds every job that hasn't finished. Workers take from its front.

## Order

| Rule                | When                                                    | Then                                                                                                                                        |
| ------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `queue.picks-first` | The factory takes the next job                          | Your picks go first, in the order you gave them; auto jobs follow                                                                           |
| `queue.goal-order`  | Goal nodes are ready                                    | They go by goal, factory's own jobs (decomposer, conflicts, fixes) first, then the node with the longest chain of unfinished nodes after it |
| `queue.auto-order`  | Auto jobs are ready                                     | Cheapest attention first (none, then skim, then decide), with repos taking turns                                                            |
| `queue.move`        | You move or drag a job, or run `factory move <job> <N>` | It takes that place among the picks; the others shift around it                                                                             |
| `queue.remove`      | You remove a queued job                                 | It leaves the queue and is never worked                                                                                                     |

## Adding work

| Rule                       | When                                                                                                                        | Then                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add.candidates`           | `factory add <id>...` names candidates factory already lists                                                                | They queue without asking workwork, and without needing a Git identity                                                                             |
| `add.lookup`               | An id isn't in factory's list                                                                                               | Factory asks workwork for it and queues it                                                                                                         |
| `add.all-or-none`          | One of the ids can't be found, or workwork can't list the repo                                                              | None of them queue, and the error says what's missing and what to do                                                                               |
| `add.check-first`          | `factory add` has a pin or `--after` that is wrong                                                                          | It fails on that before looking up any candidate                                                                                                   |
| `add.own-job`              | You queue a prompt of your own (Add work → Job, or `factory add --prompt FILE`)                                             | It queues for the role or preset you chose; its title is its first line unless you gave one                                                        |
| `add.prompt-images`        | You paste images into the prompt on Add work → Job                                                                          | You can preview and remove them; the agent gets the remaining images with the prompt                                                               |
| `add.batch`                | You select candidates, or a whole blueprint, on Add work → Candidates                                                       | They queue together, one job each                                                                                                                  |
| `add.after`                | A job is added `--after` another                                                                                            | It waits until that job is done                                                                                                                    |
| `add.same-blueprint-once`  | The same candidate is queued while a job for it is still unfinished                                                         | It queues once                                                                                                                                     |
| `add.standalone`           | You run a blueprint with finder none: Blueprints → Run on… → No project, or `factory add --blueprint NAME` without `--repo` | It queues a new job each time, in factory's scratch repo (or the project you picked), and factory looks for no PR. It never lists under Candidates |
| `add.blueprint-parameters` | You queue candidates or run a blueprint with parameters                                                                     | Queue uses defaults; Customize parameters opens a prefilled form. Jobs keep the values they queued with.                                           |

A batch uses one set of values per blueprint. If any required value is missing or invalid, nothing queues. The agent gets the saved values alongside the workwork prompt. On the CLI, `--parameters JSON` overrides fields for one blueprint; an empty list clears an optional field's default.

## Auto mode

Auto mode only adds jobs. It never works them; the factory being on does.

| Rule                      | When                                                              | Then                                                                                           |
| ------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `auto.top-up`             | Auto is on and the factory is on                                  | It keeps up to 5 auto jobs per worker queued, from the cached candidates                       |
| `auto.scope`              | You choose repos and blueprints for auto mode                     | It queues only those; choosing none means all                                                  |
| `auto.never-again`        | A candidate already had a job                                     | Auto mode never queues it again                                                                |
| `auto.refresh`            | The cached candidates are older than 6 hours when auto needs more | It refreshes them from workwork first                                                          |
| `auto.old-settings`       | Jobs and settings saved before blueprints are read                | They still load, with auto mode's choice as none                                               |
| `auto.parameter-defaults` | Auto mode considers a candidate with blueprint parameters         | It queues with defaults if every required parameter has one; otherwise it skips the candidate. |

## Candidates

| Rule                              | When                                                            | Then                                                                                                    |
| --------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `candidates.refresh-scope`        | You refresh candidates with one project or one blueprint picked | Only that project or blueprint is asked of workwork, not every repo                                     |
| `candidates.sweep`                | You refresh every repo                                          | Factory asks workwork about every repo of yours under `$SRC`, and only those                            |
| `candidates.dismiss`              | You dismiss a candidate                                         | It stays hidden on later refreshes                                                                      |
| `candidates.cloned`               | A repo was just cloned and workwork finds nothing in it         | It still shows in the repo list                                                                         |
| `candidates.details`              | You open a candidate, or the job it became                      | The same description and blueprint details show, whether it is a candidate, queued, running or done     |
| `candidates.own-blueprints`       | You saved blueprints of your own                                | They list in their own section next to workwork's and can be applied to any repo, again and again       |
| `candidates.blueprint-draft`      | You close a blueprint form with unsaved changes                 | Factory asks before discarding them                                                                     |
| `candidates.blueprint-parameters` | You save a custom blueprint with parameters                     | It keeps its single-select, multi-select, and text fields and their defaults; deleting it removes them. |

Parameter labels are distinct, defaults must match the field, and each field can be required or optional.

> Why: a blueprint form once closed on an outside click and lost everything typed into it.

## Triggers

While the factory is on, it watches GitHub in the repos it has jobs in. Settings → GitHub turns each trigger off or changes the label.

| Rule               | When                                                            | Then                                                                                                                   |
| ------------------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `trigger.ci-red`   | The newest finished commit on a default branch has a failed run | One job to fix CI queues                                                                                               |
| `trigger.issue`    | An open issue carries the `factory` label                       | One job for it queues                                                                                                  |
| `trigger.feedback` | You review or comment on a factory PR                           | One job queues that pushes to the same branch; approvals and remarks made while an agent worked on that PR don't count |
| `trigger.once`     | The same event is seen again                                    | It never queues a second job                                                                                           |
| `trigger.every`    | The factory is on                                               | It checks every 5 minutes                                                                                              |

> Why: agents post with your account, so remarks made while one worked are its own.

## Dependencies and failures

| Rule                    | When                                                             | Then                                                                                              |
| ----------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `queue.ready`           | Every job a job comes after is done                              | It is ready                                                                                       |
| `queue.retry-once`      | A job's attempt fails                                            | It gets one more attempt; after the second it waits for you to retry it                           |
| `queue.held`            | A job failed for good                                            | Every job waiting on it, down the chain, is held; other branches go on; retrying it releases them |
| `queue.pin-until-start` | A job waits for another                                          | Its pin can still change until a worker takes it                                                  |
| `queue.old-log`         | Factory reads a job log or fixture written by an earlier version | It replays unchanged                                                                              |
| `queue.followup-once`   | An agent reports a follow-up with its result                     | It becomes its own job, once                                                                      |
