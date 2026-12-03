import type { PiRecord } from "./pi";

export function watchChat(onRecord: (record: PiRecord) => void) {
  const events = new EventSource("/api/chat");
  events.onopen = () => onRecord({ type: "reset" });
  events.onmessage = (event) => onRecord(JSON.parse(event.data));
  return () => events.close();
}

export async function attemptText(log: string, kind: "log" | "prompt", signal: AbortSignal) {
  const path = kind === "log" ? log : log.replace(/agent\.log$/, "prompt.md");
  const response = await fetch(`/${path}`, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.text();
}

export async function call<T>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(path, {
    method,
    signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export async function exportGoal(id: string, slug: string) {
  const response = await fetch(`/api/jobs/${id}/export`);
  if (!response.ok) throw new Error((await response.json()).error);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = `factory-goal-${slug}.zip`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export const imageUrl = (id: string, file: string) => `/images/${id}/${file}`;

export async function loadImage(url: string) {
  return (await fetch(url)).blob();
}
