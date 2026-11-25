# Goals

A goal is one large task split into a graph of nodes that run in dependency order, several at once where they don't touch the same files, each building on the last, across usage resets. The final PR into main is yours to merge.

## Starting and planning

| Rule                       | When                                                                                                       | Then                                                                                                                 |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `goal.new`                 | You start a goal with a title, a repo and a brief (Add work → Goal, `factory goal new`, or the Live Agent) | A communicator decomposes it into a plan, which factory validates and imports; the goal then waits for your approval |
| `goal.new-project`         | You pick New project... in the repo list, or pass `--project NAME`                                         | Factory creates `$SRC/<name>` and a private GitHub repo of the same name, pushed as its origin                       |
| `goal.decomposer-followup` | The decomposer's plan is invalid                                                                           | It gets a follow-up with the problems, and the goal waits with the fixed plan                                        |
| `goal.import`              | You import a plan (JSON or YAML, pasted or `factory goal import`)                                          | It is validated and imported, then waits for approval                                                                |
| `goal.check`               | A plan has problems                                                                                        | The error lists every one of them, and nothing changes                                                               |
| `goal.show`                | You look at a goal before it runs (`factory goal show`, or its view)                                       | It shows nodes layered by dependency depth, their roles, the critical path, and what waits on you                    |
| `goal.approve`             | You approve the plan                                                                                       | Its nodes queue                                                                                                      |
| `goal.prompt`              | You open a goal                                                                                            | It shows the brief that started it                                                                                   |

> Why: bad decomposition is the expensive failure, so nothing runs before you've seen the plan.

## Plans

The format is in [plan-format.md](plan-format.md).

| Rule                     | When                                            | Then                                                                                                |
| ------------------------ | ----------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `plan.milestone-fields`  | A plan node has children                        | It needs only a key, a title and `after`; a node that runs needs the rest                           |
| `plan.no-self-wait`      | A node waits for the milestone that contains it | The plan is rejected                                                                                |
| `plan.edit-before-start` | A node hasn't started                           | It can move to another role or be dropped; what waited on a dropped node waits on what it waited on |

## Running

| Rule                     | When                                               | Then                                                                                                                                                        |
| ------------------------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `goal.branches`          | A goal runs                                        | It gets `goal/<slug>` on origin; each node works on `node/<slug>/<key>` from the integration branch's head, commits and pushes, and never opens a PR itself |
| `goal.merge`             | A node's gates pass                                | Factory rebases it onto the integration branch, opens its PR, merges it, then runs the goal's gates                                                         |
| `goal.final-pr`          | Every node is done                                 | Factory opens the integration branch's PR into main; merging it stays yours                                                                                 |
| `goal.conflicts`         | A node no longer rebases                           | A job to resolve the conflicts queues on its branch, then it merges                                                                                         |
| `goal.red`               | The integration branch fails the goal's gates      | The goal pauses and a fix queues at the front                                                                                                               |
| `goal.review`            | A node asks for a review by another role           | The review runs before it merges; findings become a fix on its branch                                                                                       |
| `goal.held`              | A goal is at a checkpoint or paused                | Its nodes wait, except factory's own jobs at a checkpoint                                                                                                   |
| `goal.checkpoint-reason` | A goal waits at a checkpoint                       | It says why, until you approve                                                                                                                              |
| `goal.group-done`        | A milestone's children are all done                | It is done; it and its children wait for what it comes after                                                                                                |
| `goal.rebase-main`       | A milestone is done                                | Factory rebases the integration branch onto main and queues a replan                                                                                        |
| `goal.memory`            | A node runs                                        | Its prompt carries the goal summary, what its dependencies delivered, and a pointer to `.factory/<slug>.md`, where nodes leave decisions for the next       |
| `goal.cancel-running`    | You cancel a goal while a node runs                | The node is neither delivered nor reopened                                                                                                                  |
| `goal.cancel-asking`     | You cancel a goal while a node waits on a question | The waiting job is removed                                                                                                                                  |

## Replans and budgets

| Rule               | When                                                                         | Then                                                                                                            |
| ------------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `goal.replan`      | A node fails for good, a milestone is done, or you run `factory goal replan` | A replan queues; it may change only what hasn't started                                                         |
| `goal.replan-cap`  | A replan changes more than a quarter of what's left                          | It is applied, then the goal waits for your approval before anything runs                                       |
| `goal.replan-last` | A replan is the last job to finish                                           | The goal still opens its final PR                                                                               |
| `goal.budget`      | A goal reaches its attempt budget                                            | It waits at a checkpoint; approving adds the same budget again                                                  |
| `goal.unverified`  | A plan writer couldn't check something                                       | It stays in its result; a node's unverified work goes on the checklist                                          |
| `goal.export`      | You export a goal                                                            | One zip holds its jobs, events, attempt folders, memory, plan and PRs, for an agent to review how the goal went |

## The Tasks mirror

| Rule              | When                                                                                               | Then                                                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `tasks.mirror`    | Settings has `"store": "tasks"` and a Tasks home                                                   | Goals and everything under them show in Tasks, kept in step every few seconds; factory's log stays the source of truth |
| `tasks.back`      | You cancel a goal or node in Tasks, edit a node that hasn't started, or add a subtask under a goal | It comes back to factory; a #grunt, #builder or #communicator tag sets a new node's role                               |
| `tasks.overwrite` | Anything else is changed in Tasks                                                                  | The next pass overwrites it                                                                                            |
