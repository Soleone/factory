import { PauseIcon, PlayIcon, XIcon } from "lucide-react";
import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useState, type PointerEvent, type ReactNode, type Ref } from "react";
import { api, type Act } from "@/api";
import {
  presetWorkers,
  type Job,
  type Pool as PoolUsage,
  type Preset,
  type Settings,
  type Snapshot,
  type Status,
  type Worker,
} from "@/backend/types.ts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { clock, itemTitle, minutesSince } from "@/format";
import { ItemCount, itemProgress } from "@/ItemCount";
import { PinChip } from "@/PinMenu";
import { ProviderLogo, providerOf, WorkerName } from "@/WorkerName";
import { TierBadge } from "@/TierBadge";
import { ReorderHandle } from "@/ReorderHandle";
import { Row, Section } from "@/Row";
import { RowGroup } from "@/components/variants/item";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/soleone/tooltip/tooltip";
import { StateIcon, StatePill, TaskDetails } from "@/TaskDetails";

function jobMeta(job: Job, byId: Map<string, Job>): string {
  const waiting = job.after.flatMap((id) => {
    const before = byId.get(id);
    return before && before.state !== "done" ? [itemTitle(before.item)] : [];
  });
  const after = waiting.length > 0 && `after ${waiting.join(", ")}`;
  return [job.item.blueprint, job.item.attention, after].filter(Boolean).join(" · ");
}

function Meta({
  job,
  byId,
  settings,
  act,
}: {
  job: Job;
  byId: Map<string, Job>;
  settings: Settings;
  act: Act;
}) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StatePill state={job.state} />
      <PinChip job={job} settings={settings} act={act} />
      {job.machine && <Alone />}
      {jobMeta(job, byId)}
    </span>
  );
}

function Alone() {
  return (
    <Tooltip>
      <TooltipTrigger render={<Badge variant="outline" />}>runs alone</TooltipTrigger>
      <TooltipContent>
        It changes things outside its worktree, so it waits until no other job runs
      </TooltipContent>
    </Tooltip>
  );
}

/** Working is the one filled, accented dot; ready is an empty ring. */
const DOT: Record<Worker["state"], string> = {
  idle: "border border-muted-foreground",
  working: "bg-primary",
  sleeping: "bg-muted-foreground/40",
  paused: "bg-warning",
  stopped: "bg-destructive",
};

/** What a running worker does, and since, until or why. */
function workerState(worker: Worker): string {
  const doing = worker.job ? "working" : worker.state === "idle" ? "ready" : worker.state;
  const when = worker.until
    ? ` until ${clock(worker.until)}`
    : worker.reason
      ? `: ${worker.reason}`
      : ` since ${clock(worker.since)}`;
  return doing + when;
}

/**
 * Each provider's workers as same-size dots, a row per kind of worker, filled while one works.
 * While the factory is off it shows, muted, the workers the settings would start.
 */
