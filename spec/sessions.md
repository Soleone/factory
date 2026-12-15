# Sessions

An attempt is one agent session. Factory talks to it as often as it needs; only a new attempt starts fresh.

## Follow-ups and resumes

| Rule                    | When                                                                   | Then                                                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `session.followup`      | The agent stops without reporting a result, or a gate fails            | Factory sends a follow-up in the same session quoting how the run ended or what failed, up to `followups` times (default 2)                |
| `session.followups-out` | The follow-ups are used up                                             | The attempt fails; the next attempt is a fresh session with the earlier attempts' notes and kept work                                      |
| `session.resume`        | A question is answered, a usage limit resets, or the factory restarts  | The same session goes on in the same worktree                                                                                              |
| `session.pause`         | You pause a running job, on the page or with `factory pause <job>`     | Its agent and everything it started stop, detached processes included; the job keeps its session and worktree, spends no attempt and waits |
| `session.unpause`       | You resume a paused job                                                | It takes its place in the queue and the same session goes on in the same worktree, told that what it had started was stopped               |
| `session.never-saved`   | A session was never saved (the run stopped before the agent got going) | It starts over from the prompt in the same worktree, instead of failing the job                                                            |
| `session.lost`          | A pinned, paused job moves to another worker                           | Its session is dropped and it starts fresh there                                                                                           |

## The event stream

| Rule                | When                                                           | Then                                                                                                 |
| ------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `stream.activity`   | An agent works                                                 | The page shows its current tool call ("editing src/sidebar.rs") without the agent's help             |
| `stream.context`    | An attempt ends                                                | It records its peak context, compactions and tokens by kind                                          |
| `stream.idle`       | An agent shows no sign of life for `idle` minutes (default 10) | The attempt times out and its process tree is killed; a long run that keeps working is never cut off |
| `stream.handed-off` | The page shows a running job whose agent already exited        | It says so, once                                                                                     |

## Asking

| Rule                     | When                                                      | Then                                                                                               |
| ------------------------ | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `ask.wait`               | An agent runs `factory ask "<question>"`                  | The job waits for your answer, on the page or with `factory answer`                                |
| `ask.no-answer`          | Nobody answers within 15 minutes                          | The agent goes with its recommendation, and it is recorded as an assumption you can still overrule |
| `ask.assume`             | An agent runs `factory ask ... --assume "<default>"`      | It carries on with the default without waiting                                                     |
| `ask.fine`               | You answer an assumption with "fine" (or ok, yes, agreed) | It closes                                                                                          |
| `ask.change`             | You answer an assumption with anything else               | A job queues after the original, in its role, to change it                                         |
| `ask.names-assumption`   | An answer names an assumption                             | It goes to that one, even while the job waits on a question                                        |
| `ask.claude-question`    | Claude Code asks with its own question tool               | The turn ends as a question for you, without failing the attempt                                   |
| `ask.claude-permissions` | Claude Code asks permission for any other tool            | It is allowed; agents run with full permissions                                                    |

> Why: asking is for decisions too costly to guess (data formats, deleting things, anything public). An agent that asks for everything would turn the factory into a stream of prompts to answer.

## Reporting back

Agents report through the CLI factory names in each prompt; the job is `$FACTORY_JOB`.

| Rule             | When                                                                                                       | Then                                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `report.step`    | An agent runs `factory step "<what>" [--done N --of M]`                                                    | The page shows the latest step on the job                                                                             |
| `report.items`   | An agent runs `factory items <done> [--of N]`, for a job that repeats the same work over N items           | The job shows the count first, next to its title, with a bar; new steps, a pause and later attempts keep it           |
| `report.note`    | An agent runs `factory note "<text>"`                                                                      | The note stays on the job for later attempts and for you                                                              |
| `report.result`  | An agent runs `factory result "<summary>"` with confidence, a link, follow-ups and what it couldn't verify | The job's result shows all of it; follow-ups become jobs and unverified work goes on the checklist                    |
| `report.pr-link` | GitHub has a PR on the job's branch                                                                        | It is the job's PR, over any link in the log                                                                          |
| `report.morning` | You run `factory report`                                                                                   | It shows the last run (or every run with `--all`), then what waits on you: unverified work and assumptions to confirm |
