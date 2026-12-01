# CLI

`factory` is the one interface agents and scripts use. The page calls the same operations.

## On and off

| Rule          | When                                                     | Then                                                                                                                                                |
| ------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run.start`   | `factory start` (or `run` in the foreground), or Turn on | The factory works the queue until told to stop, until every pool is out, or until `--until`; with nothing to do it idles and wakes when jobs arrive |
| `run.stop`    | `factory stop`, or Turn off                              | Nothing new starts; agents at work finish and their attempts are recorded, and their jobs stay in the queue as running until then                   |
| `run.kill`    | `factory stop --kill`                                    | Agents are stopped and their jobs go back to the queue, their work kept                                                                             |
| `run.upgrade` | Factory or serve restarts while agents work              | The agents finish, and the restarted factory records them or resumes their sessions                                                                 |

> Why: turning off means "start nothing new", not "throw away what's half done".

`factory workers add PRESET` and `factory workers remove ID` make the same [live worker changes](workers.md#presets-and-workers) as the page, without serve.

## Serve

| Rule             | When                                        | Then                                                                                                                                                                               |
| ---------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `serve.local`    | `factory serve`                             | It listens on 127.0.0.1:7040 unless told otherwise                                                                                                                                 |
| `serve.optional` | Serve isn't running                         | The factory works the same; only the page and `factory inbox` need it                                                                                                              |
| `serve.identity` | You use GitHub profile in Settings → GitHub | The fields fill from the signed-in `gh` account with its noreply address but don't save until you do; saved values reload, and clearing both falls back to Git's own configuration |

## Help

| Rule            | When                   | Then                                                                     |
| --------------- | ---------------------- | ------------------------------------------------------------------------ |
| `cli.overview`  | `factory` alone        | It prints the basics, short enough for an agent to read at once          |
| `cli.topics`    | `factory help <topic>` | It prints one topic in full                                              |
| `cli.queue-ops` | `factory move`, `pin`  | They reorder and pin the queue exactly as the page and the Live Agent do |
| `cli.wait`      | `factory wait <job>`   | It returns when the job finishes, or after `--timeout` minutes           |
| `cli.tail`      | `factory tail`         | It follows every job event, one line each                                |
