import { expect, test } from "vite-plus/test";
import type { ResultsPage, Snapshot } from "../src/backend/types.ts";
import { createDemo, demoImageUrl } from "../src/demo.ts";
import { inbox } from "../src/inbox.ts";
import type { PiRecord } from "../src/pi.ts";

const state = (demo: ReturnType<typeof createDemo>) => demo.call("GET", "/api/state") as Snapshot;

test("demo.data: a fresh workspace has Inbox decisions, a goal, and reviewable sample results", () => {
  const demo = createDemo();
  const snapshot = state(demo);
  expect(inbox(snapshot).stopped.map(({ job }) => job.item.title)).toContain(
    "Test reconnect after timeout",
  );
  expect(snapshot.jobs.find((job) => job.goal)?.item.title).toBe("Export to every format");
  expect(demo.call("GET", "/api/projects")).toEqual(["/demo/atlas", "/demo/relay"]);

  const results = demo.call("GET", "/api/results?repo=/demo/atlas&limit=1") as ResultsPage;
  expect(results.finished).toHaveLength(1);
  expect(results.total).toBeGreaterThan(1);
  expect(results.finished[0].item.repo).toBe("/demo/atlas");
  expect(demo.call("GET", "/api/jobs/result1/pr")).toMatchObject({
    body: expect.stringContaining("not real"),
    diff: expect.stringContaining("quotes commas"),
  });
  expect(demoImageUrl("1-1.svg")).toMatch(/^data:image\/svg\+xml,/);
});

test("demo.simulate: the run only labels a sample worker and puts the job back on stop", () => {
  const demo = createDemo();
  const before = state(demo);
  const next = before.jobs.find((job) => job.source === "pick" && job.state === "queued")!;

  demo.call("POST", "/api/on", { workers: {}, limit: 2 });
  const running = state(demo);
  expect(running.on).toBe(true);
  expect(running.status?.workers).toContainEqual(
    expect.objectContaining({
      job: next.id,
      state: "working",
      activity: expect.stringContaining("Simulated"),
    }),
  );
  expect(running.jobs.find((job) => job.id === next.id)).toEqual({ ...next, state: "running" });

  demo.call("POST", "/api/off");
  expect(state(demo)).toEqual(before);
});

test("demo.isolated: queue edits stay in one workspace and real integrations are unavailable", () => {
  const demo = createDemo();
  const retry = state(demo).jobs.find((job) => job.state === "failed")!;
  demo.call("POST", `/api/jobs/${retry.id}/retry`);
  expect(state(demo).jobs.find((job) => job.id === retry.id)?.state).toBe("queued");
  expect(state(createDemo()).jobs.find((job) => job.id === retry.id)?.state).toBe("failed");

  expect(() => demo.call("POST", "/api/repos/clone", { name: "sample" })).toThrow(
    "not available in the demo",
  );
  expect(() => demo.call("GET", "/api/jobs/goal/export")).toThrow("not available in the demo");
  expect(() => demo.attemptText("/demo/unknown.log", "log")).toThrow("No sample attempt found");
});

test("demo.isolated: messages receive a canned reply without a session or provider", () => {
  const demo = createDemo();
  const records: PiRecord[] = [];
  const unsubscribe = demo.listen((record) => records.push(record));
  demo.call("POST", "/api/chat/new");
  demo.call("POST", "/api/chat", { message: "What should I review?" });
  expect(records.at(-1)?.message).toMatchObject({
    role: "assistant",
    content: [{ type: "text", text: expect.stringContaining("This is a canned reply") }],
  });
  unsubscribe();
});
