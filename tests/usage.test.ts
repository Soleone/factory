import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vite-plus/test";
import { readUsage, usageCache } from "../src/backend/usage.ts";

const minute = 60_000;
const codexUsage = {
  rate_limit: {
    primary_window: { used_percent: 30, reset_at: 2_000_000_000 },
    secondary_window: null,
  },
};

test("reserve.read-rate: the page and reserve reader share quota reads and back off per pool", async () => {
  const home = mkdtempSync(join(tmpdir(), "factory-usage-"));
  const auth = join(home, ".pi", "agent");
  mkdirSync(auth, { recursive: true });
  writeFileSync(
    join(auth, "auth.json"),
    JSON.stringify({
      "openai-codex": { access: "test", accountId: "test" },
      anthropic: { access: "test" },
    }),
  );
  vi.stubEnv("HOME", home);
  vi.stubEnv("USERPROFILE", home);
  let now = Date.UTC(2026, 0, 1);
  vi.spyOn(Date, "now").mockImplementation(() => now);
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.spyOn(console, "error").mockImplementation(() => {});
  let codexCalls = 0;
  let claudeCalls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.includes("anthropic")) {
        claudeCalls++;
        return Response.json({ five_hour: null, seven_day: null });
      }
      switch (++codexCalls) {
        case 2:
          return new Response(null, { status: 429, headers: { "Retry-After": "0" } });
        case 3:
          return new Response(null, { status: 429, headers: { "Retry-After": "90" } });
        default:
          return Response.json(codexUsage);
      }
    }),
  );

  try {
    const pool = "openai-codex";
    const page = usageCache(join(home, "usage.json"));
    const first = readUsage(pool);
    expect(page([pool])).toEqual({});
    const fresh = await first;
    expect(fresh.fiveHour.used).toBe(30);
    expect(page([pool])).toEqual({ [pool]: fresh });
    now += minute + 5000 - 1;
    await expect(readUsage(pool)).resolves.toEqual(fresh);
    expect(codexCalls).toBe(1);

    now += 1;
    expect(page([pool])).toEqual({ [pool]: fresh });
    await expect(readUsage(pool)).rejects.toThrow("429");
    await expect(readUsage("anthropic")).resolves.toMatchObject({ fiveHour: { used: 0 } });
    now += 5 * minute + 5000 - 1;
    await readUsage("anthropic");
    expect(claudeCalls).toBe(1);
    now += 1;
    await readUsage("anthropic");
    expect(claudeCalls).toBe(2);
    now += 5 * minute + 5000 - 1;
    await expect(readUsage(pool)).rejects.toThrow("429");
    expect(codexCalls).toBe(2);

    now += 1;
    await expect(readUsage(pool)).rejects.toThrow("429");
    now += 90_000 + 10_000 - 1;
    expect(page([pool])).toEqual({ [pool]: fresh });
    await expect(readUsage(pool)).rejects.toThrow("429");
    expect(codexCalls).toBe(3);
    now += 1;
    await expect(readUsage(pool)).resolves.toMatchObject({ at: now });
    expect(codexCalls).toBe(4);
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true, force: true });
  }
});

test("reserve.read-log: a pool that keeps failing is reported once, and again when it reads", async () => {
  const home = mkdtempSync(join(tmpdir(), "factory-usage-"));
  mkdirSync(join(home, ".claude"));
  writeFileSync(
    join(home, ".claude", ".credentials.json"),
    JSON.stringify({ claudeAiOauth: { accessToken: "test" } }),
  );
  vi.stubEnv("HOME", home);
  vi.stubEnv("USERPROFILE", home);
  let now = Date.UTC(2026, 0, 1);
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      ++calls < 3
        ? new Response(null, { status: 429 })
        : Response.json({ five_hour: null, seven_day: null }),
    ),
  );

  try {
    const page = usageCache(join(home, "usage.json"));
    const read = () => (page(["claude"]), readUsage("claude").catch(() => {}));
    for (let i = 0; i < 3; i++) {
      await read();
      now += 2 * 60 * minute;
    }
    expect(calls).toBe(3);
    expect(errors.mock.calls.map(([line]) => line)).toEqual([
      "factory: can't read claude's usage: usage endpoint answered 429",
      "factory: reads claude's usage again",
    ]);
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true, force: true });
  }
});
