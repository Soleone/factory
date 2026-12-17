import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ReadUsage, USAGE_POOLS, Usage, UsageWindow } from "./types.ts";

// Neither endpoint is documented; both are what Claude Code's /usage and Codex's status bar read,
// and the shapes match @marckrenn/pi-sub-core's. The tokens are the ones claude and pi keep fresh.
const CLAUDE = "https://api.anthropic.com/api/oauth/usage";
const CODEX = "https://chatgpt.com/backend-api/wham/usage";
const MINUTE = 60_000;
// Anthropic's endpoint rate limits sustained polling.
const refreshInterval = (pool: string) => (pool === "openai-codex" ? MINUTE : 5 * MINUTE);
const jitter = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

class UsageRateLimit extends Error {
  readonly retryAt: number | null;

  constructor(retryAfter: string | null) {
    super("usage endpoint answered 429");
    const value = retryAfter ?? "";
    const at = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value);
    // Anthropic sends Retry-After: 0 while still limited. Treat it as no hint, so the backoff applies.
    this.retryAt = at > Date.now() ? at : null;
  }
}

type CodexWindow = { used_percent: number; reset_at: number } | null;
type CodexUsage = { rate_limit: { primary_window: CodexWindow; secondary_window: CodexWindow } };
type ClaudeWindow = { utilization: number; resets_at: string | null } | null;
type ClaudeUsage = { five_hour: ClaudeWindow; seven_day: ClaudeWindow };

const readJson = (...path: string[]) => JSON.parse(readFileSync(join(homedir(), ...path), "utf8"));
const piAuth = () => readJson(".pi", "agent", "auth.json");

/** The provider pi runs on when a preset names no model, or "pi" like poolOf where pi isn't set up. */
export function piProvider(): string {
  const path = join(homedir(), ".pi", "agent", "settings.json");
  return (existsSync(path) && readJson(".pi", "agent", "settings.json").defaultProvider) || "pi";
}

const READERS: Record<(typeof USAGE_POOLS)[number], () => Promise<Usage>> = {
  claude: () => claudeUsage(readJson(".claude", ".credentials.json").claudeAiOauth.accessToken),
  anthropic: () => claudeUsage(piAuth().anthropic.access),
  "openai-codex": async () => {
    const { access, accountId } = piAuth()["openai-codex"];
    const data = await get<CodexUsage>(CODEX, {
      Authorization: `Bearer ${access}`,
      "ChatGPT-Account-Id": accountId,
    });
    const window = (w: CodexWindow): UsageWindow =>
      w ? { used: w.used_percent, resets: w.reset_at * 1000 } : { used: 0 };
    return {
      fiveHour: window(data.rate_limit.primary_window),
      sevenDay: window(data.rate_limit.secondary_window),
    };
  },
};

const requests = new Map<
  string,
  { result: Promise<ReadUsage>; refreshAt: number; rateLimits: number }
>();

/** Share pending reads and cooldowns between callers in this process. A failed read never holds a reserve. */
export function readUsage(pool: string): Promise<ReadUsage> {
  const previous = requests.get(pool);
  if (previous && Date.now() < previous.refreshAt) return previous.result;

  const result = Promise.resolve()
    .then(() => READERS[pool as keyof typeof READERS]())
    .then(
      (fresh) => {
        const at = Date.now();
        entry.refreshAt = at + refreshInterval(pool) + jitter(0, 10_000);
        entry.rateLimits = 0;
        return { ...fresh, at };
      },
      (error: Error) => {
        const now = Date.now();
        if (error instanceof UsageRateLimit) {
          const backoff = Math.min(60 * MINUTE, 10 * MINUTE * 2 ** entry.rateLimits++);
          entry.refreshAt =
            Math.max(now + MINUTE, error.retryAt ?? now + backoff) + jitter(5_000, 15_000);
        } else {
          entry.refreshAt = now + MINUTE + jitter(0, 10_000);
        }
        throw error;
      },
    );
  const entry = { result, refreshAt: Infinity, rateLimits: previous?.rateLimits ?? 0 };
  requests.set(pool, entry);
  return result;
}

async function claudeUsage(token: string): Promise<Usage> {
  const data = await get<ClaudeUsage>(CLAUDE, {
    Authorization: `Bearer ${token}`,
    "anthropic-beta": "oauth-2025-04-20",
  });
  // No window while nothing was used in it.
  const window = (w: ClaudeWindow): UsageWindow =>
    w?.resets_at ? { used: w.utilization, resets: Date.parse(w.resets_at) } : { used: 0 };
  return { fiveHour: window(data.five_hour), sevenDay: window(data.seven_day) };
}

/**
 * The last usage read of each pool asked for, refreshed in the background. Each
 * good read is kept in that file, so a restart, or a token that expired while nothing ran, still shows one.
 * A pool that keeps failing is reported once, and again when it reads.
 */
export function usageCache(file: string) {
  const known: Record<string, ReadUsage> = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : {};
  const tried = new Map<string, Promise<ReadUsage>>();
  const failing = new Set<string>();
  return (pools: string[]): Record<string, ReadUsage> => {
    const read: Record<string, ReadUsage> = {};
    for (const pool of pools) {
      if (Date.now() - (known[pool]?.at ?? 0) >= MINUTE) {
        const request = readUsage(pool);
        if (tried.get(pool) !== request) {
          tried.set(pool, request);
          request
            .then((fresh) => {
              known[pool] = fresh;
              writeFileSync(file, JSON.stringify(known));
              if (failing.delete(pool)) console.error(`factory: reads ${pool}'s usage again`);
            })
            .catch((error: Error) => {
              if (failing.has(pool)) return;
              failing.add(pool);
              console.error(`factory: can't read ${pool}'s usage: ${error.message}`);
            });
        }
      }
      if (known[pool]) read[pool] = known[pool];
    }
    return read;
  };
}

async function get<T>(url: string, headers: Record<string, string>): Promise<T> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
  if (response.status === 429) throw new UsageRateLimit(response.headers.get("Retry-After"));
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return (await response.json()) as T;
}
