# Page

The web page `factory serve` gives. It reads and writes the same state as the CLI.

## Navigation

| Rule                  | When                                                | Then                                                                                            |
| --------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `page.tabs`           | The page shows                                      | Tabs for Inbox, Queue, Goals and Results; Activity sits next to Results                         |
| `page.landing`        | The page opens while anything blocks work           | It opens on the Inbox; otherwise on the Queue                                                   |
| `page.inbox-badge`    | Something blocks work                               | The Inbox tab's count uses the accent color; otherwise it is muted                              |
| `page.project-filter` | You pick a project next to the tabs                 | Every tab shows only that project; there is no other project filter                             |
| `page.add-work`       | You press Add work                                  | One dialog gathers every way in: a job of your own, a goal, an image, candidates and blueprints |
| `page.job-repo`       | You open Add work → Job                             | Repo starts with the filtered project if it is available in the picker; you can change it       |
| `page.activity`       | You click an Activity entry                         | That job's details open in place                                                                |
| `page.old-links`      | A link names a tab from before the tabs were merged | It still opens what it named                                                                    |

## Keys

| Rule          | When                                                                  | Then                                                    |
| ------------- | --------------------------------------------------------------------- | ------------------------------------------------------- |
| `keys.go`     | `g` then `i`, `q`, `g` or `r`, outside a field or dialog              | The page jumps to Inbox, Queue, Goals or Results        |
| `keys.rows`   | `j`/`k` or the arrows on any list, in the open dialog if there is one | Focus moves between rows; Home and End jump to the ends |
| `keys.open`   | Enter on a row                                                        | It opens as a click on its title would                  |
| `keys.peek`   | Right on a row                                                        | Its fold-out opens or closes                            |
| `keys.fields` | Keys go to a field, a menu or a select                                | Rows ignore them                                        |
| `keys.images` | Left or Right in an open image                                        | The previous or next image shows                        |

## Layout

| Rule                  | When                                                       | Then                                                                                                                                             |
| --------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `layout.no-reflow`    | You select, change or clear a selection                    | Headings, rows and controls around it don't move; space for counts and batch actions is kept even when they're unavailable, at narrow widths too |
| `layout.dialog-edges` | A dialog switches tabs or reveals a field                  | Its top, left and right edges stay still; only the bottom moves, and only the active panel scrolls                                               |
| `layout.page-edges`   | You switch between a tab that scrolls and one that doesn't | The header and content don't shift sideways                                                                                                      |
| `layout.no-scrollbar` | A list or graph is laid out                                | It never needs a horizontal scroll bar on the page; the tabs scroll on their own on a phone                                                      |
| `layout.drag-handle`  | You drag to reorder (queue, presets)                       | Only the handle drags, so touching a row elsewhere scrolls on a phone; the rows around it slide to their new places as you move                  |
| `layout.whole-row`    | You click empty space in a row                             | It opens like its title                                                                                                                          |

## Feedback

| Rule                     | When                                                        | Then                                                                                        |
| ------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `feedback.tooltips`      | You hover a control whose purpose isn't plain from its icon | A near-instant tooltip explains it; never a native title                                    |
| `feedback.confirm`       | An action needs confirming                                  | A styled confirm dialog asks; never a native alert or confirm                               |
| `feedback.loading`       | An action takes a moment (planning, refreshing candidates)  | It shows it's working right away                                                            |
| `feedback.dismiss-error` | An error shows below the header                             | It can be dismissed                                                                         |
| `feedback.primary`       | A view has buttons                                          | Primary is used sparingly, for the one main action (Save in Settings)                       |
| `feedback.roles`         | A role shows anywhere                                       | It looks the same everywhere: grunt muted, builder and communicator each in their own color |
| `feedback.times`         | A time of day shows                                         | It says am or pm                                                                            |

## Header

| Rule                   | When                       | Then                                                                                                                                                                                                                                                                                                             |
| ---------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `header.turn-on`       | You press Turn on          | A dialog shows the run's settings, filled from Settings, to change for this run                                                                                                                                                                                                                                  |
| `header.turn-on-shift` | You shift-click Turn on    | The factory turns on with those defaults, without the dialog                                                                                                                                                                                                                                                     |
| `header.logo`          | Workers are at work        | The logo animates, in the theme's colors                                                                                                                                                                                                                                                                         |
| `header.usage`         | A pool's usage can be read | A ring per provider shows what's left: the 5-hour window inside, the 7-day window as the ring, in the warning color when low and the error color when out; hovering shows when each resets. A reading over 7 minutes old fades the ring; over 30 minutes old it shows `?` and hovering still has the old reading |
| `header.pool`          | The page shows             | Every worker shows as a dot of the same size, grouped by pool, lit while it works; before the factory is on they show muted                                                                                                                                                                                      |
| `header.version`       | You open Settings          | Its footer shows factory's version                                                                                                                                                                                                                                                                               |

## Demo

| Rule            | When                         | Then                                                                                                                                                        |
| --------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `demo.data`     | You open the Factory demo    | Factory opens on a populated sample Inbox without signing in. The queue, goal, candidates, results, PRs, images and chat use synthetic data.                |
| `demo.simulate` | You start or stop a demo run | The first queued pick shows a sample worker while the simulation is on and goes back to queued when it stops. No work is executed.                          |
| `demo.isolated` | You use the Factory demo     | The UI discloses the simulation and uses browser memory for workspace changes, resetting on reload. It has no connection to real Factory or other services. |