function Pool({ status, presets, act }: { status: Status | null; presets: Preset[]; act: Act }) {
  const workers = status?.workers ?? presetWorkers(presets);
  const pools =
    status?.pools ??
    [...new Set(workers.map((worker) => worker.pool))].map((name): PoolUsage => ({
      name,
      limits: 0,
    }));
  return (
    <aside className={`flex flex-col gap-5 lg:col-start-2 ${status ? "" : "opacity-60"}`}>
      {pools.map((pool) => {
        const inPool = workers.filter((worker) => worker.pool === pool.name);
        const busy = inPool.filter((worker) => worker.job).length;
        const kinds = [...new Set(inPool.map((worker) => worker.preset))];
        const paused = status ? inPool.filter((worker) => worker.state === "paused") : [];
        const pause =
          pool.stopped ??
          (pool.until
            ? `${pool.reserved ? "keeps its reserve" : "sleeps"} until ${clock(pool.until)}`
            : "");
        return (
          <section key={pool.name} className="flex flex-col gap-2 text-sm">
            <h2 className="flex items-center justify-between gap-2 font-medium text-muted-foreground">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <ProviderLogo pool={pool.name} />
                {providerOf(pool.name).name}
              </span>
              <span className="text-xs font-normal tabular-nums">
                {status ? `${busy} of ${inPool.length} busy` : `${inPool.length} off`}
              </span>
            </h2>
            <ul className="flex flex-col gap-1.5">
              {kinds.map((kind) => {
                const same = inPool.filter((worker) => worker.preset === kind);
                return (
                  <li key={kind} className="flex items-center justify-between gap-3">
                    <WorkerName of={same[0]} logo={false} />
                    <span className="flex shrink-0 gap-1">
                      {same.map((worker) => (
                        <Tooltip key={worker.id}>
                          <TooltipTrigger
                            render={
                              <span
                                className={`size-2.5 rounded-full ${DOT[worker.job ? "working" : worker.state]}`}
                              />
                            }
                          />
                          <TooltipContent>
                            {worker.id},{" "}
                            {status ? workerState(worker) : "starts when the factory is on"}
                          </TooltipContent>
                        </Tooltip>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
            {pool.limits > 0 && (
              <p className="text-xs text-muted-foreground">
                hit its usage limit {pool.limits}
                {status?.limit == null ? "" : ` of ${status.limit}`} times
              </p>
            )}
            {pause && <p className="text-xs text-warning">{pause}</p>}
            {paused.map((worker) => (
              <p key={worker.id} className="flex items-start justify-between gap-2 text-xs">
                <span className="min-w-0 text-warning">
                  {worker.id} paused: {worker.reason}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => act(() => api.resumeWorker(worker.id))}
                >
                  Resume
                </Button>
              </p>
            ))}
          </section>
        );
      })}
    </aside>
  );
}

/** A job a worker has now, with the worker on it and what it does. */
/** Without a worker the factory is off: the agent keeps working and the next run records it. */
function Running({
  worker,
  job,
  title,
  act,
}: {
  worker?: Worker;
  job: Job;
  title: ReactNode;
  act: Act;
}) {
  // Its agent is being stopped; the worker lets go of it in a moment.
  const pausing = job.blocked === "paused";
  const step = job.notes.findLast(
    (note) => note.kind === "step" && note.attempt === job.attempts.length + 1,
  );
  const said = job.notes.findLast((note) => note.kind !== "step");
  return (
    <Row
      leading={<StateIcon state={job.state} />}
      title={title}
      meta={
        <span className="flex flex-col gap-1">
          {worker ? (
            <span className="flex flex-wrap items-center gap-2">
              <WorkerName of={worker} />
              {[
                `${minutesSince(worker.since)} min`,
                worker.context && `${Math.round(worker.context / 1000)}k context`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          ) : (
            <span>
              {job.exited
                ? "Finished while the factory was off; turn it on to record the result."
                : "Still working while the factory is off; turn it on to pick it back up."}
            </span>
          )}
          {step && (
            <span className="text-foreground">
              {step.text}
              {step.of ? ` (${step.done ?? 0}/${step.of})` : ""}
            </span>
          )}
          {worker?.activity && <span>{worker.activity}</span>}
          {said && (
            <span>
              {clock(said.at)} {said.kind}: {said.text}
            </span>
          )}
        </span>
      }
      progress={itemProgress(job)}
    >
      {job.items && <ItemCount items={job.items} />}
      {!job.image && (
        <Button
          variant="outline"
          size="sm"
          disabled={pausing || job.exited}
          onClick={() => act(() => api.pause(job.id))}
        >
          <PauseIcon data-icon="inline-start" />
          {pausing ? "Pausing…" : "Pause"}
        </Button>
      )}
    </Row>
  );
}

/** The queued jobs the Queue tab lists, so its count and its rows agree. */
export function queued(jobs: Job[]) {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const waiting = jobs.filter((job) => job.state === "queued");
  return {
    picks: waiting.filter((job) => job.source === "pick"),
    auto: waiting.filter((job) => job.source === "auto"),
    fromGoals: waiting.flatMap((job) => {
      // Nodes wait while their goal is paused or awaiting approval.
      const goal = job.of ? byId.get(job.of) : undefined;
      if (goal?.state !== "queued") return [];
      // Milestones group other nodes; they never run themselves.
      if (jobs.some((child) => child.parent === job.id)) return [];
      return [{ job, goal }];
    }),
  };
}

/** A pick that drags only from its handle, so touching the rest of it scrolls the page. */
function Pick({
  ref,
  job,
  onDragEnd,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  job: Job;
  onDragEnd: () => void;
  children: (grip: { onPointerDown: (event: PointerEvent<HTMLSpanElement>) => void }) => ReactNode;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      ref={ref}
      as="div"
      value={job.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      transition={{ duration: 0.15, ease: "easeOut" }}
      whileDrag={{ scale: 1.02, boxShadow: "0 10px 28px rgb(0 0 0 / 0.18)" }}
      exit={{ opacity: 0, x: 64, transition: { duration: 0.2 } }}
      className="relative rounded-md"
    >
      {children({ onPointerDown: (event) => controls.start(event) })}
    </Reorder.Item>
  );
}

/** Glides to its new place when the order changes, and slides out to the right when it leaves the queue. */
function Glide({ ref, children }: { ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <motion.div
      ref={ref}
      layout="position"
      exit={{ opacity: 0, x: 64 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </motion.div>
  );
}

export function QueueView({
  snapshot,
  act,
  onAdd,
}: {
  snapshot: Snapshot;
  act: Act;
  onAdd: (view: "candidates" | "job") => void;
}) {
  const { jobs, status, on, settings } = snapshot;
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const { picks, auto, fromGoals } = queued(jobs);
  // The order while a pick is dragged, held until the move is saved so the list doesn't jump back.
  const [order, setOrder] = useState<string[]>();
  const shown = order ? order.flatMap((id) => picks.filter((job) => job.id === id)) : picks;
  const drop = async (job: Job) => {
    const index = order?.indexOf(job.id) ?? -1;
    if (index >= 0 && index !== picks.indexOf(job)) await act(() => api.move(job.id, index));
    setOrder(undefined);
  };
  const details = (job: Job, removable: boolean) => (
    <TaskDetails
      item={job.item}
      job={job}
      snapshot={snapshot}
      act={act}
      actions={
        removable && (
          <Button
            variant="destructive"
            size="sm"
            className="sm:mr-auto"
            onClick={() => act(() => api.remove(job.id))}
          >
            Remove from queue
          </Button>
        )
      }
    />
  );
  const remove = (job: Job) => (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Remove from queue"
            onClick={() => act(() => api.remove(job.id))}
          />
        }
      >
        <XIcon />
      </TooltipTrigger>
      <TooltipContent>Remove from queue</TooltipContent>
    </Tooltip>
  );

  // Off, the agents it handed off keep working with no worker to show.
  const running =
    on && status
      ? status.workers.flatMap((worker) => {
          const job = worker.job && byId.get(worker.job);
          return job ? [{ worker, job }] : [];
        })
      : jobs.filter((job) => job.state === "running").map((job) => ({ worker: undefined, job }));

  const stopping = new Set(running.map(({ job }) => job.id));
  const paused = jobs.filter(
    (job) => job.blocked === "paused" && !job.goal && !stopping.has(job.id),
  );

  return (
    <div className="grid gap-8 pt-2 lg:grid-cols-[1fr_15rem]">
      <Pool status={on ? status : null} presets={settings.presets} act={act} />
      <div className="flex min-w-0 flex-col gap-8 lg:row-start-1">
        {running.length > 0 && (
          <Section title={`Running (${running.length})`}>
            <RowGroup>
              {running.map(({ worker, job }) => (
                <Running
                  key={job.id}
                  worker={worker}
                  job={job}
                  title={details(job, false)}
                  act={act}
                />
              ))}
            </RowGroup>
          </Section>
        )}
        {paused.length > 0 && (
          <Section title={`Paused (${paused.length})`}>
            <RowGroup>
              {paused.map((job) => (
                <Row
                  key={job.id}
                  leading={<StateIcon state="paused" />}
                  title={details(job, !job.of)}
                  meta={jobMeta(job, byId)}
                  progress={itemProgress(job)}
                >
                  {job.items && <ItemCount items={job.items} />}
                  <Button variant="outline" size="sm" onClick={() => act(() => api.resume(job.id))}>
                    <PlayIcon data-icon="inline-start" />
                    Resume
                  </Button>
                </Row>
              ))}
            </RowGroup>
          </Section>
        )}
        <Section title={`Your picks (${picks.length})`}>
          {picks.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Nothing picked</EmptyTitle>
                <EmptyDescription>
                  Picks go before anything auto mode queues. Find work under Candidates, or write a
                  job of your own.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent className="flex-row justify-center">
                <Button variant="outline" onClick={() => onAdd("candidates")}>
                  Browse candidates
                </Button>
                <Button variant="outline" onClick={() => onAdd("job")}>
                  Write your own
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Reorder.Group
              as="div"
              axis="y"
              values={shown.map((job) => job.id)}
              onReorder={setOrder}
              className="flex flex-col gap-1.5"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {shown.map((job, index) => (
                  <Pick key={job.id} job={job} onDragEnd={() => void drop(job)}>
                    {(grip) => (
                      <Row
                        leading={
                          <span className="flex items-center gap-1">
                            <ReorderHandle
                              label={itemTitle(job.item)}
                              index={index}
                              count={shown.length}
                              onMove={(target) => void act(() => api.move(job.id, target))}
                              grip={grip}
                            />
                            <StateIcon state={job.state} />
                          </span>
                        }
                        title={details(job, true)}
                        meta={<Meta job={job} byId={byId} settings={settings} act={act} />}
                      >
                        {remove(job)}
                      </Row>
                    )}
                  </Pick>
                ))}
              </AnimatePresence>
            </Reorder.Group>
          )}
        </Section>

        {fromGoals.length > 0 && (
          <Section title={`From goals (${fromGoals.length})`}>
            <RowGroup>
              <AnimatePresence mode="popLayout" initial={false}>
                {fromGoals.map(({ job, goal }) => (
                  <Glide key={job.id}>
                    <Row
                      leading={<StateIcon state={job.state} />}
                      title={details(job, false)}
                      meta={
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {job.tier && <TierBadge tier={job.tier} />}
                          {job.machine && <Alone />}
                          {goal.item.title}
                        </span>
                      }
                    />
                  </Glide>
                ))}
              </AnimatePresence>
            </RowGroup>
          </Section>
        )}

        <Section title={`Auto (${auto.length})`}>
          {auto.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {settings.auto.on
                ? "Auto mode tops this up to 5 jobs per worker while the factory is on."
                : "Auto mode is off. Turn it on to keep the queue topped up from workwork."}
            </p>
          ) : (
            <RowGroup>
              <AnimatePresence mode="popLayout" initial={false}>
                {auto.map((job) => (
                  <Glide key={job.id}>
                    <Row
                      leading={<StateIcon state={job.state} />}
                      title={details(job, true)}
                      meta={<Meta job={job} byId={byId} settings={settings} act={act} />}
                    >
                      {remove(job)}
                    </Row>
                  </Glide>
                ))}
              </AnimatePresence>
            </RowGroup>
          )}
        </Section>
      </div>
    </div>
  );
}
