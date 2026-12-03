import { createDemo, demoImageUrl } from "./demo";
import type { PiRecord } from "./pi";

const demo = createDemo();

export async function call<T>(method: string, path: string, body?: unknown, signal?: AbortSignal) {
  signal?.throwIfAborted();
  return demo.call(method, path, body) as T;
}

export const watchChat = (onRecord: (record: PiRecord) => void) => demo.listen(onRecord);

export async function attemptText(log: string, kind: "log" | "prompt", signal: AbortSignal) {
  signal.throwIfAborted();
  return demo.attemptText(log, kind);
}

export const imageUrl = (_id: string, file: string) => demoImageUrl(file);

export async function loadImage(): Promise<Blob> {
  throw new Error("Image attachments are not available in the demo.");
}

export async function exportGoal() {
  throw new Error("Goal archives are not available in the demo.");
}
