import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";
import { attemptText } from "@/transport";
import { DEMO } from "@/demo";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";

const FILES = {
  log: { label: "Log", title: "Agent log", name: "agent.log", noun: "log" },
  prompt: { label: "Prompt", title: "Prompt", name: "prompt.md", noun: "prompt" },
};

/** A popover showing one file an attempt wrote: what the agent was told, or what it printed. */
export function AttemptFile({
  log,
  agent,
  kind,
}: {
  log: string;
  agent: string;
  kind: keyof typeof FILES;
}) {
  const file = FILES[kind];
  const url = `/${log.replace(/agent\.log$/, file.name)}`;
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="link" size="xs" />}>{file.label}</PopoverTrigger>
      <PopoverContent className="w-xl max-w-[calc(100vw-2rem)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <PopoverHeader>
            <PopoverTitle>{file.title}</PopoverTitle>
            <PopoverDescription>{agent}</PopoverDescription>
          </PopoverHeader>
          <div className="flex items-center gap-2">
            {!DEMO && (
              <a
                className="text-xs underline underline-offset-4"
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                Open raw {file.noun}
              </a>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Close"
              onClick={() => setOpen(false)}
            >
              <XIcon />
            </Button>
          </div>
        </div>
        <FileBody log={log} kind={kind} />
      </PopoverContent>
    </Popover>
  );
}

function FileBody({ log, kind }: { log: string; kind: keyof typeof FILES }) {
  const { noun } = FILES[kind];
  const [text, setText] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const raw = await attemptText(log, kind, controller.signal);
        if (!controller.signal.aborted) setText(readableLog(raw));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    })();
    return () => controller.abort();
  }, [log, kind]);

  if (failed)
    return (
      <p role="status" className="text-destructive">
        Could not load the {noun}. Reopen it to try again.
      </p>
    );
  if (text === undefined)
    return (
      <p role="status" className="flex items-center gap-2 text-muted-foreground">
        <Spinner /> Loading {noun}…
      </p>
    );
  if (!text.trim()) return <p className="text-muted-foreground">The {noun} is empty.</p>;
  return (
    <pre
      tabIndex={0}
      className="max-h-[min(28rem,50dvh)] overflow-auto rounded-md border bg-muted/50 p-3 font-mono text-xs leading-relaxed wrap-anywhere whitespace-pre-wrap focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
    >
      {text}
    </pre>
  );
}

function readableLog(raw: string): string {
  if (!raw.trimStart().startsWith("{")) return raw;
  try {
    const entry = JSON.parse(raw);
    // Claude prints a result envelope; Pi and setup failures already print readable text.
    if (entry?.type === "result" && typeof entry.result === "string" && entry.result.trim())
      return entry.result;
    return JSON.stringify(entry, null, 2);
  } catch {
    return raw;
  }
}
