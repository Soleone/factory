# Results

Each finished job is a result, linked to the PR it opened. Results and the Inbox are where you spend your attention in the morning.

## Results

| Rule                | When                                               | Then                                                                                                                                                 |
| ------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `result.list`       | You open Results                                   | Each job shows its result, its PR and its logs; nothing outside `runs/` is served                                                                    |
| `result.window`     | The page polls                                     | It gets a bounded window of results, and reads older results and their actions on demand                                                             |
| `result.row`        | A result shows in the list                         | Every row has the same height and the same parts in the same places, whatever kind of job it is; a fold-out (Right, or its icon) shows more in place |
| `result.attention`  | A result came from a skim or decide blueprint      | The row shows skim or decide in place of a review status                                                                                             |
| `result.details`    | You open a result                                  | Its details have tabs for the prompt, the log, the PR description and the diff                                                                       |
| `result.diff`       | You read a diff                                    | Lines carry old and new line numbers, and a menu at the top jumps to each changed file                                                               |
| `result.batch`      | You select results                                 | Batch actions (dismiss, merge) replace the filters; one checkbox on top selects all                                                                  |
| `result.dismiss`    | You dismiss a result                               | It leaves the list                                                                                                                                   |
| `result.error-pill` | An action on a result fails while you're elsewhere | Its row gets a new-error pill; opening it shows the error in a popover, and after that the row keeps the short error inline                          |
| `result.ask`        | A result failed, or the train skipped it           | Its Ask button starts a Live Agent chat with the question written                                                                                    |

> Why: you press merge and move on, so an error must find its row, not a banner at the top.

## Pull requests

| Rule                  | When                                                             | Then                                                                                               |
| --------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `pr.merge-ready`      | You merge a job's PR                                             | It merges only once GitHub says it's ready                                                         |
| `pr.rebase`           | A PR has conflicts                                               | Rebase shows in place of merge; a rebase that stops on real conflicts queues a job to resolve them |
| `pr.close`            | You close a job's PR                                             | It closes on GitHub and the result says so                                                         |
| `pr.screenshots`      | A job's change affects visuals                                   | Its PR carries screenshots                                                                         |
| `train.one-at-a-time` | You put several PRs on the merge train                           | It merges them one after another per repo, rebasing as it goes                                     |
| `train.skip-closed`   | A PR on the train is no longer open                              | The train skips it and goes on                                                                     |
| `train.keep-running`  | The factory is turned off while a train or its conflict job runs | They finish and update the results                                                                 |

## Reviews

| Rule                | When                                                           | Then                                                                                                      |
| ------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `review.other-role` | You ask for a review of a result (Review, or `factory review`) | Another role checks the PR (a builder, or a communicator for a builder's work) and comments what it found |
| `review.fix`        | The review finds problems                                      | A fix queues on the same PR, by the author's role                                                         |

## Inbox

| Rule             | When                                                      | Then                                                                                                                                                                                                                                  |
| ---------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inbox.groups`   | Something waits on you                                    | On top, what holds work up until you act (questions, checkpoints and plans to approve, jobs that failed twice), oldest first; below, what agents carried on past (PRs to merge, assumptions to confirm, work to verify), newest first |
| `inbox.leaves`   | An assumption is answered, a PR merged, or a job paused   | It leaves the Inbox; goal nodes' PRs never show there, since factory merges them                                                                                                                                                      |
| `inbox.holds`    | A job in the Inbox holds unfinished jobs that wait for it | The Inbox says so                                                                                                                                                                                                                     |
| `inbox.cli`      | You run `factory inbox`                                   | It prints the same two groups with counts, kinds, context, job ids and PRs, read from the running `factory serve`                                                                                                                     |
| `inbox.empty`    | Nothing waits, or one group is empty                      | It says so                                                                                                                                                                                                                            |
| `inbox.no-serve` | No `factory serve` runs                                   | `factory inbox` says how to start it                                                                                                                                                                                                  |
| `inbox.title`    | A workwork job's title names its target                   | The Inbox puts the blueprint and target in front                                                                                                                                                                                      |
