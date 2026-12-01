# factory

Works coding tasks with headless `claude` and `pi`, until their usage limits run out. Two modes share one queue:

- **Maintenance:** small independent jobs from what [workwork](https://github.com/Soleone/workwork) finds across your repos. You pick them, or auto mode keeps the queue topped up overnight. In the morning, the results list what each agent did, with the PR it opened.
- **Goals:** one large task, split into a graph of jobs that run in dependency order, several at once where they don't touch the same files, each building on the last, across usage resets. Every job merges into the goal's own integration branch; the final PR into main is yours to merge.

```sh
npm install -g @soleone/factory
factory serve    # http://127.0.0.1:7040
```

Needs node 22+, git, [workwork](https://github.com/Soleone/workwork) 0.3 or later, `gh`, and whichever of `claude` and `pi` you use, logged in. Images need `codex`, logged in to ChatGPT.

## How it works

[spec/](spec/README.md) says exactly what factory does, area by area. In short:

- **Jobs** are what agents work: workwork candidates, prompts of your own, a goal's nodes, image prompts, and fixes, reviews and conflict jobs factory writes itself. A model only ever does one job, as a child process that exits; scheduling, checks, merges, limits and retries are plain code. ([Queue](spec/queue.md))
- **Workers** come from presets (agent, model, effort, count). Jobs can ask for a role (communicator, builder or grunt), and a pool is one account's usage limit: a limit of 1 stops a pool at its first hit, and reserves keep part of a 5-hour window for other apps. Each worker gets its own worktree; your checkout is never touched. ([Workers](spec/workers.md))
- **Sessions:** an attempt is one agent session. Failed gates and unfinished exits get follow-ups in the same session, and answers, resets and restarts resume it. Agents report steps, notes, questions and results through the CLI. ([Sessions](spec/sessions.md))
- **Goals** split one large task into a graph that runs in dependency order on its own integration branch, with gates, memory, checkpoints and replans. The final PR into main is yours to merge. ([Goals](spec/goals.md), [plan format](spec/plan-format.md))

  ```sh
  factory goal new "GPUI client for Tasks" --repo ~/src/tasks --brief brief.md   # or --project NAME
  factory goal show gpui-client       # the graph before anything runs: tiers, critical path, estimate
  factory goal approve gpui-client
  ```

- **Results** link each job's PR, with its description and diff, merge, rebase, close, the merge train and reviews by another role. The **Inbox** collects everything that waits on you. ([Results](spec/results.md))
- **Images** run `codex exec` on codex workers, overnight with the rest. ([Images](spec/images.md))
- **Live Agent** is a chat beside every tab about what to queue and what to do with results. ([Live Agent](spec/live-agent.md))

## Agents report back

Through the CLI, which factory names in each prompt (the job is `$FACTORY_JOB`):

```sh
factory step "<what you're doing>" [--done N --of M]   # progress; the page shows the latest
factory note "<text>"                                  # worth knowing later
factory ask "<question>" --assume "<default>"          # carry on with the default; you answer later
factory ask "<question>"                               # the job waits for your answer
factory result "<summary>" --confidence high --url LINK --followup "<task>" --unverified "<what>"
```

The prompt tells agents to decide what a reasonable engineer would and note the call; a plain question waits for you, but only 15 minutes before the agent goes with its recommendation.

## Commands

The page and the CLI do the same things on the same state; `serve` is only an interface, and the factory runs without it. `factory` alone prints the basics, and `factory help <topic>` the rest, one topic at a time.

```sh
factory start [run options]   # turn on, in the background (factory run: in the foreground)
factory stop [--kill]         # turn off; agents at work finish and are recorded first
factory status                # on or off, each pool and its workers, the queue
factory add <id>... [--repo DIR] [--tier T | --preset ID | --agent NAME --model M --effort E] [--after JOB]...
                              # use the candidates the page lists; ask workwork only for missing ids
factory add --prompt FILE --tier grunt [--repo DIR]   # a job of your own, without workwork
factory move <job> <N> | pin <job> [--tier T | --preset ID | --agent NAME]
factory remove <job> | retry <job> | answer <job> "<text>" | verify <job> [NEED]
factory review <job> [--agent pi] # another role (or agent) reviews the PR; findings queue a fix
factory merge <job>...           # put their PRs on the merge train of the running serve
factory rebase <job> | close <job> | followup <job> "<task>"
factory wait <job> [--timeout MIN]
factory tail                      # follow every job event, one line each
factory auto on|off
factory report [--all]            # the last run (or every run), then what waits on you
factory inbox                     # the page's Inbox, read from the running serve
factory goal new|import|check|show|approve|pause|resume|cancel|replan|tier|drop|export ...
factory serve [--port 7040] [--host 127.0.0.1]
```

Run options: `--workers ID=N` (this run's count for a preset, repeat per preset), `--limit N|none` (per pool), `--until HH:MM` (start nothing new after), `--idle MIN`.

`serve` listens on 127.0.0.1. Anyone who can reach it can queue jobs and turn the factory on, and the agents run with full permissions, so it amounts to running commands on your machine. Reach it from a phone through something like `tailscale serve`, not with `--host 0.0.0.0` on a network you don't trust.

## Settings

`settings.json` in the state folder, also edited from the page:

```json
{
  "presets": [
    { "id": "opus", "agent": "claude", "model": "opus", "effort": "high" },
    {
      "id": "sol",
      "agent": "pi",
      "model": "openai-codex/gpt-6.2-sol",
      "effort": "high",
      "workers": 2
    },
    {
      "id": "luna",
      "agent": "pi",
      "model": "openai-codex/gpt-6-luna",
      "effort": "max",
      "workers": 3
    },
    { "id": "haiku", "agent": "claude", "model": "haiku", "workers": 2 }
  ],
  "tiers": { "communicator": ["opus"], "builder": ["sol", "opus"], "grunt": ["luna", "haiku"] },
  "limit": 1,
  "reserves": { "openai-codex": 5 },
  "idle": 10,
  "capabilities": ["display"],
  "env": {
    "/home/me/src/tasks": { "RUSTC_WRAPPER": "sccache", "CARGO_TARGET_DIR": "{worktree}/target" }
  },
  "store": "local"
}
```

A preset's `workers` defaults to 1. It may also set `pool` (default: claude, or pi's provider), `compactAt` and `followups` (default 2). `env` applies per repo to agents and gates; `{worktree}` becomes the worktree's path. Settings from before 0.6 had `agents`, a hidden worker each; they become the first presets on the next read.

## State

In `$DATA/apps/factory/` when `DATA` is set, otherwise `~/.local/share/factory/`:

- `settings.json`
- `jobs.jsonl`: append-only events, so the CLI, the factory and the page never overwrite each other; the queue, goals and results are what replaying it gives
- `triggers.json`: the events triggers already queued a job for
- `candidates.json`: what workwork found in each of your repos under $SRC, refreshed from the page (every repo, one project or one blueprint), or by auto mode when older than 6 hours
- `runs/<run>/<job>-<attempt>/`: `prompt.md`, `turn-N.md` for each later turn, and `agent.log` with the runner's event stream
- `running/<job>.json`: an attempt in progress or paused: its session, worktree and turn
- `sessions/`: pi's session files for job attempts (Claude Code keeps its own)
- `chats.json`, `chats/`, `chat-sessions/`: the Live Agent's chats
- `worktrees/<repo>/<n>/`
- `status.json`, `factory.pid`, `factory.log`: the current run, its pools and workers

## Why not an LLM loop

This replaces an assistant that ran the night from inside chat turns. It stopped whenever a turn ended, built its own queue, guards and "authorization" out of prompts, then got blocked by them, and rewrote its own instructions after every failure. The tasks themselves went fine. So here the loop is plain code, and a model only ever does one task, as a child process that exits. Nothing a model says decides what runs next, except through a plan that code validates.

## Development

```sh
pnpm install --frozen-lockfile
pn dev
pnpm check && pnpm test
```

Routine checks use a [reviewed vendor baseline](docs/vendor.md), not the live registries.

The page is built on the [kit](https://github.com/Soleone/kit) web stack: Vite+, React, shadcn base-nova and the @soleone theme. `src/backend/` holds the CLI, the factory and the server; `src/` the page. `pn dev` runs Vite with hot reload at http://localhost:7040 in front of `factory serve` on 7041, which restarts when `src/backend/` changes. It uses your real state folder, so Turn on starts real agents. `pn build` bundles the CLI to `dist/cli.mjs` and the page to `dist/web/`. The Tasks store test runs against Tasks' own checkout (`$SRC/products/tasks/bin/tasks-cli`, or `TASKS_CLI`) and is skipped without it. The goal export test fakes `zip` and checks what it was given; the real-archive test, `vp test run tests/goals.test.ts -t "real zip"`, needs `zip` and `unzip` on PATH and is skipped without them.

### Try the UI with dummy data

Run `pnpm dev:demo` and open [factory (demo)](http://localhost:7042). Browse sample candidates, reorder the queue, retry a failed job, review sample PRs, open the sample goal's graph, look at a sample image job's variants, or try the run and settings controls. Turn on shows simulated workers without executing any jobs.

The demo does not start `factory serve`, call `workwork` or GitHub, or read or write your real Factory state. Changes are shared across tabs and reset when you restart the demo server.

### Release

From `main` with a clean working tree, authenticated Git push access, and pnpm logged in to npm (`pn whoami`):

```sh
pn release             # choose patch, minor or major, then confirm each step
pn release --dry-run   # preview without changing files, publishing or pushing
```

With Vite+, `pn` is shorthand for `pnpm`. The release command asks for the version, updates `CHANGELOG.md` from conventional commits, commits and tags `vX.Y.Z`, and pushes. Factory publishes `@soleone/factory` to npm locally rather than building native apps in Actions. Checks and tests run before releasing; `prepublishOnly` builds the CLI before publishing. Dry runs skip these hooks, so run the development checks above separately.

## License

MIT
